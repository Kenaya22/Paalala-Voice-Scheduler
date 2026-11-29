import { addDays, format } from 'date-fns';
import type { Item } from '../types';

const DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const dateOnly = (d: Date) => format(d, 'yyyyMMdd');

function rrule(item: Item): string | undefined {
  const r = item.repeat;
  if (!r) return undefined;
  switch (r.freq) {
    case 'daily':
      return 'RRULE:FREQ=DAILY';
    case 'weekly':
      return r.days.length ? `RRULE:FREQ=WEEKLY;BYDAY=${r.days.map((d) => DAY[d]).join(',')}` : 'RRULE:FREQ=WEEKLY';
    case 'monthly':
      // days past the end of a short month: use the last day (-1) for 31
      return r.monthDays.length
        ? `RRULE:FREQ=MONTHLY;BYMONTHDAY=${r.monthDays.map((d) => (d >= 31 ? -1 : d)).join(',')}`
        : 'RRULE:FREQ=MONTHLY';
    case 'yearly':
      return 'RRULE:FREQ=YEARLY';
  }
}

function vevent(item: Item, stamp: Date): string[] {
  const s = item.start ?? item.due;
  if (!s) return [];
  const start = new Date(s);
  const lines = ['BEGIN:VEVENT', `UID:${item.id}@paalala`, `DTSTAMP:${utc(stamp)}`, `SUMMARY:${esc(item.type === 'task' ? `Task: ${item.title}` : item.title)}`];
  if (item.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${dateOnly(start)}`, `DTEND;VALUE=DATE:${dateOnly(addDays(start, 1))}`);
  } else {
    lines.push(`DTSTART:${utc(start)}`);
    const end = item.end ? new Date(item.end) : new Date(start.getTime() + (item.type === 'event' ? 3600_000 : 900_000));
    lines.push(`DTEND:${utc(end)}`);
  }
  const rr = rrule(item);
  if (rr) lines.push(rr);
  if (item.notes) lines.push(`DESCRIPTION:${esc(item.notes)}`);
  for (const lead of item.reminders) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(item.title)}`, `TRIGGER:-PT${lead}M`, 'END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines;
}

export function toICS(items: Item[], stamp = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Paalala//Voice Scheduler//TL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const it of items) if (!it.done) lines.push(...vevent(it, stamp));
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadFile(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
