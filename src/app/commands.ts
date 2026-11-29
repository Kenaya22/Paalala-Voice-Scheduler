import { format, startOfDay } from 'date-fns';
import type { Item } from '../types';
import { parse, type Parsed } from '../voice/parser/intent';
import { describeRepeat } from '../voice/parser/repeat';
import { speak } from '../voice/speak';
import { useData, uid } from '../store/store';
import { useUI } from '../store/ui';
import { findMatches } from '../logic/match';
import { occurrencesBetween, occurrencesOn, nextOccurrence } from '../logic/schedule';
import { freeBlocksRange } from '../logic/freeTime';
import { answerQuestion, handleMoney, saveMoneyPreview } from './answers';
import { findMember, useCloud } from '../cloud/sync';
import { ackText, applyAnswer, nextSlot, questionText, readAnswer, type Answer, type PreviewState as FPreview } from './followups';
import { dayBriefing, freeTimeReply, savedReply, dayLabel, fmtTime, spokenWhen } from '../logic/format';

export type PreviewState = FPreview;

/** Speak a reply. With `listen`, start the mic again after speaking so the user can answer. */
export function say(text: string, listen = false) {
  const { settings } = useData.getState();
  const after = listen && settings.autoListen ? () => window.dispatchEvent(new Event('paalala:listen')) : undefined;
  if (settings.voiceReplies) speak(text, settings.lang, after);
  else if (after) window.setTimeout(after, 300);
}

/** Ask the next missing detail, or offer to save when nothing is missing. */
export function askNext(p: PreviewState, ack = '') {
  const ui = useUI.getState();
  const slot = nextSlot(p);
  const tl = useData.getState().settings.lang === 'fil-PH';
  const voice = p.source === 'voice';
  if (slot) {
    ui.set({ preview: { ...p, asking: slot } });
    const q = questionText(slot, p, tl);
    if (voice) say(`${ack} ${q}`.trim(), true);
    return;
  }
  ui.set({ preview: { ...p, asking: null } });
  if (voice) {
    const when = p.type === 'task' ? p.due : p.start;
    const w = spokenWhen(when, p.allDay, tl ? 'fil-PH' : 'en-PH');
    const rep = p.repeat ? `, ${describeRepeat(p.repeat).toLowerCase()}` : '';
    const pri = p.priority === 'high' ? (tl ? ', priority' : ', priority') : '';
    say(tl ? `${ack} ${p.title}, ${w}${rep}${pri}. I-save ko?`.trim() : `${ack} ${p.title}, ${w}${rep}${pri}. Save it?`.trim(), true);
  }
}

/** A chip or a spoken/typed answer to the open follow-up question. */
export function answerFollowUp(a: Answer) {
  const ui = useUI.getState();
  const p = ui.preview;
  if (!p) return;
  const next = applyAnswer(p, a);
  askNext(next, p.source === 'voice' ? ackText(a, next, useData.getState().settings.lang === 'fil-PH') : '');
}

/** Skip the open question without answering it. */
export function skipFollowUp() {
  const p = useUI.getState().preview;
  if (!p?.asking) return;
  askNext({ ...p, asked: [...(p.asked ?? []), p.asking] });
}

const tl = () => useData.getState().settings.lang === 'fil-PH';

export function itemFromParsed(p: Parsed, source: 'voice' | 'typed'): Item {
  return {
    id: uid(),
    type: p.type,
    title: p.title.trim() || 'Paalala',
    start: p.type !== 'task' ? (p.start ?? startOfDay(new Date())).toISOString() : undefined,
    end: p.type !== 'task' && p.end ? p.end.toISOString() : undefined,
    due: p.type === 'task' && p.due ? p.due.toISOString() : undefined,
    allDay: p.allDay,
    repeat: p.repeat,
    reminders: p.reminders,
    priority: p.priority === 'high' ? 'high' : undefined,
    done: false,
    source,
    heard: source === 'voice' ? p.heard : undefined,
    createdAt: new Date().toISOString()
  };
}

/** One-line summary used in History and the preview. */
export function summarize(p: Parsed): string {
  const when = p.type === 'task' ? p.due : p.start;
  const parts = [`${p.type[0].toUpperCase()}${p.type.slice(1)}: ${p.title}`];
  if (when) parts.push(p.allDay ? dayLabel(when) : `${dayLabel(when)} ${fmtTime(when)}`);
  else parts.push('Someday');
  if (p.repeat) parts.push(describeRepeat(p.repeat));
  if (p.priority === 'high') parts.push('Priority');
  if (p.assignee) parts.push(`Para kay ${p.assignee}`);
  if (when && !p.allDay && p.reminders.length) {
    const r = p.reminders[0];
    parts.push(r === 0 ? 'Remind on time' : `Remind ${fmtTime(new Date(when.getTime() - r * 60000))}`);
  }
  return parts.join(' · ');
}

export function savePreview() {
  const ui = useUI.getState();
  const data = useData.getState();
  const p = ui.preview;
  if (!p) return;
  const item = itemFromParsed(p, p.source);
  // "Paalala kay Ben…": share it in Ben's family list when he is a member
  if (p.assignee) {
    item.assignee = p.assignee;
    const m = findMember(p.assignee);
    const fams = useCloud.getState().families;
    if (m) item.familyId = m.familyId;
    else if (fams.length === 1) item.familyId = fams[0].id;
  }
  data.addItem(item);
  data.updateLog(p.logId, { itemId: item.id, parsed: summarize(p) });
  const when = item.type === 'task' ? (item.due ? new Date(item.due) : undefined) : new Date(item.start!);
  const reply = when ? savedReply(when, item.allDay, data.settings.lang) : tl() ? 'Na-save sa Tasks.' : 'Saved to Tasks.';
  ui.set({ preview: null, lastSavedId: item.id, transcript: '' });
  ui.showToast(reply, true);
  say(reply);
}

/** Change the open preview's day/time ("Palitan ng 4pm", "gawing bukas"). */
function adjustPreview(p: PreviewState, change: Parsed) {
  const cur = p.type === 'task' ? p.due : p.start;
  const baseDay = change.date ?? (cur ? startOfDay(cur) : startOfDay(new Date()));
  const t = change.time ?? (cur && !p.allDay ? { h: cur.getHours(), m: cur.getMinutes() } : undefined);
  const when = t ? new Date(baseDay.getFullYear(), baseDay.getMonth(), baseDay.getDate(), t.h, t.m) : baseDay;
  const len = p.start && p.end ? p.end.getTime() - p.start.getTime() : 0;
  const next: PreviewState = {
    ...p,
    allDay: !t,
    timeGuessed: change.timeGuessed,
    start: p.type === 'task' ? undefined : when,
    end: p.type !== 'task' && len ? new Date(when.getTime() + len) : p.end && t ? new Date(when.getTime() + 3600_000) : undefined,
    due: p.type === 'task' ? when : undefined,
    reminders: t && !p.reminders.length ? [p.type === 'event' ? useData.getState().settings.defaultReminder : 0] : p.reminders
  };
  useUI.getState().set({ preview: next });
  say(tl() ? `Sige. ${spokenWhen(when, !t, 'fil-PH')}. I-save ko na?` : `Okay, ${spokenWhen(when, !t, 'en-PH')}. Save it?`);
}

function moveItem(item: Item, change: Parsed) {
  const data = useData.getState();
  const cur = new Date(item.start ?? item.due ?? startOfDay(new Date()).toISOString());
  const baseDay = change.date ?? startOfDay(cur);
  const t = change.time ?? (!item.allDay ? { h: cur.getHours(), m: cur.getMinutes() } : undefined);
  const when = t ? new Date(baseDay.getFullYear(), baseDay.getMonth(), baseDay.getDate(), t.h, t.m) : baseDay;
  const patch: Partial<Item> = { allDay: !t };
  if (item.type === 'task') patch.due = when.toISOString();
  else {
    patch.start = when.toISOString();
    if (item.end && item.start) patch.end = new Date(when.getTime() + (new Date(item.end).getTime() - new Date(item.start).getTime())).toISOString();
  }
  if (t && item.allDay && !item.reminders.length) patch.reminders = [item.type === 'event' ? data.settings.defaultReminder : 0];
  data.updateItem(item.id, patch, 'Moved');
  const msg = tl() ? `Nailipat ang ${item.title}. ${spokenWhen(when, !t, 'fil-PH')}.` : `Moved ${item.title} to ${spokenWhen(when, !t, 'en-PH')}.`;
  useUI.getState().showToast(msg, true);
  say(msg);
  return msg;
}

function pick(query: string | undefined, day?: Date): Item | undefined {
  const { items } = useData.getState();
  const { editTarget } = useUI.getState();
  if (editTarget && !query) return items.find((i) => i.id === editTarget);
  if (!query) return undefined;
  return findMatches(items, query, new Date(), day)[0];
}

export function runCommand(raw: string, source: 'voice' | 'typed'): void {
  const text = raw.trim();
  if (!text) return;
  const data = useData.getState();
  const ui = useUI.getState();
  const now = new Date();
  const p = parse(text, { now, defaultReminder: data.settings.defaultReminder });
  const logId = uid();
  const log = (parsed: string, itemId?: string) =>
    data.addLog({ id: logId, heard: text, parsed, itemId, source, createdAt: now.toISOString() });
  ui.set({ transcript: '' });

  // 1. A yes/no question is waiting
  if (ui.confirm) {
    if (p.intent === 'confirm') {
      const c = ui.confirm;
      ui.set({ confirm: null });
      c.onYes();
      log('Confirmed');
      return;
    }
    if (p.intent === 'deny') {
      ui.set({ confirm: null });
      log('Not confirmed');
      say(tl() ? 'Sige, hindi ko gagawin.' : 'Okay, cancelled.');
      return;
    }
    ui.set({ confirm: null });
  }

  // 2a. A money preview is open
  if (ui.moneyPreview) {
    if (p.intent === 'confirm') {
      log('Saved expense');
      saveMoneyPreview();
      return;
    }
    if (p.intent === 'deny') {
      ui.set({ moneyPreview: null });
      log('Discarded expense');
      say(tl() ? 'Sige, hindi na-save.' : 'Okay, not saved.');
      return;
    }
  }

  // 2b. A follow-up question is open ("Anong oras?", "Araw-araw ba?", "Priority ba?")
  if (ui.preview?.asking) {
    const t = text.toLowerCase();
    if (/^(?:cancel|wag\s+na|huwag\s+na|kanselahin|never\s*mind|stop)\b/.test(t)) {
      ui.set({ preview: null });
      log('Discarded preview');
      say(tl() ? 'Sige, hindi na-save.' : 'Okay, not saved.');
      return;
    }
    if (/^(?:save(?:\s+(?:na|it))?|i-?save(?:\s+mo)?(?:\s+na)?|okay\s+na|ok\s+na|tama\s+na|yun\s+lang|that'?s\s+it|done)\s*$/.test(t)) {
      log('Saved preview');
      savePreview();
      return;
    }
    if (/^(?:skip|laktawan|next|susunod|pass)\s*$/.test(t)) {
      log(`Skipped ${ui.preview.asking}`);
      skipFollowUp();
      return;
    }
    const a = readAnswer(ui.preview.asking, text, ui.preview);
    if (a) {
      log(`Answer (${a.slot}): ${text}`);
      answerFollowUp(a);
      return;
    }
    // not an answer: if it's a whole new command, fall through; otherwise ask again
    if (p.intent !== 'add' || ui.preview.asking === 'title') {
      log('Answer not understood');
      const again = tl() ? 'Hindi ko nakuha. ' : "Sorry, I didn't get that. ";
      say(again + questionText(ui.preview.asking, ui.preview, tl()), ui.preview.source === 'voice');
      return;
    }
  }

  // 2c. A preview is open
  if (ui.preview && !ui.preview.asking) {
    if (p.intent === 'confirm') {
      log('Saved preview');
      savePreview();
      return;
    }
    if (p.intent === 'deny') {
      ui.set({ preview: null });
      log('Discarded preview');
      say(tl() ? 'Sige, hindi na-save.' : 'Okay, not saved.');
      return;
    }
    if (p.intent === 'move' && !p.query) {
      log(`Changed preview to ${p.time ? `${p.time.h}:${String(p.time.m).padStart(2, '0')}` : ''} ${p.date ? format(p.date, 'MMM d') : ''}`.trim());
      adjustPreview(ui.preview, p);
      return;
    }
  }

  switch (p.intent) {
    case 'question': {
      log(answerQuestion(p.question!));
      return;
    }
    case 'money': {
      log(handleMoney(p.money!, source, logId));
      return;
    }
    case 'add': {
      log(summarize(p));
      const pv: PreviewState = { ...p, logId, source, asked: [], asking: null };
      ui.set({ preview: pv, answer: null, moneyPreview: null });
      askNext(pv);
      return;
    }
    case 'ask_day': {
      const { from, to } = p.range!;
      const single = from.toDateString() === to.toDateString();
      let text2: string;
      if (single) {
        text2 = dayBriefing(occurrencesOn(data.items, from), from, data.settings.lang, data.settings.name, false, now);
      } else {
        const occ = occurrencesBetween(data.items, from, to).filter((o) => !o.done);
        text2 = occ.length
          ? (tl() ? `May ${occ.length} ka: ` : `You have ${occ.length}: `) +
            occ.slice(0, 8).map((o) => `${dayLabel(o.date, now)} ${o.start && !o.allDay ? fmtTime(o.start) + ' ' : ''}${o.item.title}`).join('; ') + '.'
          : tl() ? 'Wala kang schedule.' : 'Nothing scheduled.';
      }
      log(`Read ${single ? dayLabel(from, now) : 'week'}`);
      ui.set({ answer: { title: single ? dayLabel(from, now) : tl() ? 'Ngayong linggo' : 'This week', text: text2 }, preview: null });
      say(text2);
      return;
    }
    case 'free_time': {
      const days = freeBlocksRange(data.items, p.range!.from, p.range!.to, { now });
      const reply = freeTimeReply(days, data.settings.lang, now);
      log('Free time');
      ui.set({ answer: { title: tl() ? 'Bakanteng oras' : 'Free time', text: reply }, preview: null });
      say(reply);
      return;
    }
    case 'move': {
      const item = pick(p.query, undefined);
      if (!item) {
        const msg = tl() ? `Hindi ko mahanap ang "${p.query || 'item'}".` : `I couldn't find "${p.query || 'that item'}".`;
        log(msg);
        ui.showToast(msg);
        say(msg);
        return;
      }
      if (!p.date && !p.time) {
        const msg = tl() ? 'Saan ko ililipat? Sabihin ang araw o oras.' : 'Move it to when? Say a day or time.';
        log(msg, item.id);
        ui.showToast(msg);
        say(msg);
        return;
      }
      log(`Moved ${item.title}`, item.id);
      moveItem(item, p);
      ui.set({ editTarget: null });
      return;
    }
    case 'cancel': {
      const item = pick(p.query, p.date);
      if (!item) {
        const msg = tl() ? `Hindi ko mahanap ang "${p.query}".` : `I couldn't find "${p.query}".`;
        log(msg);
        ui.showToast(msg);
        say(msg);
        return;
      }
      log(`Asked to delete ${item.title}`, item.id);
      const q = tl() ? `Burahin ang "${item.title}"?` : `Delete "${item.title}"?`;
      ui.set({
        confirm: {
          text: q,
          onYes: () => {
            useData.getState().removeItem(item.id);
            const m = tl() ? `Binura: ${item.title}.` : `Deleted ${item.title}.`;
            useUI.getState().showToast(m, true);
            say(m);
          }
        },
        editTarget: null
      });
      say(q);
      return;
    }
    case 'done': {
      const item = pick(p.query, now);
      if (!item) {
        const msg = tl() ? `Hindi ko mahanap ang "${p.query}".` : `I couldn't find "${p.query}".`;
        log(msg);
        ui.showToast(msg);
        say(msg);
        return;
      }
      const occ = item.repeat ? nextOccurrence(item, startOfDay(now)) : undefined;
      data.toggleDone(item.id, occ?.date ?? now);
      log(`Done: ${item.title}`, item.id);
      const msg = tl() ? `Ayos! Tapos na ang ${item.title}.` : `Nice! ${item.title} is done.`;
      ui.showToast(msg, true);
      ui.set({ editTarget: null });
      say(msg);
      return;
    }
    case 'confirm':
    case 'deny':
      log('Nothing to confirm');
      return;
    default: {
      log('Not understood');
      const msg = tl() ? 'Hindi ko naintindihan. Halimbawa: "Paalala bukas 3pm meeting".' : 'Sorry, I didn\'t get that. Try: "Remind me tomorrow 3pm meeting".';
      ui.showToast(msg);
      say(msg);
    }
  }
}
