import type { Repeat } from '../../types';
import { WEEKDAYS, WEEKDAY_RE } from './dates';
import type { Work } from './work';

const EVERY = String.raw`(?:tuwing|every|kada|bawat|each)`;
const JOIN = String.raw`(?:\s*(?:,|at|and|&|\/|tsaka|saka)\s*|\s+)`;

/** Finds repeat rules: araw-araw, tuwing Lunes, tuwing 15 at 30, buwan-buwan… */
export function extractRepeat(w: Work): Repeat | undefined {
  let m: RegExpExecArray | null;

  if (w.take(/\b(?:araw[\s-]?araw|every\s*day|everyday|daily|kada\s+araw|bawat\s+araw|araw\s+araw|gabi[\s-]gabi|umaga[\s-]umaga|every\s+night|every\s+morning)\b/))
    return { freq: 'daily', days: [], monthDays: [] };

  if (w.take(new RegExp(String.raw`\b(?:${EVERY}\s+)?(?:weekdays?|weekday)\b|\b(?:lunes|monday)\s+(?:hanggang|to|-|through|thru)\s+(?:biyernes|friday)\b`)))
    return { freq: 'weekly', days: [1, 2, 3, 4, 5], monthDays: [] };
  if (w.take(new RegExp(String.raw`\b(?:${EVERY}\s+)?weekends?\b|\b${EVERY}\s+(?:sabado\s+at\s+linggo|sabado't\s+linggo)\b`)))
    return { freq: 'weekly', days: [0, 6], monthDays: [] };

  m = w.take(new RegExp(String.raw`\b${EVERY}\s+${WEEKDAY_RE}(?:${JOIN}${WEEKDAY_RE})*\b`));
  if (m) {
    const days = [...m[0].matchAll(new RegExp(WEEKDAY_RE, 'g'))].map((x) => WEEKDAYS[x[1]]);
    return { freq: 'weekly', days: [...new Set(days)].sort(), monthDays: [] };
  }

  // tuwing 15 at 30, every 15th and 30th, tuwing ika-5 ng buwan, every 1st of the month
  m = w.take(
    new RegExp(
      String.raw`\b${EVERY}\s+(?:ika-?\s*)?\d{1,2}(?:st|nd|rd|th)?(?:${JOIN}(?:ika-?\s*)?\d{1,2}(?:st|nd|rd|th)?)*(?:\s+(?:of\s+(?:the|every)\s+month|ng\s+(?:bawat\s+)?buwan|ng\s+month))?\b(?!\s*(?:minutes?|mins?|hours?|oras|minuto|araw|days?|am|pm|:))`
    )
  );
  if (m) {
    const days = [...m[0].matchAll(/\d{1,2}/g)].map((x) => +x[0]).filter((d) => d >= 1 && d <= 31);
    if (days.length) return { freq: 'monthly', days: [], monthDays: [...new Set(days)].sort((a, b) => a - b) };
  }

  if (w.take(/\b(?:buwan[\s-]?buwan|monthly|every\s+month|kada\s+buwan|bawat\s+buwan|buwanan)\b/))
    return { freq: 'monthly', days: [], monthDays: [] };
  if (w.take(/\b(?:linggo[\s-]linggo|weekly|every\s+week|kada\s+linggo|bawat\s+linggo|lingguhan)\b/))
    return { freq: 'weekly', days: [], monthDays: [] };
  if (w.take(/\b(?:taon[\s-]taon|yearly|annually|every\s+year|kada\s+taon|bawat\s+taon|taunan)\b/))
    return { freq: 'yearly', days: [], monthDays: [] };
  return undefined;
}

export function describeRepeat(r: Repeat): string {
  const names = ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'];
  switch (r.freq) {
    case 'daily':
      return 'Araw-araw';
    case 'weekly':
      if (r.days.length === 5 && !r.days.includes(0) && !r.days.includes(6)) return 'Tuwing weekdays';
      return r.days.length ? `Tuwing ${r.days.map((d) => names[d]).join(', ')}` : 'Linggo-linggo';
    case 'monthly':
      return r.monthDays.length ? `Tuwing ${r.monthDays.join(' at ')} ng buwan` : 'Buwan-buwan';
    case 'yearly':
      return 'Taon-taon';
  }
}
