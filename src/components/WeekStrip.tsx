import { addDays, format, isSameDay, startOfWeek } from 'date-fns';
import type { Item } from '../types';
import { occurrencesOn } from '../logic/schedule';
import { TYPE_DOT } from './TypeIcon';

export function DayDots({ items, day }: { items: Item[]; day: Date }) {
  const occ = occurrencesOn(items, day).filter((o) => !o.done);
  const types = [...new Set(occ.map((o) => o.item.type))];
  return (
    <span className="flex h-2 items-center justify-center gap-0.5" aria-hidden>
      {types.map((t) => (
        <span key={t} className={`h-1.5 w-1.5 rounded-full ${TYPE_DOT[t]}`} />
      ))}
    </span>
  );
}

export function WeekStrip({ items, selected, onSelect, now = new Date() }: { items: Item[]; selected: Date; onSelect: (d: Date) => void; now?: Date }) {
  const start = startOfWeek(selected, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid grid-cols-7 gap-1" role="listbox" aria-label="Week">
      {days.map((d) => {
        const sel = isSameDay(d, selected);
        const today = isSameDay(d, now);
        const count = occurrencesOn(items, d).filter((o) => !o.done).length;
        return (
          <button
            key={d.toISOString()}
            role="option"
            aria-selected={sel}
            aria-label={`${format(d, 'EEEE, MMMM d')}${today ? ', today' : ''}, ${count} item${count === 1 ? '' : 's'}`}
            onClick={() => onSelect(d)}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl transition-colors ${
              sel ? 'bg-primary text-on-primary shadow-glow' : today ? 'bg-primary/10' : 'hover:bg-surface2'
            }`}
          >
            <span className={`text-[11px] font-medium uppercase ${sel ? '' : 'text-muted'}`}>{format(d, 'EEEEE')}</span>
            <span className="text-[17px] font-semibold tabular">{format(d, 'd')}</span>
            <DayDots items={items} day={d} />
          </button>
        );
      })}
    </div>
  );
}
