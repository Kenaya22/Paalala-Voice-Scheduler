import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlarmClock, Check, Undo2, Volume2, X } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { markDoneFromAlert, snooze } from '../app/engine';
import { runCommand, say } from '../app/commands';
import type { SnoozeChoice } from '../logic/reminders';

export function ToastHost() {
  const toast = useUI((s) => s.toast);
  const set = useUI((s) => s.set);
  const undo = useData((s) => s.undo);
  const canUndo = useData((s) => !!s.undoItems);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => set({ toast: null }), toast.undo ? 6000 : 4500);
    return () => window.clearTimeout(id);
  }, [toast, set]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-text px-4 py-2.5 text-[14px] text-bg shadow-sheet"
          >
            <span className="flex-1">{toast.text}</span>
            {toast.undo && canUndo && (
              <button
                className="btn !min-h-[36px] !px-3 font-semibold text-bg underline-offset-2 hover:underline"
                onClick={() => {
                  undo();
                  set({ toast: { id: Date.now(), text: 'Undone.' } });
                }}
              >
                <Undo2 size={15} /> Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** In-app reminder cards with Done / Snooze (also shown as system notifications). */
export function AlertStack() {
  const alerts = useUI((s) => s.alerts);
  const drop = useUI((s) => s.dropAlert);
  const choices: [SnoozeChoice, string][] = [
    ['5m', '5 min'],
    ['15m', '15 min'],
    ['1h', '1 hour'],
    ['tomorrow', 'Tomorrow']
  ];
  return (
    <div className="fixed inset-x-0 top-14 z-40 flex flex-col items-center gap-2 px-4" role="region" aria-label="Reminders">
      <AnimatePresence>
        {alerts.slice(-3).map((a) => (
          <motion.div
            key={a.key}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="w-full max-w-md rounded-card border-l-4 border-reminder bg-surface p-4 shadow-sheet"
          >
            <div className="flex items-start gap-3">
              <AlarmClock className="mt-0.5 text-reminder-ink" size={22} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium text-muted">Paalala</div>
                <div className="text-[18px] font-medium">{a.title}</div>
                <div className="text-[14px] text-muted tabular">{a.body}</div>
              </div>
              <button className="btn-ghost -mr-2 -mt-2 px-0" aria-label="Dismiss" onClick={() => drop(a.key)}>
                <X size={18} />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className="btn-primary"
                onClick={() => {
                  markDoneFromAlert(a.itemId);
                  drop(a.key);
                }}
              >
                <Check size={16} /> Done
              </button>
              {choices.map(([c, l]) => (
                <button
                  key={c}
                  className="btn-soft !px-3 text-[14px]"
                  onClick={() => {
                    snooze(a.itemId, c);
                    drop(a.key);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ConfirmDialog() {
  const confirm = useUI((s) => s.confirm);
  const set = useUI((s) => s.set);
  return (
    <AnimatePresence>
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-label={confirm.text}>
          <motion.div className="absolute inset-0 bg-text/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => set({ confirm: null })} />
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="card relative w-full max-w-sm p-5">
            <p className="text-[17px] font-medium">{confirm.text}</p>
            <p className="mt-1 text-[13px] text-muted">You can also say “Oo” or “Hindi”.</p>
            <div className="mt-4 flex gap-2">
              <button autoFocus className="btn-soft flex-1" onClick={() => set({ confirm: null })}>
                Hindi
              </button>
              <button
                className="btn-danger flex-1"
                onClick={() => {
                  const c = confirm;
                  set({ confirm: null });
                  c.onYes();
                }}
              >
                Oo, burahin
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function AnswerCard() {
  const answer = useUI((s) => s.answer);
  const set = useUI((s) => s.set);
  return (
    <AnimatePresence>
      {answer && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="card relative mb-4 border border-primary/30 p-4"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <Volume2 className="mt-0.5 text-primary" size={20} aria-hidden />
            <div className="flex-1">
              <h3 className="text-[13px] font-medium text-muted">{answer.title}</h3>
              <p className="text-[16px] leading-relaxed">{answer.text}</p>

            </div>
            <div className="flex">
              <button className="btn-ghost px-0" aria-label="Read again" onClick={() => say(answer.text)}>
                <Volume2 size={18} />
              </button>
              <button className="btn-ghost px-0" aria-label="Close answer" onClick={() => set({ answer: null })}>
                <X size={18} />
              </button>
            </div>
          </div>
          {answer.lines && (
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {answer.lines.map(([k, v]) => (
                    <li key={k} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                      <span className="text-[13px] text-muted">{k}</span>
                      <button className="text-left text-[14px] text-primary hover:underline" onClick={() => runCommand(v, 'typed')}>
                        “{v}”
                      </button>
                    </li>
                  ))}
                </ul>
              )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
