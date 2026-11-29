import { addDays, addMinutes, startOfDay, lastDayOfMonth } from 'date-fns';
import { COUNT_RE, UNIT_RE, durationToMinutes } from './numbers';
import type { Work } from './work';

export const WEEKDAYS: Record<string, number> = {
  linggo: 0, sunday: 0, sun: 0,
  lunes: 1, monday: 1, mon: 1,
  martes: 2, tuesday: 2, tues: 2, tue: 2,
  miyerkules: 3, miyerkoles: 3, myerkules: 3, miercoles: 3, wednesday: 3, wed: 3,
  huwebes: 4, thursday: 4, thurs: 4, thu: 4,
  biyernes: 5, byernes: 5, biernes: 5, friday: 5, fri: 5,
  sabado: 6, saturday: 6, sat: 6
};
/** Full names only, so short words like "sat" or "sun" are not misread. */
export const WEEKDAY_RE = `(${Object.keys(WEEKDAYS)
  .filter((k) => k.length > 4 || k === 'lunes')
  .sort((a, b) => b.length - a.length)
  .join('|')})`;

export const MONTHS: Record<string, number> = {
  january: 0, jan: 0, enero: 0,
  february: 1, feb: 1, pebrero: 1, febrero: 1,
  march: 2, mar: 2, marso: 2,
  april: 3, apr: 3, abril: 3,
  may: 4, mayo: 4,
  june: 5, jun: 5, hunyo: 5,
  july: 6, jul: 6, hulyo: 6,
  august: 7, aug: 7, agosto: 7,
  september: 8, sept: 8, sep: 8, setyembre: 8, septiyembre: 8, setiembre: 8,
  october: 9, oct: 9, oktubre: 9,
  november: 10, nov: 10, nobyembre: 10,
  december: 11, dec: 11, disyembre: 11, diciembre: 11
};
// "may" is skipped: it is an everyday Tagalog word ("may meeting ako"). Say "Mayo".
const MONTH_RE = `(${Object.keys(MONTHS).filter((k) => k !== 'may').sort((a, b) => b.length - a.length).join('|')})`;

export interface DateHit {
  date: Date; // midnight of that day
  deadline: boolean;
  /** "mamaya", "tonight": later on the same day */
  laterToday?: boolean;
  pmHint?: boolean;
  /** hour to use when only a part of day was said ("mamayang gabi") */
  defaultHour?: number;
  /** the date was said explicitly as "today/ngayon" or a weekday that is today */
  isToday?: boolean;
}

const DEADLINE = String.raw`(?:\b(bago\s+(?:mag\s+|ang\s+)?|before\s+|by\s+|until\s+|till\s+|hanggang\s+(?:sa\s+)?|due\s+(?:on\s+|sa\s+)?|deadline\s+(?:sa\s+|on\s+|ay\s+)?))?`;
const ON = String.raw`(?:\b(?:sa|on|this|ngayong|ng|sa\s+darating\s+na|this\s+coming|coming)\s+)?`;

export function nextWeekday(from: Date, wd: number, allowToday: boolean): Date {
  const d = startOfDay(from);
  let diff = (wd - d.getDay() + 7) % 7;
  if (diff === 0 && !allowToday) diff = 7;
  return addDays(d, diff);
}

/** Next date (today or later) whose day-of-month is `day`, clamped to month end. */
export function nextMonthDay(from: Date, day: number): Date {
  const today = startOfDay(from);
  for (let i = 0; i < 3; i++) {
    const base = new Date(today.getFullYear(), today.getMonth() + i, 1);
    const last = lastDayOfMonth(base).getDate();
    const d = new Date(base.getFullYear(), base.getMonth(), Math.min(day, last));
    if (d >= today) return d;
  }
  return today;
}

/** "in 5 minutes", "sa loob ng isang oras", "2 hours from now" → exact time */
export function extractRelative(w: Work, now: Date): Date | undefined {
  const m =
    w.take(new RegExp(String.raw`\b(?:in|after|within|sa\s+loob\s+ng|pagkalipas\s+ng|pagkatapos\s+ng|makalipas\s+ang)\s+(?:mga\s+)?${COUNT_RE}\s*(?:na\s+)?${UNIT_RE}\b`)) ??
    w.take(new RegExp(String.raw`\b${COUNT_RE}\s*(?:na\s+)?${UNIT_RE}\s+(?:from\s+now|mula\s+ngayon)\b`));
  if (!m) return undefined;
  const mins = durationToMinutes(m[1], m[2]);
  return mins === undefined ? undefined : addMinutes(now, mins);
}

export function extractDate(w: Work, now: Date): DateHit | undefined {
  const today = startOfDay(now);
  let m: RegExpExecArray | null;
  const dl = (s?: string) => !!s && s.trim().length > 0;

  m = w.take(new RegExp(String.raw`${DEADLINE}\b(?:sa\s+)?(?:makalawa|the\s+day\s+after\s+tomorrow|day\s+after\s+tomorrow)\b`));
  if (m) return { date: addDays(today, 2), deadline: dl(m[1]) };

  m = w.take(new RegExp(String.raw`${DEADLINE}\b(?:bukas|tomorrow|tmrw|tomorow)\b`));
  if (m) return { date: addDays(today, 1), deadline: dl(m[1]) };

  m = w.take(/\b(mamayang\s+gabi|ngayong\s+gabi|tonight|this\s+evening|later\s+tonight)\b/);
  if (m) return { date: today, deadline: false, laterToday: true, pmHint: true, isToday: true, defaultHour: 19 };

  m = w.take(/\b(mamaya(?:ng)?|later\s+today|later)\b/);
  if (m) return { date: today, deadline: false, laterToday: true, isToday: true };

  m = w.take(new RegExp(String.raw`${DEADLINE}\b(?:ngayong\s+araw|ngayon|today|this\s+afternoon|this\s+morning|ngayong\s+hapon|ngayong\s+umaga)\b`));
  if (m) {
    const pm = /afternoon|hapon/.test(m[0]);
    const am = /morning|umaga/.test(m[0]);
    return { date: today, deadline: dl(m[1]), isToday: true, pmHint: pm, defaultHour: pm ? 15 : am ? 8 : undefined };
  }

  // "next week" (Monday of next week) — must run before weekday "linggo"
  m = w.take(new RegExp(String.raw`${DEADLINE}\b(?:next\s+week|nextweek|(?:sa\s+)?susunod\s+na\s+linggo|sa\s+isang\s+linggo)\b`));
  if (m) return { date: nextWeekday(addDays(today, 1), 1, true), deadline: dl(m[1]) };
  m = w.take(new RegExp(String.raw`${DEADLINE}\b(?:end\s+of\s+(?:the\s+)?week|katapusan\s+ng\s+linggo)\b`));
  if (m) return { date: nextWeekday(today, 5, true), deadline: true };
  m = w.take(new RegExp(String.raw`${DEADLINE}\b(?:end\s+of\s+(?:the\s+)?month|katapusan\s+ng\s+buwan|katapusan)\b`));
  if (m) return { date: lastDayOfMonth(today), deadline: dl(m[1]) || true };

  // Absolute dates: Dec 5, December 5 2027, 5 Dec, ika-5 ng Disyembre, 12/5
  m = w.take(new RegExp(String.raw`${DEADLINE}${ON}\b${MONTH_RE}\.?\s+(?:ika-?\s*)?(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s*(\d{4}))?`));
  if (m) return absolute(today, MONTHS[m[2]], +m[3], m[4], dl(m[1]));
  m = w.take(new RegExp(String.raw`${DEADLINE}${ON}\b(?:ika-?\s*)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:ng\s+|of\s+)?${MONTH_RE}\b(?:,?\s*(\d{4}))?`));
  if (m) return absolute(today, MONTHS[m[3]], +m[2], m[4], dl(m[1]));
  m = w.take(new RegExp(String.raw`${DEADLINE}${ON}\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b`));
  if (m) return absolute(today, +m[2] - 1, +m[3], m[4], dl(m[1]));

  // Weekdays: sa Lunes, next Friday, bago Biyernes, this coming Sunday
  m = w.take(
    new RegExp(String.raw`${DEADLINE}\b(?:(sa\s+susunod\s+na|susunod\s+na|next|sa|on|this|ngayong|darating\s+na|this\s+coming|coming)\s+)?${WEEKDAY_RE}\b`)
  );
  if (m) {
    const wd = WEEKDAYS[m[3]];
    const mod = m[2] ?? '';
    const isThis = /this$|ngayong/.test(mod) && !/coming/.test(mod);
    const date = nextWeekday(today, wd, isThis);
    return { date, deadline: dl(m[1]), isToday: date.getTime() === today.getTime() };
  }

  // Day of month only: sa ika-15, on the 30th
  m = w.take(new RegExp(String.raw`${DEADLINE}\b(?:sa\s+|on\s+(?:the\s+)?|the\s+)?(?:ika-?\s*(\d{1,2})|(\d{1,2})(?:st|nd|rd|th))\b`));
  if (m) {
    const day = +(m[2] ?? m[3]);
    if (day >= 1 && day <= 31) return { date: nextMonthDay(today, day), deadline: dl(m[1]) };
  }
  return undefined;
}

function absolute(today: Date, month: number, day: number, year: string | undefined, deadline: boolean): DateHit | undefined {
  if (month < 0 || month > 11 || day < 1 || day > 31) return undefined;
  let y = year ? +year : today.getFullYear();
  if (y < 100) y += 2000;
  let d = new Date(y, month, day);
  if (!year && d < today) d = new Date(y + 1, month, day);
  return { date: d, deadline, isToday: d.getTime() === today.getTime() };
}
