import { addDays, addMinutes, startOfDay } from 'date-fns';
import type { Item, Settings } from '../types';
import { occurrencesOn, type Occurrence } from './schedule';

export interface DueReminder {
  /** unique per item occurrence + lead time */
  key: string;
  itemId: string;
  title: string;
  type: Item['type'];
  fireAt: Date;
  at: Date;
  lead: number;
  occKey: string;
}

function hm(s: string): number {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + (m || 0);
}

/** Is this moment inside quiet hours (which may cross midnight)? */
export function inQuietHours(d: Date, q: Settings['quietHours']): boolean {
  if (!q.enabled) return false;
  const t = d.getHours() * 60 + d.getMinutes();
  const s = hm(q.start), e = hm(q.end);
  return s <= e ? t >= s && t < e : t >= s || t < e;
}

/** When quiet hours end after `d`. */
export function quietEnd(d: Date, q: Settings['quietHours']): Date {
  const e = hm(q.end);
  let end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(e / 60), e % 60);
  if (end <= d) end = addDays(end, 1);
  return end;
}

/**
 * Quiet hours hold non-urgent reminders until morning. A reminder is urgent
 * when the thing itself happens during quiet hours (an early flight).
 */
export function applyQuiet(fireAt: Date, at: Date, q: Settings['quietHours']): Date {
  if (!inQuietHours(fireAt, q)) return fireAt;
  if (inQuietHours(at, q) && at.getTime() - fireAt.getTime() < 12 * 3600_000) return fireAt;
  const end = quietEnd(fireAt, q);
  return end < at ? end : fireAt;
}

function remindersFor(o: Occurrence, q: Settings['quietHours']): DueReminder[] {
  if (o.done) return [];
  const at = o.start ?? o.due;
  if (!at) return [];
  // all-day items remind at 8:00 AM on the day
  const base = o.allDay ? new Date(at.getFullYear(), at.getMonth(), at.getDate(), 8) : at;
  const leads = o.item.reminders.length ? o.item.reminders : o.allDay && o.item.type !== 'task' ? [0] : [];
  return leads.map((lead) => {
    const raw = o.allDay ? (lead >= 1440 ? addMinutes(base, -lead) : base) : addMinutes(base, -lead);
    return {
      key: `${o.key}@${lead}`,
      itemId: o.item.id,
      title: o.item.title,
      type: o.item.type,
      fireAt: applyQuiet(raw, base, q),
      at: base,
      lead,
      occKey: o.key
    };
  });
}

/** Reminders whose fire time is in (after, upTo]. */
export function remindersBetween(items: Item[], after: Date, upTo: Date, q: Settings['quietHours']): DueReminder[] {
  const out: DueReminder[] = [];
  // leads can be up to a few days, and quiet hours push forward a little: scan a window
  for (let d = startOfDay(addDays(after, -1)); d <= addDays(upTo, 8); d = addDays(d, 1)) {
    for (const o of occurrencesOn(items, d)) {
      for (const r of remindersFor(o, q)) if (r.fireAt > after && r.fireAt <= upTo) out.push(r);
    }
  }
  return out.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

export type SnoozeChoice = '5m' | '15m' | '1h' | 'tomorrow';
export function snoozeUntil(choice: SnoozeChoice, now: Date): Date {
  switch (choice) {
    case '5m':
      return addMinutes(now, 5);
    case '15m':
      return addMinutes(now, 15);
    case '1h':
      return addMinutes(now, 60);
    case 'tomorrow': {
      const t = addDays(startOfDay(now), 1);
      t.setHours(8);
      return t;
    }
  }
}
