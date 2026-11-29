import { lastDayOfMonth, startOfDay } from 'date-fns';
import type { Item } from '../types';

export function anchorOf(item: Item): Date | undefined {
  const s = item.start ?? item.due;
  return s ? new Date(s) : undefined;
}

/** Does this item happen on `day`? Handles repeats and month ends. */
export function occursOn(item: Item, day: Date): boolean {
  const anchor = anchorOf(item);
  if (!anchor) return false;
  const d = startOfDay(day);
  const a = startOfDay(anchor);
  if (!item.repeat) return d.getTime() === a.getTime();
  if (d < a) return false;
  const r = item.repeat;
  switch (r.freq) {
    case 'daily':
      return true;
    case 'weekly':
      return (r.days.length ? r.days : [a.getDay()]).includes(d.getDay());
    case 'monthly': {
      const last = lastDayOfMonth(d).getDate();
      const days = r.monthDays.length ? r.monthDays : [a.getDate()];
      return days.some((md) => Math.min(md, last) === d.getDate());
    }
    case 'yearly': {
      if (d.getMonth() !== a.getMonth()) return false;
      const last = lastDayOfMonth(d).getDate();
      return Math.min(a.getDate(), last) === d.getDate();
    }
  }
}
