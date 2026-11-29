import { differenceInMinutes, startOfDay } from 'date-fns';
import type { Item } from '../types';
import { occursOn } from './repeat';
import { nextOccurrence, occTime } from './schedule';

const STOP = new Set(['the', 'my', 'a', 'an', 'ko', 'mo', 'yung', 'ang', 'sa', 'ng', 'na', 'reminder', 'paalala', 'task', 'event', 'with', 'kay', 'si', 'ni']);

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9ñáéíóú]+/i)
    .filter((w) => w && !STOP.has(w));

/** Rank items whose title matches the spoken words ("yung meeting", "dentist"). */
export function findMatches(items: Item[], query: string, now = new Date(), day?: Date): Item[] {
  const q = words(query);
  const scored = items
    .map((it) => {
      const t = words(it.title);
      let score = 0;
      for (const w of q) {
        if (t.includes(w)) score += 3;
        else if (t.some((x) => x.startsWith(w) || w.startsWith(x))) score += 2;
        else if (it.title.toLowerCase().includes(w)) score += 1;
      }
      if (!q.length) score = 0.5; // nothing said: closest upcoming item wins
      if (score === 0) return { it, score };
      if (day && occursOn(it, day)) score += 2;
      if (!it.done) score += 1;
      const next = nextOccurrence(it, startOfDay(now));
      if (next) {
        const mins = Math.abs(differenceInMinutes(occTime(next), now));
        score += Math.max(0, 1 - mins / (60 * 24 * 14));
      }
      return { it, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((s) => s.it);
}
