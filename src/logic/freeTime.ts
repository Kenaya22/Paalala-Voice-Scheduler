import { addDays, addMinutes, startOfDay } from 'date-fns';
import type { Item } from '../types';
import { occurrencesOn } from './schedule';

export interface Block {
  start: Date;
  end: Date;
}

export interface FreeOptions {
  now?: Date;
  dayStart?: number; // hour
  dayEnd?: number; // hour
  minMinutes?: number;
}

/** Open blocks in a day between dayStart and dayEnd, around timed events and reminders. */
export function freeBlocks(items: Item[], day: Date, opts: FreeOptions = {}): Block[] {
  const { now = new Date(), dayStart = 8, dayEnd = 21, minMinutes = 30 } = opts;
  const d = startOfDay(day);
  let from = new Date(d.getFullYear(), d.getMonth(), d.getDate(), dayStart);
  const to = new Date(d.getFullYear(), d.getMonth(), d.getDate(), dayEnd);
  if (now > from) {
    const rounded = new Date(now);
    rounded.setSeconds(0, 0);
    rounded.setMinutes(Math.ceil(rounded.getMinutes() / 15) * 15);
    from = rounded > from ? rounded : from;
  }
  if (from >= to) return [];
  const busy = occurrencesOn(items, d)
    .filter((o) => !o.allDay && o.start && !o.done)
    .map((o) => ({ start: o.start!, end: o.end ?? addMinutes(o.start!, o.item.type === 'event' ? 60 : 15) }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const out: Block[] = [];
  let cursor = from;
  for (const b of busy) {
    if (b.end <= cursor) continue;
    if (b.start > cursor) out.push({ start: cursor, end: b.start < to ? b.start : to });
    if (b.end > cursor) cursor = b.end;
    if (cursor >= to) break;
  }
  if (cursor < to) out.push({ start: cursor, end: to });
  const FIVE = 5 * 60_000;
  return out
    .map((b) => ({ start: new Date(Math.ceil(b.start.getTime() / FIVE) * FIVE), end: b.end }))
    .filter((b) => (b.end.getTime() - b.start.getTime()) / 60000 >= minMinutes);
}

export function freeBlocksRange(items: Item[], from: Date, to: Date, opts: FreeOptions = {}): { day: Date; blocks: Block[] }[] {
  const out: { day: Date; blocks: Block[] }[] = [];
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) out.push({ day: d, blocks: freeBlocks(items, d, opts) });
  return out;
}
