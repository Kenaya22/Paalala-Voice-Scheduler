import { addDays, addMinutes, startOfDay } from 'date-fns';
import type { Repeat } from '../types';
import { normalize, Work } from '../voice/parser/work';
import { extractTime, sensibleHour } from '../voice/parser/tagalogTime';
import { extractDate } from '../voice/parser/dates';
import { extractRepeat, describeRepeat } from '../voice/parser/repeat';
import { cleanTitle, restoreCase } from '../voice/parser/title';
import { fmtTime, spokenWhen } from '../logic/format';
import { useData } from '../store/store';
import { useUI } from '../store/ui';

export type Slot = 'title' | 'time' | 'repeat' | 'priority';
export type PreviewState = NonNullable<ReturnType<typeof useUI.getState>['preview']>;

export type Answer =
  | { slot: 'title'; title: string }
  | { slot: 'time'; time: { h: number; m: number } | null; date?: Date }
  | { slot: 'repeat'; repeat: Repeat | null }
  | { slot: 'priority'; priority: 'high' | 'normal' };

/** Which detail is still missing? Asked in this order, each at most once. */
export function nextSlot(p: PreviewState): Slot | null {
  const { settings, onboarded } = useData.getState();
  if (!onboarded) return null; // keep the practice step simple
  const asked = p.asked ?? [];
  const f = settings.followUps;
  if (p.titleMissing && !asked.includes('title')) return 'title';
  if (f.time && p.type !== 'task' && p.allDay && !p.allDaySaid && !asked.includes('time')) return 'time';
  if (f.repeat && !p.repeatSaid && !p.relative && !asked.includes('repeat')) return 'repeat';
  if (f.priority && !p.priority && !asked.includes('priority')) return 'priority';
  return null;
}

export function questionText(slot: Slot, p: PreviewState, tl: boolean): string {
  const t = p.title;
  switch (slot) {
    case 'title':
      return tl ? 'Ano ang ipapaalala ko?' : 'What should I remind you about?';
    case 'time':
      return tl ? `Anong oras ang ${t}? O buong araw?` : `What time is ${t}? Or all day?`;
    case 'repeat':
      return tl ? `Isang beses lang ba ang ${t}, o araw-araw?` : `Is ${t} one time only, or every day?`;
    case 'priority':
      return tl ? 'Priority ba ito?' : 'Is this a priority?';
  }
}

const YES = /^(?:oo|opo|oho|yes|yep|yeah|sige|priority|high|importante|important|urgent|mahalaga|oo\s+priority|yes\s+priority)\b/;
const NO = /^(?:hindi|no|nope|normal|low|hindi\s+na|wag|huwag|not\s+really|hindi\s+priority|hindi\s+importante)\b/;
const ONCE = /\b(?:isang\s+beses|minsan\s+lang|once|one[\s-]?time|hindi|no|wala|ngayon\s+lang|this\s+time\s+only|isa\s+lang)\b/;
const ALLDAY = /\b(?:buong\s+araw|all[\s-]?day|whole\s+day|wala(?:ng)?\s+oras|kahit\s+anong\s+oras|any\s+time|anytime|hindi|no|wala)\b/;

/** Read a spoken/typed answer for the slot being asked. undefined = not understood. */
export function readAnswer(slot: Slot, raw: string, p: PreviewState, now = new Date()): Answer | undefined {
  const text = normalize(raw);
  if (!text) return undefined;
  switch (slot) {
    case 'title': {
      const c = cleanTitle(text);
      return c ? { slot, title: restoreCase(c, raw) } : undefined;
    }
    case 'time': {
      const w = new Work(text);
      const d = extractDate(w, now);
      const t = extractTime(w);
      if (t) {
        let h = t.h;
        if (t.ambiguous) {
          const day = d?.date ?? (p.start ? startOfDay(p.start) : startOfDay(now));
          h = sensibleHour(t.h);
          const isToday = day.getTime() === startOfDay(now).getTime();
          const at = (hh: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hh, t.m);
          if (isToday && at(h) <= now) {
            const other = h === 12 ? 0 : h >= 12 ? h - 12 : h + 12;
            if (at(other) > now) h = other;
          }
          if (d?.pmHint && h < 12) h += 12;
        }
        return { slot, time: { h, m: t.m }, date: d?.date };
      }
      if (ALLDAY.test(text)) return { slot, time: null, date: d?.date };
      if (d) return { slot, time: null, date: d.date };
      return undefined;
    }
    case 'repeat': {
      const r = extractRepeat(new Work(text));
      if (r) return { slot, repeat: r };
      if (/\b(?:every\s+morning|tuwing\s+umaga|umaga-?umaga|every\s+night|gabi-?gabi|every\s+evening)\b/.test(text))
        return { slot, repeat: { freq: 'daily', days: [], monthDays: [] } };
      if (ONCE.test(text) || NO.test(text)) return { slot, repeat: null };
      return undefined;
    }
    case 'priority':
      if (NO.test(text)) return { slot, priority: 'normal' };
      if (YES.test(text)) return { slot, priority: 'high' };
      return undefined;
  }
}

/** Apply an answer to the preview. */
export function applyAnswer(p: PreviewState, a: Answer, now = new Date()): PreviewState {
  const asked = [...(p.asked ?? []), a.slot];
  switch (a.slot) {
    case 'title':
      return { ...p, title: a.title, titleMissing: false, asked };
    case 'time': {
      const cur = p.type === 'task' ? p.due : p.start;
      let day = a.date ?? (cur ? startOfDay(cur) : startOfDay(now));
      if (!a.time) {
        return { ...p, allDay: true, allDaySaid: true, start: p.type === 'task' ? undefined : day, end: undefined, due: p.type === 'task' ? day : p.due, asked };
      }
      let when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), a.time.h, a.time.m);
      // a time already past today (no date said, not repeating) moves to tomorrow
      if (!a.date && !p.repeat && when <= now && day.getTime() === startOfDay(now).getTime()) {
        day = addDays(day, 1);
        when = addDays(when, 1);
      }
      const rem = p.reminders.length ? p.reminders : [p.type === 'event' ? useData.getState().settings.defaultReminder : 0];
      return {
        ...p,
        allDay: false,
        timeGuessed: false,
        start: p.type === 'task' ? undefined : when,
        end: p.type === 'event' ? addMinutes(when, 60) : undefined,
        due: p.type === 'task' ? when : undefined,
        reminders: rem,
        time: a.time,
        asked
      };
    }
    case 'repeat': {
      if (!a.repeat) return { ...p, repeat: undefined, repeatSaid: true, asked };
      const at = (p.type === 'task' ? p.due : p.start) ?? startOfDay(now);
      let r = a.repeat;
      if (r.freq === 'weekly' && !r.days.length) r = { ...r, days: [at.getDay()] };
      if (r.freq === 'monthly' && !r.monthDays.length) r = { ...r, monthDays: [at.getDate()] };
      const next: PreviewState = { ...p, repeat: r, repeatSaid: true, asked };
      // a repeating task needs a date to repeat from
      if (p.type === 'task' && !p.due) next.due = startOfDay(now);
      return next;
    }
    case 'priority':
      return { ...p, priority: a.priority, asked };
  }
}

/** Short spoken confirmation after an answer ("Sige, araw-araw."). */
export function ackText(a: Answer, p: PreviewState, tl: boolean): string {
  switch (a.slot) {
    case 'title':
      return tl ? `Sige, ${a.title}.` : `Okay, ${a.title}.`;
    case 'time': {
      const at = p.type === 'task' ? p.due : p.start;
      return tl ? `Sige, ${spokenWhen(at, p.allDay, 'fil-PH').toLowerCase()}.` : `Okay, ${spokenWhen(at, p.allDay, 'en-PH')}.`;
    }
    case 'repeat':
      return a.repeat ? (tl ? `Sige, ${describeRepeat(p.repeat!).toLowerCase()}.` : `Okay, ${describeRepeat(p.repeat!)}.`) : tl ? 'Sige, isang beses lang.' : 'Okay, one time only.';
    case 'priority':
      return a.priority === 'high' ? (tl ? 'Sige, priority.' : 'Okay, marked as priority.') : tl ? 'Sige, normal lang.' : 'Okay, normal.';
  }
}

export const TIME_CHIPS: { label: string; h: number }[] = [
  { label: '6 AM', h: 6 },
  { label: '7 AM', h: 7 },
  { label: '9 AM', h: 9 },
  { label: '12 NN', h: 12 },
  { label: '3 PM', h: 15 },
  { label: '6 PM', h: 18 },
  { label: '8 PM', h: 20 }
];

export { fmtTime };
