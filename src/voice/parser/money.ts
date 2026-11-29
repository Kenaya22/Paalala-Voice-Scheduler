import { startOfDay } from 'date-fns';
import type { MoneyKind } from '../../types';
import { extractDate } from './dates';
import { cleanTitle, restoreCase } from './title';
import { Work } from './work';

/** Budget categories, with the words people say for them. */
export const CATEGORIES: { id: string; label: string; words: string[] }[] = [
  { id: 'food', label: 'Pagkain', words: ['food', 'pagkain', 'kain', 'kumain', 'lunch', 'dinner', 'breakfast', 'almusal', 'tanghalian', 'hapunan', 'merienda', 'meryenda', 'snack', 'snacks', 'coffee', 'kape', 'jollibee', 'mcdo', 'restaurant', 'resto', 'ulam', 'baon', 'milk tea', 'milktea', 'pizza', 'foodpanda'] },
  { id: 'groceries', label: 'Groceries', words: ['grocery', 'groceries', 'palengke', 'supermarket', 'sm', 'puregold', 'grocery items', 'bigas', 'rice', 'gatas'] },
  { id: 'transport', label: 'Transpo', words: ['transpo', 'transport', 'transportation', 'pamasahe', 'fare', 'grab', 'angkas', 'joyride', 'jeep', 'jeepney', 'tricycle', 'trike', 'taxi', 'bus', 'mrt', 'lrt', 'gas', 'gasolina', 'diesel', 'parking', 'toll', 'uber', 'move it'] },
  { id: 'bills', label: 'Bills', words: ['bills', 'bill', 'kuryente', 'meralco', 'tubig', 'water bill', 'maynilad', 'internet', 'wifi', 'pldt', 'globe', 'converge', 'load', 'nagpaload', 'paload', 'renta', 'rent', 'upa', 'association dues', 'insurance', 'credit card', 'loan', 'utang'] },
  { id: 'shopping', label: 'Shopping', words: ['shopping', 'damit', 'clothes', 'shoes', 'sapatos', 'lazada', 'shopee', 'gadget', 'bag', 'gift', 'regalo'] },
  { id: 'health', label: 'Health', words: ['health', 'gamot', 'medicine', 'vitamins', 'doctor', 'doktor', 'hospital', 'checkup', 'check-up', 'dentist', 'pharmacy', 'botika', 'mercury', 'watsons', 'gym'] },
  { id: 'fun', label: 'Libangan', words: ['fun', 'libangan', 'sine', 'movie', 'movies', 'netflix', 'spotify', 'gala', 'inuman', 'party', 'games', 'game', 'concert', 'travel', 'trip', 'outing', 'bakasyon'] },
  { id: 'school', label: 'School', words: ['school', 'tuition', 'libro', 'books', 'book', 'project', 'school supplies', 'eskwela', 'enrollment'] },
  { id: 'family', label: 'Pamilya', words: ['family', 'pamilya', 'padala', 'anak', 'nanay', 'tatay', 'mama', 'papa', 'lola', 'lolo', 'allowance'] },
  { id: 'savings', label: 'Ipon', words: ['savings', 'ipon', 'ipinon', 'save', 'investment', 'invest'] },
  { id: 'income', label: 'Income', words: ['sweldo', 'suweldo', 'salary', 'sahod', 'kita', 'income', 'bonus', '13th month', 'commission', 'sideline', 'bayad sa akin'] },
  { id: 'other', label: 'Iba pa', words: ['other', 'iba', 'misc', 'miscellaneous'] }
];

export const categoryLabel = (id: string) => (id === 'all' ? 'Lahat' : CATEGORIES.find((c) => c.id === id)?.label ?? id);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function findCategory(text: string): string | undefined {
  let best: { id: string; len: number } | undefined;
  for (const c of CATEGORIES)
    for (const w of c.words) {
      if (new RegExp(`\\b${esc(w)}\\b`).test(text) && (!best || w.length > best.len)) best = { id: c.id, len: w.length };
    }
  return best?.id;
}

const SMALL: Record<string, number> = {
  isang: 1, isa: 1, one: 1, a: 1, dalawang: 2, dalawa: 2, two: 2, tatlong: 3, tatlo: 3, three: 3, apat: 4, 'apat na': 4, four: 4,
  limang: 5, lima: 5, five: 5, anim: 6, 'anim na': 6, six: 6, pitong: 7, pito: 7, seven: 7, walong: 8, walo: 8, eight: 8,
  siyam: 9, 'siyam na': 9, nine: 9, sampung: 10, sampu: 10, ten: 10, twenty: 20, fifty: 50
};
const SMALL_RE = Object.keys(SMALL).sort((a, b) => b.length - a.length).join('|');

/** Amount in pesos: "₱1,500", "1.5k", "500 pesos", "isang libo't limang daan", "two thousand". */
export const AMOUNT_RE = new RegExp(
  String.raw`(?:₱|php\s*|p(?=\d))?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(k\b|thousand\b|libo\b|hundred\b|daan\b)?(?:\s*(?:pesos?|piso|php|peso))?|\b(${SMALL_RE})(?:[\s-]+(?:na\s+)?)(libo|thousand|daan|raan|hundred)(?:'?t?\s+(?:at\s+)?(${SMALL_RE})\s*(daan|raan|hundred))?(?:\s*(?:pesos?|piso))?`
);

export function amountFrom(m: RegExpExecArray): number | undefined {
  if (m[1]) {
    let n = parseFloat(m[1].replace(/,/g, ''));
    const mult = m[2];
    if (mult && /k|thousand|libo/.test(mult)) n *= 1000;
    else if (mult && /hundred|daan/.test(mult)) n *= 100;
    return n;
  }
  if (m[3]) {
    let n = SMALL[m[3]] * (/libo|thousand/.test(m[4]) ? 1000 : 100);
    if (m[5]) n += SMALL[m[5]] * 100;
    return n;
  }
  return undefined;
}

export type MoneyParsed =
  | { intent: 'expense'; kind: MoneyKind; amount: number; category: string; note: string; date: Date; heard: string }
  | { intent: 'set_budget'; amount: number; category: string; period: 'week' | 'month'; heard: string }
  | { intent: 'ask_spent'; category?: string; range: 'today' | 'week' | 'month' | 'yesterday'; heard: string }
  | { intent: 'ask_budget'; category?: string; period?: 'week' | 'month'; heard: string }
  | { intent: 'undo_expense'; heard: string };

const SPEND = /\b(gumastos|ginastos|nagastos|gastos|gastusin|nag-?gastos|spent|spend|spending|bumili|binili|bought|buy|purchased|nagbayad|nag-?bayad|binayaran\s+ko|pinambayad|paid|pay|expense|gasto|nag-?(?:grocery|grab|taxi|load|gas|pa-?gas|lunch|dinner|shopping)|nagpa-?load|kumain\s+(?:kami|ako)|nag-?lunch|nag-?dinner)\b/;
const INCOME = /\b(natanggap|tumanggap|received|got\s+paid|kumita|kinita|sumahod|sweldo|suweldo|sahod|salary|income|bonus)\b/;
const FUTURE = /\b(paalala|remind|bukas|tomorrow|mamaya|later|next|susunod|tuwing|every|bago|before|due|deadline|task|until|till|hanggang|by)\b/;
const PERIOD_WEEK = /\b(week|linggo|lingguhan|weekly|this\s+week|ngayong\s+linggo)\b/;

function rangeOf(t: string): 'today' | 'week' | 'month' | 'yesterday' {
  if (/\b(kahapon|yesterday)\b/.test(t)) return 'yesterday';
  if (/\b(today|ngayon(?!g)|ngayong\s+araw|this\s+day)\b/.test(t)) return 'today';
  if (PERIOD_WEEK.test(t)) return 'week';
  return 'month';
}

/** Money commands. Returns undefined when the sentence is not about money. */
export function parseMoney(text: string, input: string, now = new Date()): MoneyParsed | undefined {
  const heard = input.trim();

  // undo / delete last expense
  if (/\b(burahin|tanggalin|delete|remove|undo|i-?undo|cancel|alisin)\b.*\b(huling|last|latest)\b.*\b(gastos|gasto|expense|entry|spending|nagastos|bili)\b/.test(text))
    return { intent: 'undo_expense', heard };

  // questions: how much did I spend / how much is left
  const askLeft = /\b(natitira|natira|left|remaining|pa\s+ako|budget\s+ko|ang\s+budget|my\s+budget|how\s+much\s+budget|status\s+ng\s+budget)\b/;
  const askSpent = /\b(magkano|how\s+much|ilan|total|kabuuan)\b.*\b(nagastos|ginastos|gastos|gasto|spent|spend|spending|expenses?|nabili|binili)\b|\b(gastos|expenses?|spending)\s+ko\b.*\b(ngayon|today|week|linggo|buwan|month|kahapon|yesterday)\b/;
  const isQuestion = /\?|^\s*(magkano|how|ilan|ano|what|may|meron|tapos\s+na\s+ba)\b/.test(input.toLowerCase()) || /\b(magkano|how\s+much)\b/.test(text);
  if (isQuestion && /\b(budget)\b/.test(text) && askLeft.test(text) && !/\b(set|gawing|i-?set|ilagay)\b/.test(text) && !AMOUNT_RE.test(text.replace(/\b(19|20)\d{2}\b/g, '')))
    return { intent: 'ask_budget', category: findCategory(text), period: PERIOD_WEEK.test(text) ? 'week' : undefined, heard };
  if (isQuestion && askLeft.test(text) && /\b(natitira|natira|left|remaining)\b/.test(text))
    return { intent: 'ask_budget', category: findCategory(text), period: PERIOD_WEEK.test(text) ? 'week' : undefined, heard };
  if (askSpent.test(text) && (isQuestion || /\b(magkano|how\s+much)\b/.test(text)))
    return { intent: 'ask_spent', category: findCategory(text.replace(/\b(nagastos|gastos|spent)\b/g, '')), range: rangeOf(text), heard };

  // set a budget: "budget ko sa pagkain 5000", "set food budget to 3k this week"
  if (/\bbudget\b/.test(text)) {
    const am = AMOUNT_RE.exec(text);
    const amount = am ? amountFrom(am) : undefined;
    if (amount && amount > 0) {
      const period = PERIOD_WEEK.test(text) ? 'week' : 'month';
      return { intent: 'set_budget', amount, category: findCategory(text.replace(/\bbudget\b/g, '')) ?? 'all', period, heard };
    }
  }

  // log spending / income
  const hasCurrency = /₱|\bpesos?\b|\bpiso\b|\bphp\b|\d\s*k\b/.test(text);
  const income = INCOME.test(text);
  const spend = SPEND.test(text);
  if (!income && !spend && !hasCurrency) return undefined;
  if (FUTURE.test(text) && !/\b(kahapon|yesterday|kanina|earlier)\b/.test(text)) return undefined;
  if (/\b\d{1,2}(:\d{2})?\s*(am|pm)\b/.test(text) && !hasCurrency) return undefined; // a clock time, not money
  const w = new Work(text);
  // dates first, so "Dec 20" is not read as 20 pesos
  let date = now;
  if (w.take(/\b(kahapon|yesterday)\b/)) date = new Date(startOfDay(now).getTime() - 864e5 + 12 * 3600e3);
  else {
    const d = extractDate(w, now);
    if (d && d.date > startOfDay(now)) return undefined; // a future date is a reminder, not spending
    if (d) date = d.date.getTime() === startOfDay(now).getTime() ? now : new Date(d.date.getTime() + 12 * 3600e3);
  }
  w.take(/\b(kanina|earlier|today|ngayon)\b/);
  const am = w.take(AMOUNT_RE);
  const amount = am ? amountFrom(am) : undefined;
  if (!amount || amount <= 0) return undefined;

  const kind: MoneyKind = income && !spend ? 'income' : 'expense';
  const category = kind === 'income' ? 'income' : findCategory(w.text) ?? 'other';
  // the rest is the note: "lunch with team"
  let rest = w.text
    .replace(SPEND, ' ')
    .replace(INCOME, kind === 'income' ? '$&' : ' ')
    .replace(/\b(ako|ko|ng|nang|ang|para\s+sa|para|sa|on|for|of|worth|halaga|na|nag|i|my|kami|po|lang|total|ay|mga|pesos?|piso|php)\b/g, ' ')
    .replace(/₱/g, ' ');
  rest = cleanTitle(rest);
  const note = rest ? restoreCase(rest, input) : categoryLabel(category);
  return { intent: 'expense', kind, amount: Math.round(amount * 100) / 100, category, note, date, heard };
}

export function formatPeso(n: number): string {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
}

export function spokenPeso(n: number): string {
  return `${Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2)} pesos`;
}
