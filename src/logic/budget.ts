import { endOfDay, endOfMonth, endOfWeek, startOfDay, startOfMonth, startOfWeek, subDays, differenceInCalendarDays } from 'date-fns';
import type { Budget, Expense } from '../types';
import { categoryLabel, formatPeso, spokenPeso } from '../voice/parser/money';

export type Range = 'today' | 'yesterday' | 'week' | 'month';

export function rangeDates(r: Range, now = new Date()): { from: Date; to: Date } {
  switch (r) {
    case 'today':
      return { from: startOfDay(now), to: endOfDay(now) };
    case 'yesterday': {
      const y = subDays(now, 1);
      return { from: startOfDay(y), to: endOfDay(y) };
    }
    case 'week':
      return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
    case 'month':
      return { from: startOfMonth(now), to: endOfMonth(now) };
  }
}

export function inRange(e: Expense, from: Date, to: Date): boolean {
  const d = new Date(e.date);
  return d >= from && d <= to;
}

export function totalSpent(expenses: Expense[], from: Date, to: Date, category?: string): number {
  return round(
    expenses
      .filter((e) => e.kind === 'expense' && inRange(e, from, to) && (!category || category === 'all' || e.category === category))
      .reduce((s, e) => s + e.amount, 0)
  );
}

export function totalIncome(expenses: Expense[], from: Date, to: Date): number {
  return round(expenses.filter((e) => e.kind === 'income' && inRange(e, from, to)).reduce((s, e) => s + e.amount, 0));
}

export function byCategory(expenses: Expense[], from: Date, to: Date): { category: string; total: number }[] {
  const m = new Map<string, number>();
  for (const e of expenses) if (e.kind === 'expense' && inRange(e, from, to)) m.set(e.category, (m.get(e.category) ?? 0) + e.amount);
  return [...m.entries()].map(([category, total]) => ({ category, total: round(total) })).sort((a, b) => b.total - a.total);
}

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  left: number;
  pct: number;
  /** pesos per remaining day to stay on budget */
  perDay: number;
  daysLeft: number;
}

export function budgetStatus(expenses: Expense[], budget: Budget, now = new Date()): BudgetStatus {
  const { from, to } = rangeDates(budget.period, now);
  const spent = totalSpent(expenses, from, to, budget.category);
  const left = round(budget.amount - spent);
  const daysLeft = differenceInCalendarDays(to, now) + 1;
  return { budget, spent, left, pct: budget.amount ? spent / budget.amount : 0, perDay: left > 0 ? round(left / daysLeft) : 0, daysLeft };
}

export function allStatuses(expenses: Expense[], budgets: Budget[], now = new Date()): BudgetStatus[] {
  return budgets
    .map((b) => budgetStatus(expenses, b, now))
    .sort((a, b) => (a.budget.category === 'all' ? -1 : b.budget.category === 'all' ? 1 : b.pct - a.pct));
}

const round = (n: number) => Math.round(n * 100) / 100;

const RANGE_TL: Record<Range, string> = { today: 'ngayon', yesterday: 'kahapon', week: 'ngayong linggo', month: 'ngayong buwan' };
const RANGE_EN: Record<Range, string> = { today: 'today', yesterday: 'yesterday', week: 'this week', month: 'this month' };

export function spentReply(expenses: Expense[], range: Range, category: string | undefined, tl: boolean, now = new Date()): string {
  const { from, to } = rangeDates(range, now);
  const total = totalSpent(expenses, from, to, category);
  const where = category ? (tl ? ` sa ${categoryLabel(category).toLowerCase()}` : ` on ${categoryLabel(category).toLowerCase()}`) : '';
  if (!total) return tl ? `Wala ka pang nagastos${where} ${RANGE_TL[range]}.` : `You haven't spent anything${where} ${RANGE_EN[range]}.`;
  let text = tl ? `Nakagastos ka ng ${spokenPeso(total)}${where} ${RANGE_TL[range]}.` : `You spent ${spokenPeso(total)}${where} ${RANGE_EN[range]}.`;
  if (!category) {
    const top = byCategory(expenses, from, to)[0];
    if (top && top.total < total) text += tl ? ` Pinakamalaki: ${categoryLabel(top.category)}, ${spokenPeso(top.total)}.` : ` Biggest: ${categoryLabel(top.category)}, ${spokenPeso(top.total)}.`;
  }
  return text;
}

export function budgetReply(expenses: Expense[], budgets: Budget[], category: string | undefined, period: 'week' | 'month' | undefined, tl: boolean, now = new Date()): string {
  const pick =
    budgets.find((b) => b.category === (category ?? 'all') && (!period || b.period === period)) ??
    (category ? undefined : budgets.find((b) => !period || b.period === period));
  if (!pick) {
    const what = category ? categoryLabel(category).toLowerCase() : '';
    return tl
      ? `Wala ka pang budget${what ? ` sa ${what}` : ''}. Sabihin: "Budget ko sa ${what || 'pagkain'} 5000".`
      : `No ${what ? what + ' ' : ''}budget yet. Say: "Set ${what || 'food'} budget to 5000".`;
  }
  const s = budgetStatus(expenses, pick, now);
  const name = pick.category === 'all' ? (tl ? 'budget mo' : 'your budget') : tl ? `budget mo sa ${categoryLabel(pick.category).toLowerCase()}` : `your ${categoryLabel(pick.category).toLowerCase()} budget`;
  const per = pick.period === 'week' ? (tl ? 'ngayong linggo' : 'this week') : tl ? 'ngayong buwan' : 'this month';
  if (s.left < 0)
    return tl
      ? `Lampas ka na ng ${spokenPeso(-s.left)} sa ${name} ${per}. Nagastos: ${spokenPeso(s.spent)} sa ${spokenPeso(pick.amount)}.`
      : `You're ${spokenPeso(-s.left)} over ${name} ${per}. Spent ${spokenPeso(s.spent)} of ${spokenPeso(pick.amount)}.`;
  return tl
    ? `May natitira kang ${spokenPeso(s.left)} sa ${name} ${per}, mga ${spokenPeso(s.perDay)} kada araw.`
    : `You have ${spokenPeso(s.left)} left in ${name} ${per}, about ${spokenPeso(s.perDay)} a day.`;
}

export { formatPeso };
