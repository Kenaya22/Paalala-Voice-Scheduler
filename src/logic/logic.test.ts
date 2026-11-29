import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import type { Item } from '../types';
import { occursOn } from './repeat';
import { occurrencesBetween, occurrencesOn } from './schedule';
import { freeBlocks } from './freeTime';
import { applyQuiet, inQuietHours, remindersBetween, snoozeUntil } from './reminders';
import { toICS } from './ics';
import { dayBriefing, savedReply, tagalogTime } from './format';
import { findMatches } from './match';

const mk = (p: Partial<Item>): Item => ({
  id: p.id ?? Math.random().toString(36).slice(2),
  type: 'event',
  title: 'Item',
  allDay: false,
  reminders: [],
  done: false,
  source: 'typed',
  createdAt: new Date(2026, 0, 1).toISOString(),
  ...p
});
const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);
const quiet = { enabled: true, start: '22:00', end: '07:00' };

describe('repeat rules', () => {
  const rent = mk({ type: 'reminder', title: 'Renta', allDay: true, start: d(2026, 1, 15).toISOString(), repeat: { freq: 'monthly', days: [], monthDays: [15, 30] } });
  it('payday 15 and 30 lands on the 28th in February', () => {
    const feb = occurrencesBetween([rent], d(2026, 2, 1), d(2026, 2, 28, 23)).map((o) => format(o.date, 'MM-dd'));
    expect(feb).toEqual(['02-15', '02-28']);
  });
  it('payday 15 and 30 in a leap year February → 29th', () => {
    const r = { ...rent, start: d(2028, 1, 1).toISOString() };
    expect(occurrencesBetween([r], d(2028, 2, 1), d(2028, 2, 29, 23)).map((o) => o.date.getDate())).toEqual([15, 29]);
  });
  it('31st clamps to 30 in April and appears once', () => {
    const r = mk({ allDay: true, start: d(2026, 1, 31).toISOString(), repeat: { freq: 'monthly', days: [], monthDays: [31] } });
    expect(occurrencesBetween([r], d(2026, 4, 1), d(2026, 4, 30, 23)).map((o) => o.date.getDate())).toEqual([30]);
  });
  it('weekly on Mon and Thu', () => {
    const r = mk({ start: d(2026, 12, 3, 18).toISOString(), repeat: { freq: 'weekly', days: [1, 4], monthDays: [] } });
    const got = occurrencesBetween([r], d(2026, 12, 1), d(2026, 12, 14, 23)).map((o) => format(o.start!, 'EEE dd HH:mm'));
    expect(got).toEqual(['Thu 03 18:00', 'Mon 07 18:00', 'Thu 10 18:00', 'Mon 14 18:00']);
  });
  it('does not occur before its start', () => {
    const r = mk({ start: d(2026, 12, 10, 9).toISOString(), repeat: { freq: 'daily', days: [], monthDays: [] } });
    expect(occursOn(r, d(2026, 12, 9))).toBe(false);
    expect(occursOn(r, d(2026, 12, 10))).toBe(true);
    expect(occursOn(r, d(2027, 3, 1))).toBe(true);
  });
  it('yearly birthday on Feb 29 shows on Feb 28 in other years', () => {
    const r = mk({ allDay: true, start: d(2028, 2, 29).toISOString(), repeat: { freq: 'yearly', days: [], monthDays: [] } });
    expect(occursOn(r, d(2029, 2, 28))).toBe(true);
  });
  it('done is tracked per occurrence for repeating items', () => {
    const r = mk({ type: 'task', allDay: true, due: d(2026, 12, 1).toISOString(), repeat: { freq: 'daily', days: [], monthDays: [] }, doneDates: ['2026-12-02'] });
    expect(occurrencesOn([r], d(2026, 12, 2))[0].done).toBe(true);
    expect(occurrencesOn([r], d(2026, 12, 3))[0].done).toBe(false);
  });
  it('keeps event length on each occurrence', () => {
    const r = mk({ start: d(2026, 12, 1, 9).toISOString(), end: d(2026, 12, 1, 10, 30).toISOString(), repeat: { freq: 'daily', days: [], monthDays: [] } });
    const o = occurrencesOn([r], d(2026, 12, 5))[0];
    expect(format(o.end!, 'HH:mm')).toBe('10:30');
  });
});

describe('free time', () => {
  it('finds gaps around events', () => {
    const items = [
      mk({ start: d(2026, 12, 2, 10).toISOString(), end: d(2026, 12, 2, 11).toISOString() }),
      mk({ start: d(2026, 12, 2, 13).toISOString(), end: d(2026, 12, 2, 15).toISOString() })
    ];
    const blocks = freeBlocks(items, d(2026, 12, 2), { now: d(2026, 12, 1, 9) }).map((b) => `${format(b.start, 'HH:mm')}-${format(b.end, 'HH:mm')}`);
    expect(blocks).toEqual(['08:00-10:00', '11:00-13:00', '15:00-21:00']);
  });
  it('starts from now (rounded up) on today', () => {
    const blocks = freeBlocks([], d(2026, 12, 1), { now: d(2026, 12, 1, 14, 7) });
    expect(format(blocks[0].start, 'HH:mm')).toBe('14:15');
  });
});

describe('reminders', () => {
  it('fires lead time before the start', () => {
    const it1 = mk({ id: 'a', title: 'Client', start: d(2026, 12, 2, 15).toISOString(), reminders: [30] });
    const r = remindersBetween([it1], d(2026, 12, 2, 14), d(2026, 12, 2, 14, 45), { ...quiet, enabled: false });
    expect(r.map((x) => format(x.fireAt, 'HH:mm'))).toEqual(['14:30']);
  });
  it('quiet hours hold a reminder until morning', () => {
    const fire = d(2026, 12, 1, 23);
    expect(inQuietHours(fire, quiet)).toBe(true);
    expect(format(applyQuiet(fire, d(2026, 12, 2, 10), quiet), 'yyyy-MM-dd HH:mm')).toBe('2026-12-02 07:00');
  });
  it('urgent items inside quiet hours still ring', () => {
    const fire = d(2026, 12, 2, 3);
    expect(applyQuiet(fire, d(2026, 12, 2, 5), quiet)).toEqual(fire);
  });
  it('snooze tomorrow goes to 8am next day', () => {
    expect(format(snoozeUntil('tomorrow', d(2026, 12, 1, 22)), 'yyyy-MM-dd HH:mm')).toBe('2026-12-02 08:00');
  });
  it('done items do not ring', () => {
    const it1 = mk({ start: d(2026, 12, 2, 15).toISOString(), reminders: [0], done: true });
    expect(remindersBetween([it1], d(2026, 12, 2, 14), d(2026, 12, 2, 16), quiet)).toEqual([]);
  });
});

describe('ics export', () => {
  it('writes events with repeat and alarms', () => {
    const ics = toICS([mk({ id: 'x', title: 'Mass, Sunday', start: d(2026, 12, 6, 9).toISOString(), reminders: [15], repeat: { freq: 'weekly', days: [0], monthDays: [] } })]);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:Mass\\, Sunday');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU');
    expect(ics).toContain('TRIGGER:-PT15M');
  });
});

describe('spoken replies', () => {
  const now = d(2026, 12, 1, 10);
  it('alas tres ng hapon', () => expect(tagalogTime(d(2026, 12, 2, 15))).toBe('alas tres ng hapon'));
  it('ala una y medya', () => expect(tagalogTime(d(2026, 12, 2, 13, 30))).toBe('ala una y medya ng hapon'));
  it('alas dose ng tanghali', () => expect(tagalogTime(d(2026, 12, 2, 12))).toBe('alas dose ng tanghali'));
  it('saved reply', () => expect(savedReply(d(2026, 12, 2, 15), false, 'fil-PH', now)).toBe('Na-save. Bukas, alas tres ng hapon.'));
  it('morning briefing', () => {
    const items = [
      mk({ title: 'finance meeting', start: d(2026, 12, 1, 10).toISOString() }),
      mk({ title: 'client call', start: d(2026, 12, 1, 15).toISOString() }),
      mk({ type: 'task', title: 'Report', allDay: true, due: d(2026, 12, 1).toISOString() })
    ];
    const text = dayBriefing(occurrencesOn(items, d(2026, 12, 1)), d(2026, 12, 1), 'fil-PH', 'Andrea', true, d(2026, 12, 1, 7));
    expect(text).toBe('Magandang umaga, Andrea! May 3 ka today: deadline ng report, 10 AM finance meeting, at 3 PM client call.');
  });
});

describe('matching', () => {
  it('finds the item by spoken words', () => {
    const items = [mk({ id: '1', title: 'Dentist appointment', start: d(2026, 12, 3, 9).toISOString() }), mk({ id: '2', title: 'Meeting with client', start: d(2026, 12, 2, 15).toISOString() })];
    expect(findMatches(items, 'dentist', d(2026, 12, 1))[0].id).toBe('1');
    expect(findMatches(items, 'meeting', d(2026, 12, 1))[0].id).toBe('2');
    expect(findMatches(items, 'gym', d(2026, 12, 1))).toEqual([]);
  });
});
