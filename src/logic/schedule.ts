import { addDays, addMinutes, format, startOfDay } from 'date-fns';
import type { Item } from '../types';
import { anchorOf, occursOn } from './repeat';

export interface Occurrence {
  item: Item;
  /** itemId@yyyy-MM-dd */
  key: string;
  date: Date;
  start?: Date;
  end?: Date;
  due?: Date;
  allDay: boolean;
  done: boolean;
}

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');

export function isDoneOn(item: Item, day: Date): boolean {
  return item.repeat ? !!item.doneDates?.includes(dayKey(day)) : item.done;
}

function withTimeOf(day: Date, src: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), src.getHours(), src.getMinutes());
}

export function occurrenceOn(item: Item, day: Date): Occurrence | undefined {
  if (!occursOn(item, day)) return undefined;
  const d = startOfDay(day);
  const anchor = anchorOf(item)!;
  const occ: Occurrence = { item, key: `${item.id}@${dayKey(d)}`, date: d, allDay: item.allDay, done: isDoneOn(item, d) };
  if (item.type === 'task') {
    occ.due = item.allDay ? d : withTimeOf(d, anchor);
  } else {
    occ.start = item.allDay ? d : withTimeOf(d, anchor);
    if (item.end && item.start) {
      const len = new Date(item.end).getTime() - new Date(item.start).getTime();
      occ.end = addMinutes(occ.start, Math.round(len / 60000));
    }
  }
  return occ;
}

export function sortTime(o: Occurrence): number {
  const t = o.start ?? o.due ?? o.date;
  return o.allDay ? t.getTime() - 1 : t.getTime();
}

export function occurrencesOn(items: Item[], day: Date): Occurrence[] {
  return items
    .map((it) => occurrenceOn(it, day))
    .filter((o): o is Occurrence => !!o)
    .sort((a, b) => sortTime(a) - sortTime(b));
}

export function occurrencesBetween(items: Item[], from: Date, to: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) out.push(...occurrencesOn(items, d));
  return out;
}

/** Next occurrence starting at or after `from` (looks ahead up to a year). */
export function nextOccurrence(item: Item, from: Date): Occurrence | undefined {
  for (let i = 0; i < 400; i++) {
    const o = occurrenceOn(item, addDays(startOfDay(from), i));
    if (o) return o;
  }
  return undefined;
}

export function occTime(o: Occurrence): Date {
  return o.start ?? o.due ?? o.date;
}
