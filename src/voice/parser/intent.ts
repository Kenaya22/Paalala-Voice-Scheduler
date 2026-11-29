import { addDays, addMinutes, startOfDay, endOfDay, startOfWeek } from 'date-fns';
import type { ItemType, Repeat } from '../../types';
import { COUNT_RE, UNIT_RE, durationToMinutes } from './numbers';
import { extractDate, extractRelative, nextMonthDay, nextWeekday } from './dates';
import { extractRepeat } from './repeat';
import { extractTime, sensibleHour } from './tagalogTime';
import { cleanTitle, restoreCase } from './title';
import { Work, normalize } from './work';
import { parseMoney, type MoneyParsed } from './money';
import { parseQuestion, type Question } from './questions';

export type Intent =
  | 'add'
  | 'ask_day'
  | 'free_time'
  | 'move'
  | 'cancel'
  | 'done'
  | 'confirm'
  | 'deny'
  | 'money'
  | 'question'
  | 'unknown';

export interface Parsed {
  intent: Intent;
  heard: string;
  type: ItemType;
  title: string;
  /** For add: when it happens (events/reminders) */
  start?: Date;
  end?: Date;
  /** For tasks */
  due?: Date;
  allDay: boolean;
  repeat?: Repeat;
  reminders: number[];
  /** the hour had no umaga/hapon/am/pm and was guessed */
  timeGuessed: boolean;
  /** said "priority/importante" (high) or "hindi importante" (normal) */
  priority?: 'high' | 'normal';
  /** a repeat (or "isang beses lang / one time") was said */
  repeatSaid?: boolean;
  /** no words were left for a title */
  titleMissing?: boolean;
  /** "in 10 minutes" style time */
  relative?: boolean;
  /** "buong araw / all day" was said */
  allDaySaid?: boolean;
  /** "Paalala kay Ben…", "para kay Mia", "remind Ben to…" */
  assignee?: string;
  /** For move/cancel/done: words that name the item */
  query?: string;
  /** For ask/free/move: the day mentioned, and whether a time was given */
  date?: Date;
  hasDate: boolean;
  time?: { h: number; m: number };
  /** For ask/free: how far to look */
  range?: { from: Date; to: Date };
  /** Budget/expense commands */
  money?: MoneyParsed;
  /** how long / what's next / what time questions */
  question?: Question;
}

export interface ParseOptions {
  now?: Date;
  defaultReminder?: number;
  defaultDuration?: number;
}

const EVENT_WORDS =
  /\b(meeting|meetings|mtg|appointment|appt|event|call|tawag|video\s*call|zoom|lunch|dinner|breakfast|almusal|tanghalian|hapunan|party|birthday|kaarawan|bday|class|klase|mass|misa|simba|date|interview|session|checkup|check-up|consultation|konsulta|dentist|doctor|doktor|practice|ensayo|training|seminar|webinar|conference|wedding|kasal|game|laro|gym|workout|flight|biyahe|trip|concert|recital|pulong|tagpo|hearing|exam|pagsusulit|quiz|presentation|sundo|hatid|pickup|pick\s*up)\b/;
const REMINDER_WORDS = /\b(paalala|paalalahanan|ipaalala|pakipaalala|remind|reminder|alalahanin|wag\s+kalimutan|huwag\s+kalimutan|don'?t\s+forget)\b/;
const TASK_WORDS = /^\s*(?:task|to-?do|todo|gawin)\b|\b(task|to-?do|todo|gawin|tapusin|deadline|submit|ipasa|i-submit|finish|complete|bayaran|pay)\b/;

export function parse(input: string, opts: ParseOptions = {}): Parsed {
  const now = opts.now ?? new Date();
  const text = normalize(input);
  const base: Parsed = {
    intent: 'unknown',
    heard: input.trim(),
    type: 'reminder',
    title: '',
    allDay: true,
    reminders: [],
    timeGuessed: false,
    hasDate: false
  };
  if (!text) return base;

  // ── simple replies ───────────────────────────────────────────────
  if (/^(?:oo|opo|oho|yes|yep|yeah|sige|sige na|save|i-?save|i-?save mo|ok|okay|okey|go|tama|correct|confirm|ayos)(?:\s+(?:na|po|it|save|mo|lang))*$/.test(text))
    return { ...base, intent: 'confirm' };
  if (/^(?:hindi|no|nope|huwag|wag|cancel|kanselahin|ayaw|mali|stop|never\s*mind)(?:\s+(?:na|po|muna|lang))*$/.test(text))
    return { ...base, intent: 'deny' };

  // ── how long / what's next / what time / help ────────────────────
  const question = parseQuestion(text, now);
  if (question) return { ...base, intent: 'question', question };

  // ── money: spending, income, budgets ─────────────────────────────
  const money = parseMoney(text, input, now);
  if (money) return { ...base, intent: 'money', money };

  // ── questions about the schedule ─────────────────────────────────
  if (/\b(kailan|when)\b.*\b(free|bakante|available|libre|wala\s+akong)\b|\bfree\s+time\b|\bmay\s+bakante\b/.test(text)) {
    const w = new Work(text);
    const week = w.test(/\b(this\s+week|ngayong\s+linggo|week|linggo)\b/);
    const nextWeek = w.test(/\b(next\s+week|susunod\s+na\s+linggo)\b/);
    const d = extractDate(w, now);
    let from = d?.date ?? startOfDay(now);
    let to = endOfDay(from);
    if (nextWeek) {
      from = startOfWeek(addDays(now, 7), { weekStartsOn: 1 });
      to = endOfDay(addDays(from, 6));
    } else if (week && !d) {
      from = startOfDay(now);
      to = endOfDay(addDays(startOfWeek(now, { weekStartsOn: 1 }), 6));
    }
    return { ...base, intent: 'free_time', range: { from, to }, date: from, hasDate: !!d };
  }
  if (
    /\b(ano|anong|ano'ng|what'?s|what\s+is|what\s+are|what\s+do|may\s+lakad|meron\s+ba|read\s+my\s+day|basahin|sabihin)\b.*\b(schedule|sched|sked|lakad|gagawin|plano|plan|plans|on|agenda|meron|calendar|day|araw)\b|\bread\s+my\s+day\b|\bmy\s+day\b|\bschedule\s+ko\b/.test(
      text
    ) &&
    !/\b(ilipat|move|cancel|tapos)\b/.test(text)
  ) {
    const w = new Work(text);
    const nextWeek = w.test(/\b(next\s+week|susunod\s+na\s+linggo)\b/);
    const week = w.test(/\b(this\s+week|ngayong\s+linggo)\b/);
    const d = extractDate(w, now);
    let from = d?.date ?? startOfDay(now);
    let to = endOfDay(from);
    if (nextWeek) {
      from = startOfWeek(addDays(now, 7), { weekStartsOn: 1 });
      to = endOfDay(addDays(from, 6));
    } else if (week) {
      to = endOfDay(addDays(startOfWeek(now, { weekStartsOn: 1 }), 6));
    }
    return { ...base, intent: 'ask_day', date: from, range: { from, to }, hasDate: !!d };
  }

  // ── edits of existing items ──────────────────────────────────────
  const moveM = /^(?:pa-?)?(?:ilipat|ilipat\s+mo|lipat|move|i-?move|reschedule|i-?resched(?:ule)?|resched|palitan|change|gawing|gawin\s+na(?:ng)?|iusog|usog|postpone|i-?postpone|iurong|urong|adjust)\b/;
  const cancelM = /^(?:cancel|i-?cancel|kansel|kanselahin|tanggalin|tanggalin\s+mo|burahin|burahin\s+mo|delete|i-?delete|remove|alisin|alisin\s+mo|wala\s+na)\b/;
  const doneM = /^(?:tapos\s+na|tapos|done|natapos|natapos\s+ko\s+na|nagawa\s+ko\s+na|nagawa\s+na|finished|finish|completed|complete|mark\s+as\s+done|check)\b|\b(?:is\s+done|are\s+done|tapos\s+na|done\s+na|done)$/;
  if (moveM.test(text)) {
    const w = new Work(text.replace(moveM, ' '));
    // "move my 3pm meeting to friday": what follows "to" is the new time
    let target = w.s;
    let query = '';
    const toSplit = / (?:to|into|sa\s+bagong\s+oras\s+na|papuntang) (?!do\b)/.exec(w.s);
    if (toSplit) {
      query = w.s.slice(0, toSplit.index);
      target = w.s.slice(toSplit.index + toSplit[0].length);
    }
    const tw = new Work(target);
    const d = extractDate(tw, now);
    const t = extractTime(tw);
    if (!toSplit) query = tw.s;
    const time = t ? resolveHour(t.h, t.m, t.ambiguous, d?.date ?? startOfDay(now), now, d) : undefined;
    return {
      ...base,
      intent: 'move',
      query: cleanQuery(query),
      date: d?.date,
      hasDate: !!d,
      time,
      timeGuessed: !!t?.ambiguous
    };
  }
  if (cancelM.test(text)) {
    const rest = text.replace(cancelM, ' ');
    const w = new Work(rest);
    const d = extractDate(w, now);
    const q = cleanQuery(w.s);
    if (!q) return { ...base, intent: 'deny' };
    return { ...base, intent: 'cancel', query: q, date: d?.date, hasDate: !!d };
  }
  if (doneM.test(text)) {
    const rest = text.replace(doneM, ' ');
    return { ...base, intent: 'done', query: cleanQuery(rest) };
  }

  // ── adding something ─────────────────────────────────────────────
  return parseAdd(text, input, now, opts, base);
}

function cleanQuery(s: string): string {
  return s
    .replace(/\b(?:yung|'yung|iyong|ang|the|my|ko|mo|na|ng|sa|ung|un|kong|aking|item|lahat|please|po)\b/g, ' ')
    .replace(/[,:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Decide 0–23 hour for a time that may be ambiguous, given the chosen day. */
function resolveHour(
  h: number,
  m: number,
  ambiguous: boolean,
  day: Date,
  now: Date,
  d?: { laterToday?: boolean; pmHint?: boolean }
): { h: number; m: number } {
  if (!ambiguous) return { h, m };
  if (d?.pmHint) return { h: h === 12 ? 12 : h + 12, m };
  const sensible = sensibleHour(h);
  const other = sensible === 12 ? 0 : sensible >= 12 ? sensible - 12 : sensible + 12;
  const sameDay = startOfDay(day).getTime() === startOfDay(now).getTime();
  if (sameDay) {
    const at = (hh: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hh, m);
    if (at(sensible) > now) return { h: sensible, m };
    if (at(other) > now) return { h: other, m };
  }
  return { h: sensible, m };
}

function parseAdd(text: string, input: string, now: Date, opts: ParseOptions, base: Parsed): Parsed {
  const w = new Work(text);
  const today = startOfDay(now);

  // explicit kind from wording (checked on the full sentence)
  const explicitTask = /^\s*(?:task|to-?do|todo|gawin)\b/.test(text) || /\b(?:task|to-?do)\s*:/.test(text);
  const isEvent = EVENT_WORDS.test(text);
  const isReminder = REMINDER_WORDS.test(text);
  const taskish = TASK_WORDS.test(text);

  // lead time: "remind me 30 minutes before", "paalalahanan mo ako 1 oras bago"
  let lead: number | undefined;
  const leadM =
    w.take(
      new RegExp(
        String.raw`\b(?:(?:remind\s+(?:me|us)|paalalahanan\s+mo\s+(?:ako|kami)|ipaalala\s+mo|i-?remind\s+mo\s+ako|alert\s+me|notify\s+me)\s+)?(?:mga\s+)?${COUNT_RE}\s*(?:na\s+)?${UNIT_RE}\s+(?:before|bago|in\s+advance|earlier|ahead|advance|nang\s+mas\s+maaga)\b(?!\s+(?:mag|ang|ng)\b)`
      )
    ) ?? null;
  if (leadM) lead = durationToMinutes(leadM[1], leadM[2]);
  else if (w.take(/\b(?:remind\s+me|paalalahanan\s+mo\s+ako)\s+(?:the\s+day\s+before|isang\s+araw\s+bago|a\s+day\s+before)\b/)) lead = 1440;
  else if (w.take(/\b(?:remind\s+me\s+)?(?:on\s+time|at\s+the\s+time|sa\s+mismong\s+oras|no\s+reminder)\b/)) lead = 0;

  // who it's for: "paalala kay Ben", "para kay Mia", "remind Ben to …", "sabihan si Ana"
  let assignee: string | undefined;
  const asg = w.take(/\b(?:(?:pa)?paalala(?:han)?\s+(?:kay|si)|ipaalala\s+(?:kay|mo\s+kay)|para\s+kay|sabihan\s+(?:mo\s+)?si|assign(?:ed)?\s+to)\s+([a-zñ]+)\b(?!\s*(?:\d|minutes?|mins?|hours?|oras|minuto|araw|days?))/) ??
    w.take(/\bremind\s+(?!me\b|us\b|ako\b)([a-zñ]+)\s+(?:to|na|about)\b/);
  if (asg && !/^(?:the|a|an|my|lunch|dinner|work|school|today|tomorrow|ngayon|bukas|me|us)$/.test(asg[1])) {
    const orig = input.split(/[^A-Za-zÑñ]+/).find((x) => x.toLowerCase() === asg[1]);
    assignee = orig ? orig.charAt(0).toUpperCase() + orig.slice(1) : asg[1].charAt(0).toUpperCase() + asg[1].slice(1);
  }

  // priority: "importante", "urgent", "high priority" / "hindi importante", "low priority"
  let priority: 'high' | 'normal' | undefined;
  if (w.take(/\b(?:hindi\s+(?:importante|urgent|mahalaga|priority)|not\s+(?:urgent|important|a\s+priority)|low\s+priority|normal\s+priority)\b/)) priority = 'normal';
  else if (w.take(/\b(?:high\s+priority|top\s+priority|priority|importante|important|urgent|mahalaga|kailangang-?kailangan|asap)\b/)) priority = 'high';

  // "one time only" / "isang beses lang"
  const once = !!w.take(/\b(?:isang\s+beses\s+lang|isang\s+beses|minsan\s+lang|one[\s-]?time(?:\s+only)?|once(?:\s+only)?|just\s+once|hindi\s+(?:paulit-?ulit|uulit))\b/);
  const allDaySaid = !!w.take(/\b(?:buong\s+araw|all[\s-]?day|whole\s+day|maghapon)\b/);

  // "in 5 minutes" → exact moment
  const rel = extractRelative(w, now);

  // duration: "for 2 hours", "ng isang oras"
  let duration: number | undefined;
  const durM = w.take(new RegExp(String.raw`\b(?:for|lasting|tatagal\s+(?:ng|nang)|nang|ng)\s+(?:mga\s+)?${COUNT_RE}\s*(?:na\s+)?${UNIT_RE}\b`));
  if (durM) duration = durationToMinutes(durM[1], durM[2]);

  let repeat = extractRepeat(w);
  const dateHit = rel ? undefined : extractDate(w, now);
  const timeHit = rel ? undefined : extractTime(w);

  // ── type ──
  let type: ItemType;
  if (explicitTask) type = 'task';
  else if (dateHit?.deadline && !timeHit) type = 'task';
  else if (isEvent) type = 'event';
  else if (isReminder) type = 'reminder';
  else if (taskish) type = 'task';
  else if (timeHit || rel || dateHit?.defaultHour !== undefined) type = 'reminder';
  else if (repeat) type = 'reminder';
  else type = 'task';

  // ── when ──
  let day = dateHit?.date ?? today;
  let time: { h: number; m: number } | undefined;
  let timeGuessed = false;
  if (rel) {
    day = startOfDay(rel);
    time = { h: rel.getHours(), m: rel.getMinutes() };
  } else if (timeHit) {
    // a repeating item without a date starts on its next matching day, so judge the hour on its own
    const judgeDay = repeat && !dateHit && repeat.freq !== 'daily' ? addDays(today, 1) : day;
    time = resolveHour(timeHit.h, timeHit.m, timeHit.ambiguous, judgeDay, now, dateHit);
    timeGuessed = timeHit.ambiguous;
    if (!dateHit && !repeat) {
      const at = new Date(today.getFullYear(), today.getMonth(), today.getDate(), time.h, time.m);
      if (at <= now) day = addDays(today, 1);
    }
  } else if (dateHit?.defaultHour !== undefined) {
    time = { h: dateHit.defaultHour, m: 0 };
  }

  // repeat start: first matching day
  if (repeat) {
    if (repeat.freq === 'weekly') {
      if (!repeat.days.length) repeat = { ...repeat, days: [day.getDay()] };
      else if (!dateHit) {
        const candidates = repeat.days.map((wd) => {
          let d = nextWeekday(today, wd, true);
          if (time && d.getTime() === today.getTime() && atTime(d, time) <= now) d = addDays(d, 7);
          return d;
        });
        day = candidates.sort((a, b) => a.getTime() - b.getTime())[0];
      }
    } else if (repeat.freq === 'monthly') {
      if (!repeat.monthDays.length) repeat = { ...repeat, monthDays: [day.getDate()] };
      else if (!dateHit) {
        const candidates = repeat.monthDays.map((md) => {
          let d = nextMonthDay(today, md);
          if (time && d.getTime() === today.getTime() && atTime(d, time) <= now) d = nextMonthDay(addDays(today, 1), md);
          return d;
        });
        day = candidates.sort((a, b) => a.getTime() - b.getTime())[0];
      }
    } else if (repeat.freq === 'daily' && !dateHit && time && atTime(today, time) <= now) {
      day = addDays(today, 1);
    }
  }

  const cleaned = cleanTitle(w.text);
  const title = cleaned ? restoreCase(cleaned, input) : defaultTitle(type);
  const extra = { priority, repeatSaid: !!repeat || once, titleMissing: !cleaned, relative: !!rel, allDaySaid, assignee };
  const result: Parsed = {
    ...base,
    intent: 'add',
    heard: input.trim(),
    type,
    title,
    allDay: !time,
    repeat,
    timeGuessed,
    date: day,
    hasDate: !!dateHit || !!rel,
    ...extra,
    time
  };

  const defaultRem = opts.defaultReminder ?? 15;
  if (type === 'task') {
    result.due = time ? atTime(day, time) : dateHit || repeat ? day : undefined;
    result.reminders = lead !== undefined ? [lead] : time ? [0] : [];
  } else {
    const start = time ? atTime(day, time) : day;
    result.start = start;
    const rangeEnd = time && timeHit?.end ? atTime(day, timeHit.end) : undefined;
    if (rangeEnd && rangeEnd > start) result.end = rangeEnd;
    else if (type === 'event' && time) result.end = addMinutes(start, duration ?? opts.defaultDuration ?? 60);
    else if (time && duration) result.end = addMinutes(start, duration);
    if (lead !== undefined) result.reminders = [lead];
    else if (!time) result.reminders = [];
    else result.reminders = type === 'event' ? [defaultRem] : [0];
  }
  return result;
}

function atTime(day: Date, t: { h: number; m: number }): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), t.h, t.m);
}

function defaultTitle(type: ItemType): string {
  return type === 'event' ? 'Event' : type === 'task' ? 'Task' : 'Paalala';
}
