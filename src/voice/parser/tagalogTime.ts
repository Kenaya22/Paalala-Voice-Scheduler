import { HOUR_WORD_RE, MINUTE_WORD_RE, ENGLISH_NUMBERS, hourWord, minuteWord } from './numbers';
import type { Work } from './work';

export type Period = 'am' | 'pm' | 'umaga' | 'tanghali' | 'hapon' | 'gabi' | 'madaling-araw';

export interface TimeHit {
  h: number; // 0–23 when explicit, 1–12 when ambiguous
  m: number;
  ambiguous: boolean;
  end?: { h: number; m: number };
  /** set when only a part of day was said ("bukas ng umaga") */
  defaulted?: boolean;
}

const PRE = String.raw`(?:\b(?:at|@|ng|nang|sa|by|bandang|mga|around|ala|alas|a\s+las)\s+)?`;
const AMPM = String.raw`(am|pm)`;
const TL_PERIOD = String.raw`madaling[\s-]?araw|umaga|tanghaling\s+tapat|tanghali|hapon|gabi`;
const PERIOD_RE = String.raw`\b(?:(?:ng|nang|sa)\s+)?(${TL_PERIOD})\b|\b(?:(?:in\s+the|this)\s+)?(morning|afternoon|evening)\b|\b(?:in\s+the|at)\s+(night)\b`;

const ENG_HOURS = Object.entries(ENGLISH_NUMBERS)
  .filter(([, v]) => v >= 1 && v <= 12)
  .map(([k]) => k)
  .filter((k) => k.length > 2)
  .join('|');

export function periodWord(word: string): Period {
  const w = word.replace(/\s+/g, ' ');
  if (/madaling/.test(w)) return 'madaling-araw';
  if (/umaga|morning/.test(w)) return 'umaga';
  if (/tanghali/.test(w)) return 'tanghali';
  if (/hapon|afternoon/.test(w)) return 'hapon';
  return 'gabi';
}

/** Turn a 12-hour clock hour + a part of day into 0–23. */
export function applyPeriod(h: number, p: Period): number {
  switch (p) {
    case 'am':
    case 'umaga':
    case 'madaling-araw':
      return h === 12 ? 0 : h;
    case 'pm':
    case 'hapon':
      return h === 12 ? 12 : h + 12;
    case 'tanghali':
      return h === 12 || h === 11 ? h : h <= 3 ? h + 12 : h;
    case 'gabi':
      return h === 12 ? 0 : h + 12;
  }
}

const DEFAULT_FOR_PERIOD: Record<Period, number> = {
  am: 8, pm: 15, umaga: 8, 'madaling-araw': 5, tanghali: 12, hapon: 15, gabi: 19
};

function clean(h: number, m: number): boolean {
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

/**
 * Finds a clock time in the sentence. Ambiguous hours (no am/pm or part of
 * day) are returned as 1–12 with `ambiguous: true`; the caller decides.
 */
export function extractTime(w: Work): TimeHit | undefined {
  let hit: TimeHit | undefined;
  let m: RegExpExecArray | null;

  // Ranges: "3-5pm", "3pm to 5pm", "mula 2 hanggang 4 ng hapon"
  m = w.take(
    new RegExp(
      String.raw`\b(?:from\s+|mula\s+(?:sa\s+)?)?(?:alas\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|until|till|hanggang(?:\s+sa)?)\s*(?:alas\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b`
    )
  );
  if (m) {
    const endP = m[6] as 'am' | 'pm';
    const sh = +m[1], sm = +(m[2] ?? 0), eh = +m[4], em = +(m[5] ?? 0);
    let startP: 'am' | 'pm' = (m[3] as 'am' | 'pm') ?? endP;
    if (!m[3] && endP === 'pm' && sh > eh && sh !== 12) startP = 'am';
    const s = applyPeriod(sh, startP), e = applyPeriod(eh, endP);
    if (clean(s, sm) && clean(e, em)) return { h: s, m: sm, ambiguous: false, end: { h: e, m: em } };
  }

  // 3pm, 3:30 pm, 10am, 330pm
  m = w.take(new RegExp(String.raw`${PRE}\b(\d{1,2})(?:[:.](\d{2})|(\d{2}))?\s*${AMPM}\b`));
  if (m) {
    const h = +m[1], min = +(m[2] ?? m[3] ?? 0);
    if (h >= 1 && h <= 12) hit = { h: applyPeriod(h, m[4] as 'am' | 'pm'), m: min, ambiguous: false };
    else if (h <= 23) hit = { h, m: min, ambiguous: false };
  }

  // three pm, seven thirty pm, nine o'clock
  if (!hit) {
    m = w.take(
      new RegExp(
        String.raw`${PRE}\b(${ENG_HOURS})(?:\s+(thirty|fifteen|forty[\s-]five|o'?clock))?\s*(am|pm|o'?clock)\b`
      )
    );
    if (m) {
      const h = ENGLISH_NUMBERS[m[1]];
      const minWord = m[2] ?? '';
      const min = /thirty/.test(minWord) ? 30 : /fifteen/.test(minWord) ? 15 : /forty/.test(minWord) ? 45 : 0;
      if (m[3] === 'am' || m[3] === 'pm') hit = { h: applyPeriod(h, m[3]), m: min, ambiguous: false };
      else hit = { h, m: min, ambiguous: true };
    }
  }

  // alas tres, alas otso y medya, alas-dos, alas 4:30, a las singko y kinse
  if (!hit) {
    m = w.take(
      new RegExp(
        String.raw`\b(?:sa\s+|ng\s+|bandang\s+|mga\s+)?(?:alas|a\s+las)[\s-]*${HOUR_WORD_RE}\b(?::(\d{2}))?(?:\s*(?:y|i|')\s*${MINUTE_WORD_RE}\b|\s+(?:at\s+)?${MINUTE_WORD_RE}(?=\s|$))?`
      )
    );
    if (m) {
      const h = hourWord(m[1]);
      const min = m[2] ? +m[2] : m[3] ? minuteWord(m[3]) : m[4] ? minuteWord(m[4]) : 0;
      if (h !== undefined && min !== undefined) {
        hit = h > 12 ? { h, m: min, ambiguous: false } : { h, m: min, ambiguous: true };
      }
    }
  }

  // 15:30, 3:30, at 9, @ 7, 9 o'clock
  if (!hit) {
    m = w.take(new RegExp(String.raw`${PRE}\b([01]?\d|2[0-3])[:.]([0-5]\d)\b`));
    if (m) {
      const h = +m[1];
      hit = { h, m: +m[2], ambiguous: h >= 1 && h <= 12 };
    }
  }
  if (!hit) {
    m = w.take(/(?:\b(?:at|ng|sa|by)\s+)?\b(1[0-2]|[1-9])\s*o'?clock\b/);
    if (m) hit = { h: +m[1], m: 0, ambiguous: true };
  }
  if (!hit) {
    m = w.take(
      /\b(?:at|@|bandang|around|by)\s*(1[0-2]|[1-9])\b(?!\s*(?:minutes?|mins?|minuto|hours?|hrs?|oras|araw|days?|weeks?|th|st|nd|rd|\/|-\d|people|tao|na\b))/
    );
    if (m) hit = { h: +m[1], m: 0, ambiguous: true };
  }

  // "9 in the morning", "7 ng gabi"
  if (!hit) {
    const pm0 = w.take(
      new RegExp(String.raw`\b(1[0-2]|[1-9])(?::(\d{2}))?\s+(?:ng|nang|sa|in\s+the|at)\s+(${TL_PERIOD}|morning|afternoon|evening|night)\b`)
    );
    if (pm0) return { h: applyPeriod(+pm0[1], periodWord(pm0[3])), m: +(pm0[2] ?? 0), ambiguous: false };
  }

  // noon / midnight words
  if (!hit) {
    m = w.take(/\b(?:sa\s+|ng\s+|at\s+)?(tanghaling\s+tapat|noon|midday|hatinggabi|hating[\s-]gabi|midnight)\b/);
    if (m) {
      const night = /gabi|midnight/.test(m[1]);
      return { h: night ? 0 : 12, m: 0, ambiguous: false };
    }
  }

  // A part of day attached anywhere: "alas tres ng hapon", "bukas ng umaga"
  const pm = w.take(new RegExp(PERIOD_RE));
  const pword = pm ? pm[1] ?? pm[2] ?? pm[3] : undefined;
  if (hit && hit.ambiguous && pword) {
    hit = { h: applyPeriod(hit.h, periodWord(pword)), m: hit.m, ambiguous: false };
  } else if (!hit && pword) {
    const p = periodWord(pword);
    hit = { h: DEFAULT_FOR_PERIOD[p], m: 0, ambiguous: false, defaulted: true };
  }
  return hit;
}

/** "kapag alas tres" with no part of day: the reading people most likely mean. */
export function sensibleHour(h: number): number {
  if (h === 12) return 12;
  if (h >= 7 && h <= 11) return h; // morning
  return h + 12; // 1–6 → afternoon/evening
}
