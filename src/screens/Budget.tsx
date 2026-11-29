import { useMemo, useState } from 'react';
import { format, startOfDay } from 'date-fns';
import { Plus, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { runCommand } from '../app/commands';
import { allStatuses, byCategory, rangeDates, totalIncome, totalSpent, type Range } from '../logic/budget';
import { CATEGORIES, categoryLabel, formatPeso } from '../voice/parser/money';
import { dayLabel } from '../logic/format';
import { AnswerCard } from '../components/Overlays';

export function Bar({ pct, label }: { pct: number; label: string }) {
  const over = pct > 1;
  const warn = pct >= 0.8;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(pct, 1) * 100)} aria-label={label}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${over ? 'bg-now' : warn ? 'bg-reminder' : 'bg-task'}`} style={{ width: `${Math.min(100, pct * 100)}%` }} />
    </div>
  );
}

const ASK = ['Magkano na nagastos ko this week?', 'Magkano natitira sa budget ko?', 'Gumastos ako ng 250 sa lunch', 'Budget ko sa pagkain 5000'];

export function Budget() {
  const expenses = useData((s) => s.expenses);
  const budgets = useData((s) => s.budgets);
  const { setBudget, removeBudget } = useData.getState();
  const set = useUI((s) => s.set);
  const [range, setRange] = useState<Range>('month');
  const [newCat, setNewCat] = useState('all');
  const [newAmt, setNewAmt] = useState('');
  const [newPeriod, setNewPeriod] = useState<'week' | 'month'>('month');
  const now = new Date();
  const { from, to } = rangeDates(range, now);
  const spent = totalSpent(expenses, from, to);
  const income = totalIncome(expenses, from, to);
  const cats = byCategory(expenses, from, to);
  const statuses = allStatuses(expenses, budgets, now);
  const list = useMemo(
    () =>
      expenses
        .filter((e) => new Date(e.date) >= from && new Date(e.date) <= to)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, from.getTime(), to.getTime()]
  );
  const groups = useMemo(() => {
    const m = new Map<string, typeof list>();
    for (const e of list) {
      const k = format(startOfDay(new Date(e.date)), 'yyyy-MM-dd');
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()];
  }, [list]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[28px] font-semibold">Budget</h1>
        <p className="text-muted">Say “Gumastos ako ng 250 sa lunch” or ask “Magkano natitira?”</p>
      </header>

      <div className="flex flex-wrap gap-2">
        {ASK.map((a) => (
          <button key={a} className="chip min-h-[36px] hover:bg-primary/15" onClick={() => runCommand(a, 'typed')}>
            {a}
          </button>
        ))}
      </div>

      <AnswerCard />

      <div role="tablist" aria-label="Period" className="inline-flex rounded-pill bg-surface2 p-1">
        {(['today', 'week', 'month'] as Range[]).map((r) => (
          <button key={r} role="tab" aria-selected={range === r} onClick={() => setRange(r)} className={`btn !min-h-[38px] capitalize ${range === r ? 'bg-surface shadow-card' : ''}`}>
            {r === 'today' ? 'Ngayon' : r === 'week' ? 'Linggo' : 'Buwan'}
          </button>
        ))}
      </div>

      <section className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
            <Wallet size={15} aria-hidden /> Nagastos
          </p>
          <p className="text-[26px] font-semibold tabular">{formatPeso(spent)}</p>
        </div>
        <div className="card p-4">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
            <TrendingUp size={15} aria-hidden /> Kita
          </p>
          <p className="text-[26px] font-semibold tabular">{formatPeso(income)}</p>
        </div>
      </section>

      <section aria-labelledby="budgets" className="card p-4">
        <h2 id="budgets" className="mb-3 text-[17px] font-medium">Mga budget</h2>
        {!statuses.length && <p className="mb-3 text-[14px] text-muted">Wala pa. Say “Budget ko sa pagkain 5000” or add one below.</p>}
        <ul className="space-y-4">
          {statuses.map((s) => (
            <li key={`${s.budget.category}-${s.budget.period}`}>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="font-medium">
                  {categoryLabel(s.budget.category)} <span className="text-[13px] text-muted">/ {s.budget.period === 'week' ? 'linggo' : 'buwan'}</span>
                </span>
                <span className="text-[14px] tabular">
                  {formatPeso(s.spent)} <span className="text-muted">of {formatPeso(s.budget.amount)}</span>
                </span>
              </div>
              <Bar pct={s.pct} label={`${categoryLabel(s.budget.category)} budget used`} />
              <div className="mt-1 flex items-center justify-between text-[13px]">
                <span className={s.left < 0 ? 'font-medium text-now' : 'text-muted'}>
                  {s.left < 0 ? `Lampas ${formatPeso(-s.left)}` : `${formatPeso(s.left)} left · ~${formatPeso(s.perDay)}/day`}
                </span>
                <button className="btn-ghost !min-h-[36px] !px-2 text-muted" aria-label={`Remove ${categoryLabel(s.budget.category)} budget`} onClick={() => removeBudget(s.budget.category, s.budget.period)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <form
          className="mt-4 grid grid-cols-[1fr_1fr] gap-2 sm:grid-cols-[1.3fr_1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (+newAmt > 0) {
              setBudget({ category: newCat, amount: +newAmt, period: newPeriod });
              setNewAmt('');
            }
          }}
        >
          <select aria-label="Budget category" className="field" value={newCat} onChange={(e) => setNewCat(e.target.value)}>
            <option value="all">Lahat (overall)</option>
            {CATEGORIES.filter((c) => c.id !== 'income').map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <input aria-label="Budget amount" className="field tabular" inputMode="decimal" placeholder="₱ amount" value={newAmt} onChange={(e) => setNewAmt(e.target.value.replace(/[^\d.]/g, ''))} />
          <select aria-label="Budget period" className="field" value={newPeriod} onChange={(e) => setNewPeriod(e.target.value as 'week' | 'month')}>
            <option value="month">Kada buwan</option>
            <option value="week">Kada linggo</option>
          </select>
          <button className="btn-primary" disabled={!(+newAmt > 0)}>
            <Plus size={16} /> Set
          </button>
        </form>
      </section>

      {cats.length > 0 && (
        <section aria-labelledby="by-cat" className="card p-4">
          <h2 id="by-cat" className="mb-3 text-[17px] font-medium">Saan napunta</h2>
          <ul className="space-y-3">
            {cats.map((c) => (
              <li key={c.category}>
                <div className="mb-1 flex justify-between text-[14px]">
                  <span>{categoryLabel(c.category)}</span>
                  <span className="tabular">
                    {formatPeso(c.total)} <span className="text-muted">· {Math.round((c.total / spent) * 100)}%</span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface2" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(c.total / cats[0].total) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="log">
        <h2 id="log" className="mb-2 text-[17px] font-medium">Listahan</h2>
        {!groups.length && <p className="card p-4 text-muted">Walang gastos dito. Say “Spent 500 on groceries”.</p>}
        <div className="space-y-4">
          {groups.map(([day, es]) => (
            <div key={day}>
              <h3 className="mb-1 text-[13px] font-medium text-muted">{dayLabel(new Date(`${day}T00:00:00`), now)}</h3>
              <ul className="space-y-2">
                {es.map((e) => (
                  <li key={e.id}>
                    <button className="card flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left" onClick={() => set({ sheetExpense: e.id })}>
                      {e.kind === 'income' ? <TrendingUp size={18} className="text-task-ink" aria-label="Income" /> : <Wallet size={18} className="text-event-ink" aria-label="Expense" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{e.note}</span>
                        <span className="text-[13px] text-muted">{categoryLabel(e.category)} · {format(new Date(e.date), 'h:mm a')}</span>
                      </span>
                      <span className={`font-semibold tabular ${e.kind === 'income' ? 'text-task-ink' : ''}`}>
                        {e.kind === 'income' ? '+' : '−'}
                        {formatPeso(e.amount)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
