import { describe, expect, it } from 'vitest';
import type { Expense } from '../types';
import { budgetReply, budgetStatus, byCategory, rangeDates, spentReply, totalSpent } from './budget';

const NOW = new Date(2026, 11, 10, 12); // Thu Dec 10 2026
const ex = (amount: number, category: string, d: Date, kind: Expense['kind'] = 'expense'): Expense => ({
  id: Math.random().toString(36), kind, amount, category, note: '', date: d.toISOString(), source: 'typed', createdAt: d.toISOString()
});
const list = [
  ex(250, 'food', new Date(2026, 11, 10, 12)),
  ex(500, 'groceries', new Date(2026, 11, 9, 18)),
  ex(1200, 'bills', new Date(2026, 11, 2, 9)),
  ex(300, 'food', new Date(2026, 10, 30, 9)), // last month
  ex(25000, 'income', new Date(2026, 11, 1), 'income')
];

describe('budget', () => {
  it('totals by range, ignoring income', () => {
    const m = rangeDates('month', NOW);
    expect(totalSpent(list, m.from, m.to)).toBe(1950);
    const w = rangeDates('week', NOW);
    expect(totalSpent(list, w.from, w.to)).toBe(750);
    const t = rangeDates('today', NOW);
    expect(totalSpent(list, t.from, t.to, 'food')).toBe(250);
  });
  it('groups by category, biggest first', () => {
    const m = rangeDates('month', NOW);
    expect(byCategory(list, m.from, m.to).map((c) => c.category)).toEqual(['bills', 'groceries', 'food']);
  });
  it('budget left and per day', () => {
    const s = budgetStatus(list, { category: 'food', amount: 3000, period: 'month' }, NOW);
    expect(s.spent).toBe(250);
    expect(s.left).toBe(2750);
    expect(s.daysLeft).toBe(22);
    expect(s.perDay).toBe(125);
  });
  it('spoken replies', () => {
    expect(spentReply(list, 'week', undefined, true, NOW)).toBe('Nakagastos ka ng 750 pesos ngayong linggo. Pinakamalaki: Groceries, 500 pesos.');
    expect(budgetReply(list, [{ category: 'all', amount: 1000, period: 'month' }], undefined, undefined, false, NOW)).toBe(
      "You're 950 pesos over your budget this month. Spent 1,950 pesos of 1,000 pesos."
    );
    expect(budgetReply(list, [], 'food', undefined, true, NOW)).toContain('Wala ka pang budget sa pagkain');
  });
});
