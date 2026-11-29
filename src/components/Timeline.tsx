import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { Flag, Repeat as RepeatIcon } from 'lucide-react';
import { format, isSameDay } from 'date-fns';
import type { Occurrence } from '../logic/schedule';
import { fmtTime } from '../logic/format';
import { useUI } from '../store/ui';
import { useNow, useReducedMotion } from '../app/hooks';
import { TYPE_BG, TYPE_BORDER, TYPE_LABEL, TypeIcon } from './TypeIcon';

const HOUR = 64;

interface Placed {
  occ: Occurrence;
  top: number;
  height: number;
  lane: number;
  lanes: number;
}

function place(occs: Occurrence[], startHour: number): Placed[] {
  const timed = occs
    .filter((o) => !o.allDay && (o.start || o.due))
    .map((o) => {
      const s = (o.start ?? o.due)!;
      const mins = (s.getHours() - startHour) * 60 + s.getMinutes();
      const dur = o.end ? (o.end.getTime() - s.getTime()) / 60000 : o.item.type === 'event' ? 60 : 30;
      return { occ: o, top: (mins / 60) * HOUR, height: Math.max(44, (dur / 60) * HOUR - 4), lane: 0, lanes: 1 };
    })
    .sort((a, b) => a.top - b.top);
  // greedy lanes for overlaps
  const laneEnds: number[] = [];
  let group: Placed[] = [];
  let groupEnd = -1;
  const flush = () => {
    const n = Math.max(1, ...group.map((g) => g.lane + 1));
    group.forEach((g) => (g.lanes = n));
    group = [];
    laneEnds.length = 0;
  };
  for (const p of timed) {
    if (p.top >= groupEnd) flush();
    let lane = laneEnds.findIndex((e) => e <= p.top);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = p.top + p.height;
    p.lane = lane;
    group.push(p);
    groupEnd = Math.max(groupEnd, p.top + p.height);
  }
  flush();
  return timed;
}

/** Vertical day timeline: hours on the left, rounded blocks, a live "now" line. */
export function Timeline({ day, occs }: { day: Date; occs: Occurrence[] }) {
  const now = useNow(30_000);
  const set = useUI((s) => s.set);
  const lastSavedId = useUI((s) => s.lastSavedId);
  const reduce = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const today = isSameDay(day, now);

  const { startHour, endHour } = useMemo(() => {
    const hours = occs.filter((o) => !o.allDay && (o.start || o.due)).map((o) => (o.start ?? o.due)!.getHours());
    return { startHour: Math.min(6, ...hours), endHour: Math.max(22, ...hours.map((h) => h + 2)) };
  }, [occs]);
  const placed = useMemo(() => place(occs, startHour), [occs, startHour]);
  const nowTop = ((now.getHours() - startHour) * 60 + now.getMinutes()) / 60 * HOUR;

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = today ? nowTop - 120 : placed[0] ? placed[0].top - 40 : (8 - startHour) * HOUR;
    el.scrollTop = Math.max(0, target);
    // only on day change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day.toDateString()]);

  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);

  return (
    <div ref={scroller} className="relative max-h-[60vh] overflow-y-auto rounded-card bg-surface shadow-card md:max-h-[70vh]" aria-label={`Timeline for ${format(day, 'EEEE, MMMM d')}`}>
      <div className="relative" style={{ height: (endHour - startHour + 1) * HOUR }}>
        {hours.map((h, i) => (
          <div key={h} className="absolute left-0 right-0 flex" style={{ top: i * HOUR }}>
            <span className="w-14 -translate-y-2 pr-2 text-right text-[12px] font-medium text-muted tabular">
              {i === 0 ? '' : format(new Date(2000, 0, 1, h % 24), 'h a')}
            </span>
            <div className="flex-1 border-t border-line" />
          </div>
        ))}

        <ol className="absolute inset-y-0 left-14 right-2">
          {placed.map((p) => {
            const o = p.occ;
            const s = (o.start ?? o.due)!;
            const fresh = lastSavedId === o.item.id;
            const w = 100 / p.lanes;
            return (
              <motion.li
                key={o.key}
                className="absolute px-0.5"
                style={{ top: p.top + 2, height: p.height, left: `${p.lane * w}%`, width: `${w}%` }}
                initial={fresh && !reduce ? { y: -40, opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 14 }}
              >
                <button
                  className={`flex h-full w-full flex-col overflow-hidden rounded-xl border-l-4 px-2.5 py-1.5 text-left ${TYPE_BORDER[o.item.type]} ${TYPE_BG[o.item.type]} ${o.done ? 'opacity-55' : ''}`}
                  onClick={() => set({ sheetItem: { id: o.item.id, day: o.key.split('@')[1] } })}
                  aria-label={`${o.item.priority === 'high' ? 'Priority ' : ''}${TYPE_LABEL[o.item.type]}: ${o.item.title}, ${fmtTime(s)}${o.done ? ', done' : ''}`}
                >
                  <span className="flex items-center gap-1.5">
                    <TypeIcon type={o.item.type} size={14} />
                    {o.item.priority === 'high' && <Flag size={12} className="shrink-0 text-now" fill="currentColor" aria-label="Priority" />}
                    <span className={`truncate text-[14px] font-medium ${o.done ? 'line-through' : ''}`}>{o.item.title}</span>
                    {o.item.repeat && <RepeatIcon size={12} className="shrink-0 text-muted" aria-hidden />}
                  </span>
                  <span className="text-[12px] text-muted tabular">
                    {fmtTime(s)}
                    {o.end && ` – ${fmtTime(o.end)}`}
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ol>

        {today && nowTop >= 0 && (
          <div className="pointer-events-none absolute left-12 right-0 z-10 flex items-center" style={{ top: nowTop }} aria-label={`Now, ${fmtTime(now)}`}>
            <span className="h-3 w-3 -translate-x-1/2 rounded-full bg-now" />
            <span className="h-0.5 flex-1 bg-now" />
            <span className="mr-1 rounded-pill bg-now px-1.5 text-[11px] font-medium text-white tabular">{fmtTime(now)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
