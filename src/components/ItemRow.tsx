import { motion } from 'framer-motion';
import { Flag, Repeat as RepeatIcon, Users } from 'lucide-react';
import type { Occurrence } from '../logic/schedule';
import { fmtTime, dayLabel } from '../logic/format';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { TYPE_BORDER, TYPE_LABEL, TypeIcon } from './TypeIcon';

export function CheckBox({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
    >
      <span className={`flex h-6 w-6 items-center justify-center rounded-md border-2 ${checked ? 'border-task bg-task' : 'border-muted'}`}>
        {checked && (
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
            <path className="check-draw" d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </button>
  );
}

export function ItemRow({ occ, showDay = false }: { occ: Occurrence; showDay?: boolean }) {
  const toggleDone = useData((s) => s.toggleDone);
  const set = useUI((s) => s.set);
  const showToast = useUI((s) => s.showToast);
  const t = occ.start ?? occ.due;
  const timeLabel = !t ? 'Someday' : occ.allDay ? (showDay ? dayLabel(t) : 'All day') : `${showDay ? dayLabel(t) + ' · ' : ''}${fmtTime(t)}`;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: occ.done ? 0.6 : 1, y: 0 }}
      exit={{ opacity: 0 }}
      className={`card flex items-center gap-1 border-l-4 pr-3 ${TYPE_BORDER[occ.item.type]}`}
    >
      <CheckBox
        checked={occ.done}
        label={`Mark ${occ.item.title} ${occ.done ? 'not done' : 'done'}`}
        onToggle={() => {
          toggleDone(occ.item.id, occ.date);
          if (!occ.done) showToast(`Done: ${occ.item.title}`, true);
        }}
      />
      <button
        className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2 text-left"
        onClick={() => set({ sheetItem: { id: occ.item.id, day: occ.key.split('@')[1] } })}
      >
        <div className="min-w-0 flex-1">
          <div className={`flex items-center gap-1.5 text-[16px] font-medium ${occ.done ? 'line-through' : ''}`}>
            {occ.item.priority === 'high' && <Flag size={14} className="shrink-0 text-now" fill="currentColor" aria-label="Priority" />}
            <span className="truncate">{occ.item.title}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[13px] text-muted tabular">
            <TypeIcon type={occ.item.type} size={13} />
            <span>{TYPE_LABEL[occ.item.type]}</span>
            <span aria-hidden>·</span>
            <span>{timeLabel}</span>
            {occ.item.repeat && <RepeatIcon size={13} aria-label="Repeats" />}
            {occ.item.familyId && <Users size={13} aria-label="Shared with family" />}
            {occ.item.assignee && <span className="truncate">· {occ.item.assignee}</span>}
          </div>
        </div>
      </button>
    </motion.li>
  );
}
