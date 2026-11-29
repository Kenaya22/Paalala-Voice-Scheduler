import { startOfDay } from 'date-fns';
import { extractDate } from './dates';
import { Work } from './work';

export type Question =
  | { intent: 'ask_when'; query: string; date?: Date; label?: string }
  | { intent: 'ask_duration'; query: string }
  | { intent: 'ask_next'; type?: 'event' | 'reminder' | 'task' }
  | { intent: 'ask_time' }
  | { intent: 'ask_date' }
  | { intent: 'help' };

/** Holidays people ask about ("ilang araw pa bago Pasko?"). */
function holiday(t: string, now: Date): { date: Date; label: string } | undefined {
  const y = now.getFullYear();
  const next = (m: number, d: number) => {
    const x = new Date(y, m, d);
    return x < startOfDay(now) ? new Date(y + 1, m, d) : x;
  };
  if (/\b(pasko|christmas|xmas)\b/.test(t)) return { date: next(11, 25), label: 'Pasko' };
  if (/\b(noche\s+buena|christmas\s+eve)\b/.test(t)) return { date: next(11, 24), label: 'Noche Buena' };
  if (/\b(bagong\s+taon|new\s+year)\b/.test(t)) return { date: next(0, 1), label: 'Bagong Taon' };
  if (/\b(valentine'?s?|araw\s+ng\s+mga\s+puso)\b/.test(t)) return { date: next(1, 14), label: "Valentine's Day" };
  if (/\b(undas|all\s+saints)\b/.test(t)) return { date: next(10, 1), label: 'Undas' };
  if (/\b(independence\s+day|araw\s+ng\s+kalayaan)\b/.test(t)) return { date: next(5, 12), label: 'Araw ng Kalayaan' };
  if (/\b(rizal\s+day)\b/.test(t)) return { date: next(11, 30), label: 'Rizal Day' };
  return undefined;
}

const FILLER = /\b(ang|yung|'yung|ung|iyong|the|my|ko|aking|sa|ng|na|ba|pa|po|is|are|until|till|before|bago|hanggang|mag|ako|i|have|has|until\s+my|starts?|magsisimula|mangyayari|darating|left|natitira)\b/g;

function cleanQuery(s: string): string {
  return s.replace(/[?,.!]/g, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
}

export function parseQuestion(text: string, now = new Date()): Question | undefined {
  const t = text.replace(/\?/g, ' ').replace(/\s+/g, ' ').trim();

  if (/^(help|tulong|tulungan\s+mo\s+ako|what\s+can\s+i\s+say|ano(ng)?\s+(pwede|puwede)\s+(kong\s+)?(sabihin|i-?utos)|commands?|mga\s+utos)\b/.test(t)) return { intent: 'help' };
  if (/\b(anong\s+oras\s+na|ano\s+oras\s+na|what\s+time\s+is\s+it|what'?s\s+the\s+time|oras\s+na\s+ba|time\s+check)\b/.test(t)) return { intent: 'ask_time' };
  if (/\b(anong\s+(araw|petsa)\s+(na\s+)?ngayon|ano\s+(ang\s+)?petsa|what\s+day\s+is\s+(it|today)|what'?s\s+the\s+date|what\s+is\s+the\s+date|anong\s+petsa)\b/.test(t)) return { intent: 'ask_date' };

  if (/\b(ano(ng)?\s+(ang\s+)?susunod|what'?s\s+next|what\s+is\s+next|next\s+(na\s+)?(event|item|meeting|reminder|task|schedule|lakad)|ano\s+next|ano(ng)?\s+next\s+ko|sunod\s+(kong|ko)|up\s+next|my\s+next)\b/.test(t)) {
    const type = /\b(meeting|event|lakad)\b/.test(t) ? 'event' : /\b(reminder|paalala)\b/.test(t) ? 'reminder' : /\b(task|gagawin|deadline)\b/.test(t) ? 'task' : undefined;
    return { intent: 'ask_next', type };
  }

  // "how long is my meeting" / "gaano katagal ang meeting" (duration)
  const dur = /^(?:gaano\s+(?:ka)?tagal|how\s+long)\s+(?:ang|yung|'yung|is|was|will)\s+(?:the\s+|my\s+)?(.+?)(?:\s+(?:tatagal|take|last))?$/.exec(t);
  if (dur && !/\b(pa|until|till|before|bago|hanggang|left)\b/.test(t)) return { intent: 'ask_duration', query: cleanQuery(dur[1]) };

  // "how long until X", "gaano katagal pa bago X", "ilang araw pa bago X", "kailan yung X", "when is my X"
  const until =
    /^(?:gaano\s+(?:ka)?tagal(?:\s+pa)?|how\s+(?:long|many\s+(?:days|hours|minutes))|ilang\s+(?:araw|oras|minuto|linggo|buwan)(?:\s+na)?(?:\s+pa)?|kailan|when(?:'s|\s+is|\s+are|\s+do|\s+will)?|countdown(?:\s+to)?)\b\s*(.*)$/.exec(t);
  if (until && !/\b(free|bakante|available|libre)\b/.test(t)) {
    const rest = until[1];
    const h = holiday(rest, now);
    if (h) return { intent: 'ask_when', query: '', date: h.date, label: h.label };
    const w = new Work(rest);
    const d = extractDate(w, now);
    const q = cleanQuery(w.text);
    if (d && !q) return { intent: 'ask_when', query: '', date: d.date };
    if (q) return { intent: 'ask_when', query: q, date: d?.date };
  }
  return undefined;
}

export const HELP_LINES = [
  ['Mag-schedule', 'Paalala bukas 3pm meeting with client'],
  ['Repeat', 'Tuwing Lunes 7am, staff meeting'],
  ['Task', 'Task: submit report bago Biyernes'],
  ['Basahin ang araw', 'Ano schedule ko bukas?'],
  ['Susunod', 'Ano susunod ko?'],
  ['Gaano katagal', 'Gaano katagal pa bago meeting?'],
  ['Countdown', 'Ilang araw pa bago Pasko?'],
  ['Free time', 'Kailan ako free this week?'],
  ['Ilipat', 'Ilipat yung meeting sa 4pm'],
  ['Tapos na', 'Tapos na yung report'],
  ['Gastos', 'Gumastos ako ng 250 sa lunch'],
  ['Budget', 'Budget ko sa pagkain 5000 this month'],
  ['Magkano', 'Magkano na nagastos ko this week?'],
  ['Natitira', 'Magkano natitira sa budget ko?']
] as const;

