/** Spanish-derived numbers used for telling time in Tagalog ("alas tres"). */
export const SPANISH_HOURS: Record<string, number> = {
  una: 1, uno: 1,
  dos: 2,
  tres: 3,
  kwatro: 4, kuwatro: 4, cuatro: 4, kuatro: 4,
  singko: 5, sinko: 5, cinco: 5,
  sais: 6, seis: 6,
  siyete: 7, syete: 7, siete: 7,
  otso: 8, ocho: 8,
  nuwebe: 9, nueve: 9, nwebe: 9,
  diyes: 10, dies: 10, diez: 10,
  onse: 11, once: 11,
  dose: 12, doce: 12
};

export const SPANISH_MINUTES: Record<string, number> = {
  medya: 30, media: 30, 'y medya': 30,
  singko: 5, sinko: 5,
  diyes: 10, dies: 10,
  kinse: 15, kinsi: 15,
  beinte: 20, bente: 20, beynte: 20,
  'beinte singko': 25, 'bente singko': 25,
  trenta: 30, trienta: 30,
  'trenta y singko': 35,
  kwarenta: 40, kuwarenta: 40,
  'kwarenta y singko': 45, 'kuwarenta y singko': 45,
  singkwenta: 50, sinkuwenta: 50,
  'singkwenta y singko': 55
};

export const ENGLISH_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45,
  'forty-five': 45, sixty: 60, an: 1, a: 1
};

/** Native Tagalog counting numbers, with linker forms (isang, dalawang…). */
export const TAGALOG_NUMBERS: Record<string, number> = {
  isa: 1, isang: 1,
  dalawa: 2, dalawang: 2,
  tatlo: 3, tatlong: 3,
  apat: 4, 'apat na': 4,
  lima: 5, limang: 5,
  anim: 6, 'anim na': 6,
  pito: 7, pitong: 7,
  walo: 8, walong: 8,
  siyam: 9, 'siyam na': 9,
  sampu: 10, sampung: 10,
  labinlima: 15, labinlimang: 15,
  dalawampu: 20, dalawampung: 20,
  tatlumpu: 30, tatlumpung: 30,
  apatnapu: 40, apatnapung: 40,
  limampu: 50,
  kalahating: 0.5, kalahati: 0.5
};

const ALL_COUNT: Record<string, number> = { ...ENGLISH_NUMBERS, ...TAGALOG_NUMBERS, ...SPANISH_HOURS, kinse: 15, trenta: 30, beinte: 20, bente: 20 };

/** Regex fragment matching a count written as digits or words. */
export const COUNT_RE = `(\\d+(?:\\.\\d+)?|${Object.keys(ALL_COUNT)
  .sort((a, b) => b.length - a.length)
  .map((k) => k.replace(/[-_]/g, '[-\\s]?'))
  .join('|')})`;

export function toCount(word: string): number | undefined {
  const w = word.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
  const key = w.replace(/\s+/g, ' ');
  if (key in ALL_COUNT) return ALL_COUNT[key];
  const dashed = key.replace(/[\s]/g, '-');
  if (dashed in ALL_COUNT) return ALL_COUNT[dashed];
  return undefined;
}

export const HOUR_WORD_RE = `(\\d{1,2}|${Object.keys(SPANISH_HOURS)
  .filter((k) => !k.endsWith('_'))
  .sort((a, b) => b.length - a.length)
  .join('|')})`;

export const MINUTE_WORD_RE = `(${Object.keys(SPANISH_MINUTES)
  .sort((a, b) => b.length - a.length)
  .map((k) => k.replace(/ /g, '\\s+'))
  .join('|')})`;

export function hourWord(w: string): number | undefined {
  if (/^\d+$/.test(w)) return parseInt(w, 10);
  return SPANISH_HOURS[w];
}

export function minuteWord(w: string): number | undefined {
  return SPANISH_MINUTES[w.replace(/\s+/g, ' ')];
}

/** "30 minutes" / "isang oras" / "kalahating oras" → minutes */
export function durationToMinutes(count: string, unit: string): number | undefined {
  const n = toCount(count);
  if (n === undefined) return undefined;
  const u = unit.toLowerCase();
  if (/^(h|hr|hrs|hour|hours|oras)$/.test(u)) return Math.round(n * 60);
  if (/^(d|day|days|araw)$/.test(u)) return Math.round(n * 1440);
  if (/^(w|wk|week|weeks|linggo)$/.test(u)) return Math.round(n * 10080);
  return Math.round(n);
}

export const UNIT_RE = '(minutes?|mins?|minuto|m|hours?|hrs?|h|oras|days?|araw|weeks?)';
