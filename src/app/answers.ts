import { differenceInCalendarDays, format, startOfDay } from 'date-fns';
import type { Item } from '../types';
import type { Question } from '../voice/parser/questions';
import { HELP_LINES } from '../voice/parser/questions';
import type { MoneyParsed } from '../voice/parser/money';
import { categoryLabel, formatPeso, spokenPeso } from '../voice/parser/money';
import { findMatches } from '../logic/match';
import { nextOccurrence, occurrencesBetween, occTime, type Occurrence } from '../logic/schedule';
import { budgetReply, budgetStatus, spentReply } from '../logic/budget';
import { capitalize, dayLabel, durationText, fmtTime, spokenWhen, tagalogTime } from '../logic/format';
import { useData, uid } from '../store/store';
import { useUI } from '../store/ui';
import { say } from './commands';

const DAYS_TL = ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'];
const MONTHS_TL = ['Enero', 'Pebrero', 'Marso', 'Abril', 'Mayo', 'Hunyo', 'Hulyo', 'Agosto', 'Setyembre', 'Oktubre', 'Nobyembre', 'Disyembre'];

function answer(title: string, text: string, lines?: readonly (readonly [string, string])[]) {
  useUI.getState().set({ answer: { title, text, lines }, preview: null });
  say(text);
}

/** The next thing coming up (not done), optionally of one type. */
export function nextUp(items: Item[], now: Date, type?: Item['type']): Occurrence | undefined {
  const pool = items.filter((i) => !type || i.type === type);
  const occ = occurrencesBetween(pool, startOfDay(now), new Date(now.getTime() + 60 * 864e5)).filter((o) => {
    if (o.done) return false;
    if (o.allDay) return o.date >= startOfDay(now);
    return occTime(o) > now;
  });
  return occ.sort((a, b) => occTime(a).getTime() - occTime(b).getTime() || Number(a.allDay) - Number(b.allDay))[0];
}

function countdown(o: Occurrence, now: Date, tl: boolean): string {
  const at = occTime(o);
  if (o.allDay) {
    const d = differenceInCalendarDays(at, now);
    return d === 0 ? (tl ? 'ngayong araw' : 'today') : tl ? `${d} araw pa` : `in ${d} day${d === 1 ? '' : 's'}`;
  }
  return tl ? `${durationText(at.getTime() - now.getTime(), 'fil-PH')} pa` : `in ${durationText(at.getTime() - now.getTime(), 'en-PH')}`;
}

export function answerQuestion(q: Question): string {
  const data = useData.getState();
  const lang = data.settings.lang;
  const tl = lang === 'fil-PH';
  const now = new Date();

  switch (q.intent) {
    case 'help': {
      const text = tl ? 'Ito ang mga pwede mong sabihin.' : 'Here is what you can say.';
      answer(tl ? 'Mga pwedeng sabihin' : 'What you can say', text, HELP_LINES);
      return 'Help';
    }
    case 'ask_time': {
      const text = tl ? `${capitalize(tagalogTime(now))} na.` : `It's ${fmtTime(now)}.`;
      answer(tl ? 'Oras' : 'Time', text);
      return 'Time';
    }
    case 'ask_date': {
      const text = tl
        ? `Ngayon ay ${DAYS_TL[now.getDay()]}, ${MONTHS_TL[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}.`
        : `Today is ${format(now, 'EEEE, MMMM d, yyyy')}.`;
      answer(tl ? 'Petsa' : 'Date', text);
      return 'Date';
    }
    case 'ask_next': {
      const o = nextUp(data.items, now, q.type);
      const text = o
        ? tl
          ? `Susunod: ${o.item.title}, ${spokenWhen(occTime(o), o.allDay, lang, now).toLowerCase()} — ${countdown(o, now, true)}.`
          : `Next: ${o.item.title}, ${spokenWhen(occTime(o), o.allDay, lang, now)} — ${countdown(o, now, false)}.`
        : tl
          ? 'Wala ka nang susunod na naka-schedule.'
          : 'Nothing else is coming up.';
      answer(tl ? 'Susunod' : 'Up next', text);
      return 'Next';
    }
    case 'ask_when': {
      if (!q.query && q.date) {
        const d = differenceInCalendarDays(q.date, now);
        const label = q.label ?? (tl ? `${MONTHS_TL[q.date.getMonth()]} ${q.date.getDate()}` : format(q.date, 'MMMM d'));
        const text =
          d === 0 ? (tl ? `${label} na ngayon!` : `${label} is today!`) : tl ? `${d} araw pa bago ang ${label}.` : `${d} day${d === 1 ? '' : 's'} until ${label}.`;
        answer(tl ? 'Countdown' : 'Countdown', text);
        return `Countdown ${label}`;
      }
      const item = findMatches(data.items, q.query, now, q.date)[0];
      const o = item ? nextOccurrence(item, startOfDay(now)) : undefined;
      if (!item || !o) {
        const text = tl ? `Hindi ko mahanap ang "${q.query}" sa schedule mo.` : `I couldn't find "${q.query}" in your schedule.`;
        answer(tl ? 'Gaano katagal' : 'How long', text);
        return text;
      }
      const at = occTime(o);
      const past = !o.allDay && at <= now;
      const text = past
        ? tl
          ? `Ang ${o.item.title} ay nagsimula na, ${fmtTime(at)}.`
          : `${o.item.title} already started at ${fmtTime(at)}.`
        : tl
          ? `Ang ${o.item.title} ay ${spokenWhen(at, o.allDay, lang, now).toLowerCase()} — ${countdown(o, now, true)}.`
          : `${o.item.title} is ${spokenWhen(at, o.allDay, lang, now)} — ${countdown(o, now, false)}.`;
      answer(tl ? 'Gaano katagal pa' : 'How long until', text);
      return `When: ${o.item.title}`;
    }
    case 'ask_duration': {
      const item = findMatches(data.items, q.query, now)[0];
      if (!item) {
        const text = tl ? `Hindi ko mahanap ang "${q.query}".` : `I couldn't find "${q.query}".`;
        answer(tl ? 'Tagal' : 'Duration', text);
        return text;
      }
      let text: string;
      if (item.start && item.end) {
        const s = new Date(item.start), e = new Date(item.end);
        text = tl
          ? `Ang ${item.title} ay ${durationText(e.getTime() - s.getTime(), 'fil-PH')}, mula ${fmtTime(s)} hanggang ${fmtTime(e)}.`
          : `${item.title} is ${durationText(e.getTime() - s.getTime(), 'en-PH')}, from ${fmtTime(s)} to ${fmtTime(e)}.`;
      } else
        text = tl
          ? `Walang nakatakdang tagal ang ${item.title}. Sabihin: "Meeting bukas 3pm for 2 hours".`
          : `${item.title} has no set length. Try: "Meeting tomorrow 3pm for 2 hours".`;
      answer(tl ? 'Tagal' : 'Duration', text);
      return `Duration: ${item.title}`;
    }
  }
}

/** Expenses, income and budgets by voice. Returns a short log line. */
export function handleMoney(m: MoneyParsed, source: 'voice' | 'typed', logId: string): string {
  const data = useData.getState();
  const ui = useUI.getState();
  const tl = data.settings.lang === 'fil-PH';
  const now = new Date();
  switch (m.intent) {
    case 'expense': {
      ui.set({
        moneyPreview: {
          kind: m.kind,
          amount: m.amount,
          category: m.category,
          note: m.note,
          date: m.date.toISOString(),
          source,
          heard: source === 'voice' ? m.heard : undefined,
          logId
        },
        preview: null,
        answer: null
      });
      if (source === 'voice')
        say(
          tl
            ? `${spokenPeso(m.amount)}, ${m.kind === 'income' ? 'kita' : categoryLabel(m.category).toLowerCase()}, ${m.note}. I-save ko?`
            : `${spokenPeso(m.amount)}, ${m.kind === 'income' ? 'income' : categoryLabel(m.category).toLowerCase()}, ${m.note}. Save it?`
        );
      return `${m.kind === 'income' ? 'Income' : 'Expense'}: ${formatPeso(m.amount)} · ${categoryLabel(m.category)} · ${m.note}`;
    }
    case 'set_budget': {
      data.setBudget({ category: m.category, amount: m.amount, period: m.period });
      const what = m.category === 'all' ? '' : tl ? ` sa ${categoryLabel(m.category).toLowerCase()}` : ` for ${categoryLabel(m.category).toLowerCase()}`;
      const per = m.period === 'week' ? (tl ? 'kada linggo' : 'a week') : tl ? 'kada buwan' : 'a month';
      const text = tl ? `Na-set ang budget${what}: ${spokenPeso(m.amount)} ${per}.` : `Budget set${what}: ${spokenPeso(m.amount)} ${per}.`;
      ui.showToast(text, true);
      say(text);
      return `Budget ${categoryLabel(m.category)} ${formatPeso(m.amount)}/${m.period}`;
    }
    case 'ask_spent': {
      const text = spentReply(data.expenses, m.range, m.category, tl, now);
      answer(tl ? 'Gastos' : 'Spending', text);
      return 'Spending';
    }
    case 'ask_budget': {
      const text = budgetReply(data.expenses, data.budgets, m.category, m.period, tl, now);
      answer('Budget', text);
      return 'Budget left';
    }
    case 'undo_expense': {
      const last = [...data.expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (!last) {
        const t = tl ? 'Wala pang naka-log na gastos.' : 'No expenses logged yet.';
        ui.showToast(t);
        say(t);
        return t;
      }
      const q = tl ? `Burahin ang ${formatPeso(last.amount)} · ${last.note}?` : `Delete ${formatPeso(last.amount)} · ${last.note}?`;
      ui.set({
        confirm: {
          text: q,
          onYes: () => {
            useData.getState().removeExpense(last.id);
            const t = tl ? 'Binura ang huling gastos.' : 'Deleted the last expense.';
            useUI.getState().showToast(t, true);
            say(t);
          }
        }
      });
      say(q);
      return 'Asked to delete last expense';
    }
  }
}

export function saveMoneyPreview() {
  const ui = useUI.getState();
  const data = useData.getState();
  const p = ui.moneyPreview;
  if (!p) return;
  const { logId, ...rest } = p;
  const e = { ...rest, id: uid(), createdAt: new Date().toISOString() };
  data.addExpense(e);
  data.updateLog(logId, { parsed: `${e.kind === 'income' ? 'Income' : 'Expense'}: ${formatPeso(e.amount)} · ${categoryLabel(e.category)} · ${e.note}` });
  ui.set({ moneyPreview: null, transcript: '' });
  const tl = data.settings.lang === 'fil-PH';
  let text = tl ? `Na-save: ${spokenPeso(e.amount)}.` : `Saved: ${spokenPeso(e.amount)}.`;
  // budget nudge
  if (e.kind === 'expense') {
    const b = useData.getState().budgets.find((x) => x.category === e.category) ?? useData.getState().budgets.find((x) => x.category === 'all');
    if (b) {
      const s = budgetStatus(useData.getState().expenses, b, new Date());
      const name = b.category === 'all' ? '' : tl ? ` sa ${categoryLabel(b.category).toLowerCase()}` : ` for ${categoryLabel(b.category).toLowerCase()}`;
      if (s.left < 0) text += tl ? ` Lampas ka na sa budget${name}.` : ` You're over budget${name}.`;
      else if (s.pct >= 0.8) text += tl ? ` ${Math.round(s.pct * 100)}% na ng budget${name}.` : ` ${Math.round(s.pct * 100)}% of your budget${name} is used.`;
      else text += tl ? ` Natitira${name}: ${spokenPeso(s.left)}.` : ` Left${name}: ${spokenPeso(s.left)}.`;
    }
  }
  ui.showToast(text, true);
  say(text);
}

export { dayLabel };
