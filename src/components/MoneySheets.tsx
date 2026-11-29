import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Check, Quote, Trash2, Wallet, TrendingUp } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { saveMoneyPreview } from '../app/answers';
import { CATEGORIES, categoryLabel, formatPeso } from '../voice/parser/money';
import { dayLabel } from '../logic/format';
import { BottomSheet } from './BottomSheet';
import { MicButton } from './MicButton';
import type { MoneyKind } from '../types';

interface MoneyDraft {
  kind: MoneyKind;
  amount: string;
  category: string;
  note: string;
  date: string; // yyyy-MM-dd
}

function MoneyForm({ d, onChange }: { d: MoneyDraft; onChange: (d: MoneyDraft) => void }) {
  const set = (p: Partial<MoneyDraft>) => onChange({ ...d, ...p });
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Kind" className="grid grid-cols-2 gap-2">
        {(['expense', 'income'] as MoneyKind[]).map((k) => (
          <button
            key={k}
            role="radio"
            aria-checked={d.kind === k}
            onClick={() => set({ kind: k, category: k === 'income' ? 'income' : d.category === 'income' ? 'other' : d.category })}
            className={`btn text-[14px] ${d.kind === k ? 'bg-primary/15 ring-2 ring-primary' : 'bg-surface2'}`}
          >
            {k === 'expense' ? <Wallet size={16} aria-hidden /> : <TrendingUp size={16} aria-hidden />}
            {k === 'expense' ? 'Gastos' : 'Kita'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="m-amt">Amount (₱)</label>
          <input id="m-amt" className="field tabular" inputMode="decimal" value={d.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^\d.]/g, '') })} />
        </div>
        <div>
          <label className="label" htmlFor="m-date">Date</label>
          <input id="m-date" type="date" className="field tabular" value={d.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="m-cat">Category</label>
        <select id="m-cat" className="field" value={d.category} onChange={(e) => set({ category: e.target.value })}>
          {CATEGORIES.filter((c) => (d.kind === 'income' ? c.id === 'income' || c.id === 'other' : c.id !== 'income')).map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="m-note">Note</label>
        <input id="m-note" className="field" value={d.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
    </div>
  );
}

function toISO(dateStr: string, keepTime?: string): string {
  const t = keepTime ? new Date(keepTime) : new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, t.getHours(), t.getMinutes()).toISOString();
}

/** "₱250 · Pagkain · Lunch · Today" — shown before saving, like the schedule preview. */
export function MoneyPreview() {
  const p = useUI((s) => s.moneyPreview);
  const set = useUI((s) => s.set);
  const transcript = useUI((s) => s.transcript);
  const [editing, setEditing] = useState(false);
  const close = () => {
    set({ moneyPreview: null });
    setEditing(false);
  };
  const d: MoneyDraft | null = p
    ? { kind: p.kind, amount: String(p.amount), category: p.category, note: p.note, date: format(new Date(p.date), 'yyyy-MM-dd') }
    : null;
  return (
    <BottomSheet open={!!p} onClose={close} label="Confirm spending" title={p?.kind === 'income' ? 'Kita ba ito?' : 'Gastos ba ito?'}>
      {p && d && (
        <>
          {p.heard && (
            <p className="mb-3 flex gap-2 rounded-xl bg-surface2 px-3 py-2 text-[14px] text-muted">
              <Quote size={16} className="mt-0.5 shrink-0" aria-hidden /> {p.heard}
            </p>
          )}
          {editing ? (
            <MoneyForm
              d={d}
              onChange={(n) => set({ moneyPreview: { ...p, kind: n.kind, amount: +n.amount || 0, category: n.category, note: n.note, date: toISO(n.date, p.date) } })}
            />
          ) : (
            <div className={`rounded-card p-4 ${p.kind === 'income' ? 'bg-task/15' : 'bg-primary/10'}`}>
              <div className="flex items-center gap-2 text-[13px] font-medium">
                {p.kind === 'income' ? <TrendingUp size={16} className="text-task-ink" aria-hidden /> : <Wallet size={16} className="text-event-ink" aria-hidden />}
                {p.kind === 'income' ? 'Kita' : 'Gastos'} · {categoryLabel(p.category)}
              </div>
              <div className="mt-1 text-[32px] font-semibold tabular">{formatPeso(p.amount)}</div>
              <div className="text-[16px]">{p.note}</div>
              <div className="text-[14px] text-muted">{dayLabel(new Date(p.date))}</div>
            </div>
          )}
          <p className="mt-3 text-center text-[13px] text-muted" aria-live="polite">
            {transcript ? `“${transcript}”` : 'Say “Oo” to save, or “Hindi” to cancel.'}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <MicButton size="sm" />
            <button className="btn-soft flex-1" onClick={() => setEditing((e) => !e)}>
              {editing ? 'Done editing' : 'Edit'}
            </button>
            <button
              className="btn-primary flex-[1.4]"
              disabled={!p.amount}
              onClick={() => {
                setEditing(false);
                saveMoneyPreview();
              }}
            >
              <Check size={18} /> Save
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}

export function ExpenseSheet() {
  const id = useUI((s) => s.sheetExpense);
  const set = useUI((s) => s.set);
  const e = useData((s) => s.expenses.find((x) => x.id === id));
  const [d, setD] = useState<MoneyDraft | null>(null);
  useEffect(() => {
    if (e) setD({ kind: e.kind, amount: String(e.amount), category: e.category, note: e.note, date: format(new Date(e.date), 'yyyy-MM-dd') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e?.id]);
  const close = () => set({ sheetExpense: null });
  return (
    <BottomSheet open={!!e && !!d} onClose={close} label="Edit expense" title={e ? `${formatPeso(e.amount)} · ${e.note}` : ''}>
      {e && d && (
        <>
          {e.heard && (
            <p className="mb-3 flex gap-2 rounded-xl bg-surface2 px-3 py-2 text-[13px] text-muted">
              <Quote size={14} className="mt-0.5 shrink-0" aria-hidden /> {e.heard}
            </p>
          )}
          <MoneyForm d={d} onChange={setD} />
          <div className="mt-4 flex gap-2">
            <button
              className="btn-danger flex-1"
              onClick={() => {
                useData.getState().removeExpense(e.id);
                useUI.getState().showToast('Deleted.', true);
                close();
              }}
            >
              <Trash2 size={16} /> Delete
            </button>
            <button
              className="btn-primary flex-[2]"
              disabled={!(+d.amount > 0)}
              onClick={() => {
                useData.getState().updateExpense(e.id, { kind: d.kind, amount: +d.amount, category: d.category, note: d.note.trim() || categoryLabel(d.category), date: toISO(d.date, e.date) });
                useUI.getState().showToast('Saved changes.', true);
                close();
              }}
            >
              Save changes
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
