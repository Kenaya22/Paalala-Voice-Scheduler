import { useMemo, useState } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { addDays, endOfWeek, startOfDay } from 'date-fns';
import { ChevronDown, GripVertical } from 'lucide-react';
import type { Item } from '../types';
import { useData } from '../store/store';
import { nextOccurrence, occurrenceOn, type Occurrence } from '../logic/schedule';
import { ItemRow } from '../components/ItemRow';

type Group = 'Overdue' | 'Today' | 'This week' | 'Later' | 'Someday' | 'Done';
const ORDER: Group[] = ['Overdue', 'Today', 'This week', 'Later', 'Someday', 'Done'];

function occFor(item: Item, today: Date): Occurrence {
  if (item.repeat) {
    const todays = occurrenceOn(item, today);
    if (todays) return todays;
    const n = nextOccurrence(item, addDays(today, 1));
    if (n) return n;
  }
  const due = item.due ? new Date(item.due) : undefined;
  const date = due ? startOfDay(due) : today;
  return { item, key: `${item.id}@task`, date, due, allDay: item.allDay, done: item.done };
}

function groupOf(o: Occurrence, today: Date): Group {
  if (o.done) return 'Done';
  if (!o.due) return 'Someday';
  const d = startOfDay(o.due);
  if (d < today) return 'Overdue';
  if (d.getTime() === today.getTime()) return 'Today';
  if (d <= endOfWeek(today, { weekStartsOn: 1 })) return 'This week';
  return 'Later';
}

function DragRow({ o, showDay }: { o: Occurrence; showDay: boolean }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={o} dragListener={false} dragControls={controls} className="relative list-none">
      <div className="flex items-center gap-1">
        <button
          className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
          onPointerDown={(e) => controls.start(e)}
          aria-label={`Drag to reorder ${o.item.title}`}
        >
          <GripVertical size={18} />
        </button>
        <ul className="min-w-0 flex-1">
          <ItemRow occ={o} showDay={showDay} />
        </ul>
      </div>
    </Reorder.Item>
  );
}

export function Tasks() {
  const items = useData((s) => s.items);
  const reorder = useData((s) => s.reorder);
  const [showDone, setShowDone] = useState(false);
  const today = startOfDay(new Date());

  const groups = useMemo(() => {
    const m = new Map<Group, Occurrence[]>(ORDER.map((g) => [g, []]));
    items
      .filter((i) => i.type === 'task')
      .map((i) => occFor(i, today))
      .forEach((o) => m.get(groupOf(o, today))!.push(o));
    for (const [, list] of m)
      list.sort((a, b) => Number(b.item.priority === 'high') - Number(a.item.priority === 'high') || (a.item.order ?? 1e9) - (b.item.order ?? 1e9) || (a.due?.getTime() ?? 0) - (b.due?.getTime() ?? 0));
    return m;
  }, [items, today.getTime()]);

  const total = items.filter((i) => i.type === 'task').length;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[28px] font-semibold">Tasks</h1>
        <p className="text-muted">Say “Task: …” or “… bago Biyernes”. Drag the handle to reorder.</p>
      </header>
      {!total && <p className="card p-5 text-muted">Wala pang tasks. Try: “Task: submit report bago Biyernes”.</p>}
      {ORDER.map((g) => {
        const list = groups.get(g)!;
        if (!list.length) return null;
        if (g === 'Done')
          return (
            <section key={g}>
              <button className="btn-ghost -ml-3" aria-expanded={showDone} onClick={() => setShowDone((s) => !s)}>
                <ChevronDown size={18} className={`transition-transform ${showDone ? '' : '-rotate-90'}`} /> Done ({list.length})
              </button>
              {showDone && (
                <ul className="mt-2 space-y-2">
                  {list.map((o) => (
                    <ItemRow key={o.key} occ={o} showDay />
                  ))}
                </ul>
              )}
            </section>
          );
        return (
          <section key={g} aria-labelledby={`g-${g}`}>
            <h2 id={`g-${g}`} className={`mb-2 text-[17px] font-medium ${g === 'Overdue' ? 'text-now' : ''}`}>
              {g} <span className="text-muted">({list.length})</span>
            </h2>
            <Reorder.Group axis="y" values={list} onReorder={(next: Occurrence[]) => reorder(next.map((o) => o.item.id))} className="space-y-2">
              {list.map((o) => (
                <DragRow key={o.key} o={o} showDay={g !== 'Today'} />
              ))}
            </Reorder.Group>
          </section>
        );
      })}
    </div>
  );
}
