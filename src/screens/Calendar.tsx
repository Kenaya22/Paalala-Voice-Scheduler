import { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { occurrencesOn } from '../logic/schedule';
import { dayLabel } from '../logic/format';
import { WeekStrip, DayDots } from '../components/WeekStrip';
import { ItemRow } from '../components/ItemRow';
import { Timeline } from '../components/Timeline';

export function Calendar() {
  const items = useData((s) => s.items);
  const calendarDay = useUI((s) => s.calendarDay);
  const setUI = useUI((s) => s.set);
  const [view, setView] = useState<'week' | 'month'>('week');
  const selected = calendarDay ? new Date(`${calendarDay}T00:00:00`) : startOfDay(new Date());
  const select = (d: Date) => setUI({ calendarDay: format(d, 'yyyy-MM-dd') });
  const occs = useMemo(() => occurrencesOn(items, selected), [items, selected.getTime()]);
  const now = new Date();

  const monthDays = useMemo(() => {
    const s = startOfWeek(startOfMonth(selected), { weekStartsOn: 1 });
    const e = endOfWeek(endOfMonth(selected), { weekStartsOn: 1 });
    const out: Date[] = [];
    for (let d = s; d <= e; d = addDays(d, 1)) out.push(d);
    return out;
  }, [selected.getFullYear(), selected.getMonth()]);

  const step = (dir: number) => select(view === 'week' ? addDays(selected, dir * 7) : addMonths(selected, dir));

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[28px] font-semibold">{format(selected, 'MMMM yyyy')}</h1>
        <div className="flex items-center gap-1">
          <button className="btn-ghost px-0" aria-label={`Previous ${view}`} onClick={() => step(-1)}>
            <ChevronLeft size={20} />
          </button>
          <button className="btn-soft" onClick={() => select(startOfDay(new Date()))}>
            Today
          </button>
          <button className="btn-ghost px-0" aria-label={`Next ${view}`} onClick={() => step(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
      </header>

      <div role="tablist" aria-label="Calendar view" className="inline-flex rounded-pill bg-surface2 p-1">
        {(['week', 'month'] as const).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`btn !min-h-[38px] capitalize ${view === v ? 'bg-surface shadow-card' : ''}`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="card p-2">
        {view === 'week' ? (
          <WeekStrip items={items} selected={selected} onSelect={select} />
        ) : (
          <div>
            <div className="grid grid-cols-7 pb-1 text-center text-[12px] font-medium text-muted" aria-hidden>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5" role="grid" aria-label={format(selected, 'MMMM yyyy')}>
              {monthDays.map((d) => {
                const sel = isSameDay(d, selected);
                const today = isSameDay(d, now);
                const inMonth = isSameMonth(d, selected);
                const count = occurrencesOn(items, d).filter((o) => !o.done).length;
                return (
                  <button
                    key={d.toISOString()}
                    role="gridcell"
                    aria-selected={sel}
                    aria-label={`${format(d, 'EEEE, MMMM d')}, ${count} item${count === 1 ? '' : 's'}`}
                    onClick={() => select(d)}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl tabular ${
                      sel ? 'bg-primary text-on-primary' : today ? 'bg-primary/10 font-semibold' : 'hover:bg-surface2'
                    } ${inMonth ? '' : 'opacity-40'}`}
                  >
                    <span className="text-[15px]">{format(d, 'd')}</span>
                    <DayDots items={items} day={d} />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <section aria-labelledby="day-list">
        <h2 id="day-list" className="mb-2 text-[17px] font-medium">
          {dayLabel(selected, now)} <span className="text-muted">· {format(selected, 'MMM d')}</span>
        </h2>
        {occs.length ? (
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {occs.map((o) => (
                <ItemRow key={o.key} occ={o} />
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <p className="card p-4 text-muted">Walang naka-schedule. Say “Paalala {dayLabel(selected, now) === 'Tomorrow' ? 'bukas' : format(selected, 'MMM d')} 3pm …”</p>
        )}
      </section>

      {occs.some((o) => !o.allDay) && (
        <section aria-label="Day timeline">
          <Timeline day={selected} occs={occs} />
        </section>
      )}
    </div>
  );
}
