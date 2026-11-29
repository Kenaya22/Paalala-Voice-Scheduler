import { differenceInCalendarDays, format } from 'date-fns';
import type { Block } from './freeTime';
import type { Occurrence } from './schedule';
import type { Settings } from '../types';

type Lang = Settings['lang'];

const HOURS_TL = ['dose', 'una', 'dos', 'tres', 'kwatro', 'singko', 'sais', 'siyete', 'otso', 'nuwebe', 'diyes', 'onse', 'dose'];
const DAYS_TL = ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'];
const MONTHS_TL = ['Enero', 'Pebrero', 'Marso', 'Abril', 'Mayo', 'Hunyo', 'Hulyo', 'Agosto', 'Setyembre', 'Oktubre', 'Nobyembre', 'Disyembre'];

export const fmtTime = (d: Date) => format(d, 'h:mm a');
export const fmtHour = (d: Date) => (d.getMinutes() ? format(d, 'h:mm a') : format(d, 'h a'));

export function dayLabel(d: Date, now = new Date()): string {
  const diff = differenceInCalendarDays(d, now);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return format(d, 'EEEE');
  return format(d, d.getFullYear() === now.getFullYear() ? 'EEE, MMM d' : 'EEE, MMM d, yyyy');
}

/** "alas tres ng hapon", "ala una y medya ng hapon", "alas dose ng tanghali" */
export function tagalogTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const h12 = h % 12;
  const word = HOURS_TL[h12];
  const alas = h12 === 1 ? 'ala una' : `alas ${word}`;
  const period = h === 0 ? 'ng hatinggabi' : h < 5 ? 'ng madaling araw' : h < 12 ? 'ng umaga' : h === 12 ? 'ng tanghali' : h < 18 ? 'ng hapon' : 'ng gabi';
  if (m === 0) return `${alas} ${period}`;
  if (m === 30) return `${alas} y medya ${period}`;
  return `${h12 === 0 ? 12 : h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function tagalogDay(d: Date, now = new Date()): string {
  const diff = differenceInCalendarDays(d, now);
  if (diff === 0) return 'Ngayon';
  if (diff === 1) return 'Bukas';
  if (diff === 2) return 'Sa makalawa';
  if (diff > 2 && diff < 7) return `Sa ${DAYS_TL[d.getDay()]}`;
  return `Sa ${MONTHS_TL[d.getMonth()]} ${d.getDate()}`;
}

export function spokenWhen(d: Date | undefined, allDay: boolean, lang: Lang, now = new Date()): string {
  if (!d) return lang === 'fil-PH' ? 'walang petsa' : 'no date';
  if (lang === 'fil-PH') return allDay ? tagalogDay(d, now) : `${tagalogDay(d, now)}, ${tagalogTime(d)}`;
  const day = dayLabel(d, now);
  return allDay ? day : `${day} at ${fmtHour(d)}`;
}

export function savedReply(when: Date | undefined, allDay: boolean, lang: Lang, now = new Date()): string {
  const w = spokenWhen(when, allDay, lang, now);
  return lang === 'fil-PH' ? `Na-save. ${w}.` : `Saved. ${w}.`;
}

function listJoin(parts: string[], lang: Lang): string {
  const and = lang === 'fil-PH' ? 'at' : 'and';
  if (parts.length <= 1) return parts.join('');
  if (parts.length === 2) return `${parts[0]} ${and} ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, ${and} ${parts[parts.length - 1]}`;
}

function occPhrase(o: Occurrence, lang: Lang): string {
  if (o.item.type === 'task') return lang === 'fil-PH' ? `deadline ng ${o.item.title.toLowerCase()}` : `${o.item.title} due`;
  if (o.allDay || !o.start) return o.item.title;
  return `${fmtHour(o.start)} ${o.item.title}`;
}

/** "Magandang umaga, Andrea! May 3 ka today: 10 AM finance meeting, …" */
export function dayBriefing(occs: Occurrence[], day: Date, lang: Lang, name = '', greet = false, now = new Date()): string {
  const open = occs.filter((o) => !o.done);
  const who = name ? `, ${name}` : '';
  const hour = now.getHours();
  const greeting = lang === 'fil-PH'
    ? hour < 12 ? `Magandang umaga${who}!` : hour < 18 ? `Magandang hapon${who}!` : `Magandang gabi${who}!`
    : hour < 12 ? `Good morning${who}!` : hour < 18 ? `Good afternoon${who}!` : `Good evening${who}!`;
  const diff = differenceInCalendarDays(day, now);
  const when = lang === 'fil-PH'
    ? diff === 0 ? 'today' : diff === 1 ? 'bukas' : tagalogDay(day, now).replace(/^Sa /, 'sa ')
    : diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : `on ${dayLabel(day, now)}`;
  let body: string;
  if (!open.length) body = lang === 'fil-PH' ? `Wala kang schedule ${when}. Enjoy!` : `Nothing on ${when === 'today' ? 'today' : when}. Enjoy!`;
  else {
    const list = listJoin(open.slice(0, 6).map((o) => occPhrase(o, lang)), lang);
    const more = open.length > 6 ? (lang === 'fil-PH' ? ` at ${open.length - 6} pa` : ` and ${open.length - 6} more`) : '';
    body = lang === 'fil-PH' ? `May ${open.length} ka ${when}: ${list}${more}.` : `You have ${open.length} ${when}: ${list}${more}.`;
  }
  return greet ? `${greeting} ${body}` : body;
}

export function freeTimeReply(days: { day: Date; blocks: Block[] }[], lang: Lang, now = new Date()): string {
  const withBlocks = days.filter((d) => d.blocks.length);
  if (!withBlocks.length) return lang === 'fil-PH' ? 'Wala kang bakanteng oras diyan.' : "You don't have open time then.";
  const parts = withBlocks.slice(0, 4).map(({ day, blocks }) => {
    const ranges = blocks.slice(0, 3).map((b) => `${fmtHour(b.start)} to ${fmtHour(b.end)}`);
    const label = days.length > 1 ? `${dayLabel(day, now)}: ` : '';
    return label + listJoin(ranges, lang);
  });
  return (lang === 'fil-PH' ? 'Free ka: ' : 'You are free ') + parts.join('; ') + '.';
}

/** "1 araw at 5 oras" / "1 day and 5 hours" / "25 minuto" */
export function durationText(ms: number, lang: Lang): string {
  const tl = lang === 'fil-PH';
  let mins = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(mins / 1440);
  mins -= d * 1440;
  const h = Math.floor(mins / 60);
  const m = mins - h * 60;
  const parts: string[] = [];
  if (d) parts.push(tl ? `${d} araw` : `${d} day${d === 1 ? '' : 's'}`);
  if (h) parts.push(tl ? `${h} oras` : `${h} hour${h === 1 ? '' : 's'}`);
  if (m && d === 0) parts.push(tl ? `${m} minuto` : `${m} minute${m === 1 ? '' : 's'}`);
  if (!parts.length) return tl ? 'wala pang isang minuto' : 'less than a minute';
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} ${tl ? 'at' : 'and'} ${parts[parts.length - 1]}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
