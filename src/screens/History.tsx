import { format } from 'date-fns';
import { Keyboard, Mic, RotateCcw, Trash2, ExternalLink } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { runCommand } from '../app/commands';

/** Every command heard and what it created, for fixing mistakes. */
export function History() {
  const logs = useData((s) => s.logs);
  const items = useData((s) => s.items);
  const { removeLog, clearLogs } = useData.getState();
  const set = useUI((s) => s.set);
  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold">History</h1>
          <p className="text-muted">What I heard, and what I did with it.</p>
        </div>
        {logs.length > 0 && (
          <button className="btn-ghost text-[14px]" onClick={() => set({ confirm: { text: 'Clear the whole voice log?', onYes: clearLogs } })}>
            Clear
          </button>
        )}
      </header>
      {!logs.length && <p className="card p-5 text-muted">Wala pa. Your voice and typed commands will show up here.</p>}
      <ul className="space-y-2">
        {logs.map((l) => {
          const item = l.itemId ? items.find((i) => i.id === l.itemId) : undefined;
          return (
            <li key={l.id} className="card p-4">
              <div className="flex items-start gap-3">
                {l.source === 'voice' ? <Mic size={18} className="mt-0.5 text-primary" aria-label="Spoken" /> : <Keyboard size={18} className="mt-0.5 text-muted" aria-label="Typed" />}
                <div className="min-w-0 flex-1">
                  <p className="text-[16px]">“{l.heard}”</p>
                  <p className="text-[14px] text-muted">→ {l.parsed}</p>
                  <p className="mt-1 text-[12px] text-muted tabular">{format(new Date(l.createdAt), 'MMM d, h:mm a')}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {item && (
                  <button className="btn-soft !min-h-[40px] text-[14px]" onClick={() => set({ sheetItem: { id: item.id } })}>
                    <ExternalLink size={15} /> Open item
                  </button>
                )}
                <button className="btn-soft !min-h-[40px] text-[14px]" onClick={() => runCommand(l.heard, 'typed')}>
                  <RotateCcw size={15} /> Try again
                </button>
                <button className="btn-ghost !min-h-[40px] text-[14px]" aria-label="Delete log entry" onClick={() => removeLog(l.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
