import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import { parse } from './intent';

const NOW = new Date(2026, 11, 1, 10, 0); // Tue Dec 1 2026, 10:00

type E = {
  intent?: string;
  kind?: 'expense' | 'income';
  amount?: number;
  category?: string;
  note?: string;
  day?: string;
  period?: 'week' | 'month';
  range?: string;
};

const money: [string, E][] = [
  // ── spending ─────────────────────────────────────────────────────
  ['Gumastos ako ng 250 sa lunch', { intent: 'expense', amount: 250, category: 'food', note: 'Lunch' }],
  ['Gumastos ako ng ₱1,500 sa groceries', { intent: 'expense', amount: 1500, category: 'groceries' }],
  ['spent 500 on groceries', { intent: 'expense', amount: 500, category: 'groceries' }],
  ['Spent 120 pesos on coffee', { intent: 'expense', amount: 120, category: 'food', note: 'Coffee' }],
  ['Nagbayad ako ng 2,300 sa Meralco', { intent: 'expense', amount: 2300, category: 'bills', note: 'Meralco' }],
  ['Binayaran ko ang internet 1699', { intent: 'expense', amount: 1699, category: 'bills' }],
  ['Paid 1.5k for wifi', { intent: 'expense', amount: 1500, category: 'bills' }],
  ['Bumili ako ng gamot 350', { intent: 'expense', amount: 350, category: 'health', note: 'Gamot' }],
  ['bought shoes 2k', { intent: 'expense', amount: 2000, category: 'shopping' }],
  ['Nag-grab ako 180', { intent: 'expense', amount: 180, category: 'transport' }],
  ['pamasahe 45 pesos', { intent: 'expense', amount: 45, category: 'transport' }],
  ['₱89 jeep at tricycle', { intent: 'expense', amount: 89, category: 'transport' }],
  ['Gumastos ako ng isang libo sa sine', { intent: 'expense', amount: 1000, category: 'fun' }],
  ['Gumastos ako ng limang daan sa merienda', { intent: 'expense', amount: 500, category: 'food' }],
  ["Gumastos ako ng dalawang libo't limang daan sa damit", { intent: 'expense', amount: 2500, category: 'shopping' }],
  ['spent two thousand on tuition', { intent: 'expense', amount: 2000, category: 'school' }],
  ['Gumastos ako kahapon ng 300 sa palengke', { intent: 'expense', amount: 300, category: 'groceries', day: '2026-11-30' }],
  ['spent 75.50 on snacks', { intent: 'expense', amount: 75.5, category: 'food' }],
  ['nagpaload ako 100', { intent: 'expense', amount: 100, category: 'bills' }],
  ['Nagpadala ako kay nanay 3000 pesos', { intent: 'expense', amount: 3000, category: 'family' }],
  ['Gumastos ng 999 sa Shopee', { intent: 'expense', amount: 999, category: 'shopping' }],
  ['spent 450 on dinner with barkada', { intent: 'expense', amount: 450, category: 'food', note: 'Dinner with barkada' }],
  ['Gastos 60 kape', { intent: 'expense', amount: 60, category: 'food' }],
  ['bumili ako ng libro 650', { intent: 'expense', amount: 650, category: 'school' }],
  ['Gumastos ako ng 200', { intent: 'expense', amount: 200, category: 'other' }],
  ['spent 5000 on rent today', { intent: 'expense', amount: 5000, category: 'bills', day: '2026-12-01' }],
  ['Nag-gas ako 1,200', { intent: 'expense', amount: 1200, category: 'transport' }],
  ['Kumain kami sa Jollibee 540', { intent: 'expense', amount: 540, category: 'food' }],
  ['Ipon 1000 pesos', { intent: 'expense', amount: 1000, category: 'savings' }],
  ['Paid ₱250 parking', { intent: 'expense', amount: 250, category: 'transport' }],

  // ── income ───────────────────────────────────────────────────────
  ['Natanggap ko ang sweldo 25,000', { intent: 'expense', kind: 'income', amount: 25000, category: 'income' }],
  ['received 5000 bonus', { intent: 'expense', kind: 'income', amount: 5000 }],
  ['Kumita ako ng 1500 sa sideline', { intent: 'expense', kind: 'income', amount: 1500 }],

  // ── budgets ──────────────────────────────────────────────────────
  ['Budget ko sa pagkain 5000', { intent: 'set_budget', amount: 5000, category: 'food', period: 'month' }],
  ['Budget ko sa pagkain 5000 this month', { intent: 'set_budget', amount: 5000, category: 'food', period: 'month' }],
  ['set food budget to 3k this week', { intent: 'set_budget', amount: 3000, category: 'food', period: 'week' }],
  ['monthly budget 20000', { intent: 'set_budget', amount: 20000, category: 'all', period: 'month' }],
  ['Budget sa transpo 1500 kada linggo', { intent: 'set_budget', amount: 1500, category: 'transport', period: 'week' }],
  ['budget ko 30,000 ngayong buwan', { intent: 'set_budget', amount: 30000, category: 'all', period: 'month' }],
  ['Set my bills budget to ₱8,000', { intent: 'set_budget', amount: 8000, category: 'bills' }],

  // ── questions ────────────────────────────────────────────────────
  ['Magkano na nagastos ko this week?', { intent: 'ask_spent', range: 'week' }],
  ['Magkano nagastos ko ngayon?', { intent: 'ask_spent', range: 'today' }],
  ['Magkano ang nagastos ko kahapon?', { intent: 'ask_spent', range: 'yesterday' }],
  ['How much did I spend this month?', { intent: 'ask_spent', range: 'month' }],
  ['How much did I spend on food this week?', { intent: 'ask_spent', range: 'week', category: 'food' }],
  ['Magkano gastos ko sa transpo?', { intent: 'ask_spent', range: 'month', category: 'transport' }],
  ['Magkano natitira sa budget ko?', { intent: 'ask_budget' }],
  ['Magkano natitira sa pagkain?', { intent: 'ask_budget', category: 'food' }],
  ['How much budget do I have left?', { intent: 'ask_budget' }],
  ['Ano budget ko this week?', { intent: 'ask_budget', period: 'week' }],
  ['How much is left in my food budget?', { intent: 'ask_budget', category: 'food' }],

  // ── undo ─────────────────────────────────────────────────────────
  ['Burahin yung huling gastos', { intent: 'undo_expense' }],
  ['delete last expense', { intent: 'undo_expense' }]
];

const notMoney = [
  'Paalala bukas 3pm meeting with client',
  'pay electric bill until December 20',
  'bayaran ang meralco bago ika-10',
  'Tuwing 15 at 30, bayad renta',
  'buy groceries',
  'remind me tomorrow 7am to buy pandesal',
  'every 15th and 30th pay credit card',
  'Bayad 1500 kuryente bukas',
  'meeting bukas 3pm for 2 hours',
  'tapusin ang thesis bago Dec 15'
];

describe('money commands', () => {
  for (const [s, e] of money) {
    it(s, () => {
      const p = parse(s, { now: NOW });
      expect(p.intent).toBe('money');
      const m = p.money!;
      if (e.intent) expect(m.intent).toBe(e.intent);
      const anyM = m as unknown as Record<string, unknown>;
      for (const k of ['kind', 'amount', 'category', 'note', 'period', 'range'] as const) if (e[k] !== undefined) expect(anyM[k]).toBe(e[k]);
      if (e.day) expect(format(anyM.date as Date, 'yyyy-MM-dd')).toBe(e.day);
    });
  }
  for (const s of notMoney) it(`not money: ${s}`, () => expect(parse(s, { now: NOW }).intent).not.toBe('money'));
});

const questions: [string, Record<string, unknown>][] = [
  ['Gaano katagal pa bago meeting?', { intent: 'ask_when', query: 'meeting' }],
  ['How long until my dentist appointment?', { intent: 'ask_when', query: 'dentist appointment' }],
  ['Ilang araw pa bago Pasko?', { intent: 'ask_when', label: 'Pasko', day: '2026-12-25' }],
  ['How many days until Christmas?', { intent: 'ask_when', label: 'Pasko', day: '2026-12-25' }],
  ['Ilang araw pa bago bagong taon?', { intent: 'ask_when', label: 'Bagong Taon', day: '2027-01-01' }],
  ['How many days until Dec 20?', { intent: 'ask_when', query: '', day: '2026-12-20' }],
  ['Ilang araw pa bago Biyernes?', { intent: 'ask_when', day: '2026-12-04' }],
  ['Kailan yung dentist?', { intent: 'ask_when', query: 'dentist' }],
  ['When is my flight?', { intent: 'ask_when', query: 'flight' }],
  ['Ilang oras pa bago yung interview?', { intent: 'ask_when', query: 'interview' }],
  ['countdown to wedding', { intent: 'ask_when', query: 'wedding' }],
  ['Gaano katagal ang meeting?', { intent: 'ask_duration', query: 'meeting' }],
  ['How long is my workshop?', { intent: 'ask_duration', query: 'workshop' }],
  ['Ano susunod ko?', { intent: 'ask_next' }],
  ["What's next?", { intent: 'ask_next' }],
  ['Ano next na meeting ko?', { intent: 'ask_next' }],
  ['next meeting', { intent: 'ask_next', type: 'event' }],
  ['Anong oras na?', { intent: 'ask_time' }],
  ['What time is it?', { intent: 'ask_time' }],
  ['Anong araw ngayon?', { intent: 'ask_date' }],
  ["What's the date today?", { intent: 'ask_date' }],
  ['Help', { intent: 'help' }],
  ['Ano pwede kong sabihin?', { intent: 'help' }],
  ['What can I say?', { intent: 'help' }]
];

describe('questions', () => {
  for (const [s, e] of questions) {
    it(s, () => {
      const p = parse(s, { now: NOW });
      expect(p.intent).toBe('question');
      const q = p.question as unknown as Record<string, unknown>;
      for (const [k, v] of Object.entries(e)) {
        if (k === 'day') expect(format(q.date as Date, 'yyyy-MM-dd')).toBe(v);
        else expect(q[k]).toBe(v);
      }
    });
  }
  it('free time still works', () => expect(parse('Kailan ako free this week?', { now: NOW }).intent).toBe('free_time'));
  it('read my day still works', () => expect(parse('Ano schedule ko bukas?', { now: NOW }).intent).toBe('ask_day'));
});
