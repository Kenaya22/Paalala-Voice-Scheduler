import { format } from 'date-fns';
import { Flag, Users } from 'lucide-react';
import { useCloud } from '../cloud/sync';
import type { ItemType, Repeat } from '../types';
import { TYPE_LABEL, TypeIcon } from './TypeIcon';

export interface Draft {
  type: ItemType;
  title: string;
  date: string; // yyyy-MM-dd or '' (someday, tasks only)
  time: string; // HH:mm or '' (all day)
  endTime: string;
  repeat: Repeat | undefined;
  reminder: number | null; // minutes before, null = none
  notes: string;
  priority: boolean;
  familyId: string;
  assignee: string;
}

export interface Whenish {
  type: ItemType;
  title: string;
  start?: Date;
  end?: Date;
  due?: Date;
  allDay: boolean;
  repeat?: Repeat;
  reminders: number[];
  notes?: string;
  priority?: 'high' | 'normal';
  familyId?: string;
  assignee?: string;
}

export function toDraft(w: Whenish): Draft {
  const at = w.type === 'task' ? w.due : w.start;
  return {
    type: w.type,
    title: w.title,
    date: at ? format(at, 'yyyy-MM-dd') : '',
    time: at && !w.allDay ? format(at, 'HH:mm') : '',
    endTime: w.end && !w.allDay ? format(w.end, 'HH:mm') : '',
    repeat: w.repeat,
    reminder: w.reminders.length ? w.reminders[0] : null,
    notes: w.notes ?? '',
    priority: w.priority === 'high',
    familyId: w.familyId ?? '',
    assignee: w.assignee ?? ''
  };
}

export function fromDraft(d: Draft): Whenish {
  const day = d.date ? new Date(`${d.date}T00:00:00`) : undefined;
  const withTime = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return new Date(day!.getFullYear(), day!.getMonth(), day!.getDate(), h, m);
  };
  const at = day && d.time ? withTime(d.time) : day;
  let end: Date | undefined;
  if (day && d.time && d.endTime) {
    end = withTime(d.endTime);
    if (at && end <= at) end = undefined;
  }
  let repeat = d.repeat;
  if (repeat && day) {
    if (repeat.freq === 'weekly' && !repeat.days.length) repeat = { ...repeat, days: [day.getDay()] };
    if (repeat.freq === 'monthly' && !repeat.monthDays.length) repeat = { ...repeat, monthDays: [day.getDate()] };
  }
  return {
    type: d.type,
    title: d.title.trim() || 'Paalala',
    start: d.type === 'task' ? undefined : at ?? new Date(new Date().setHours(0, 0, 0, 0)),
    end: d.type === 'task' ? undefined : end,
    due: d.type === 'task' ? at : undefined,
    allDay: !d.time,
    repeat: day ? repeat : undefined,
    reminders: d.reminder === null ? [] : [d.reminder],
    notes: d.notes.trim() || undefined,
    priority: d.priority ? 'high' : 'normal',
    familyId: d.familyId || undefined,
    assignee: d.assignee.trim() || undefined
  };
}

const REMINDER_OPTIONS: [number | null, string][] = [
  [null, 'No reminder'],
  [0, 'At the time'],
  [5, '5 minutes before'],
  [10, '10 minutes before'],
  [15, '15 minutes before'],
  [30, '30 minutes before'],
  [60, '1 hour before'],
  [120, '2 hours before'],
  [1440, '1 day before']
];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ItemForm({ draft, onChange, compact = false }: { draft: Draft; onChange: (d: Draft) => void; compact?: boolean }) {
  const set = (p: Partial<Draft>) => onChange({ ...draft, ...p });
  const freq = draft.repeat?.freq ?? 'none';
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Type" className="grid grid-cols-3 gap-2">
        {(['event', 'reminder', 'task'] as ItemType[]).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={draft.type === t}
            onClick={() => set({ type: t })}
            className={`btn !px-2 text-[14px] ${draft.type === t ? 'bg-primary/15 ring-2 ring-primary' : 'bg-surface2'}`}
          >
            <TypeIcon type={t} />
            {TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={draft.priority}
        onClick={() => set({ priority: !draft.priority })}
        className={`btn w-full justify-start !px-3 text-[14px] ${draft.priority ? 'bg-now/10 text-now ring-2 ring-now/60' : 'bg-surface2'}`}
      >
        <Flag size={16} fill={draft.priority ? 'currentColor' : 'none'} aria-hidden />
        {draft.priority ? 'Priority — importante' : 'Not a priority (tap to mark)'}
      </button>
      <div>
        <label className="label" htmlFor="f-title">Title</label>
        <input id="f-title" className="field" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="f-date">{draft.type === 'task' ? 'Due' : 'Date'}</label>
          <input id="f-date" type="date" className="field tabular" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="f-time">Time (blank = all day)</label>
          <input id="f-time" type="time" className="field tabular" value={draft.time} onChange={(e) => set({ time: e.target.value })} disabled={!draft.date} />
        </div>
      </div>
      {draft.type === 'event' && draft.time && (
        <div>
          <label className="label" htmlFor="f-end">Ends</label>
          <input id="f-end" type="time" className="field tabular" value={draft.endTime} onChange={(e) => set({ endTime: e.target.value })} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="f-rep">Repeat</label>
          <select
            id="f-rep"
            className="field"
            value={freq}
            disabled={!draft.date}
            onChange={(e) => {
              const v = e.target.value;
              set({ repeat: v === 'none' ? undefined : { freq: v as Repeat['freq'], days: [], monthDays: [] } });
            }}
          >
            <option value="none">Does not repeat</option>
            <option value="daily">Araw-araw (daily)</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-rem">Reminder</label>
          <select
            id="f-rem"
            className="field"
            value={draft.reminder === null ? 'none' : String(draft.reminder)}
            onChange={(e) => set({ reminder: e.target.value === 'none' ? null : +e.target.value })}
          >
            {REMINDER_OPTIONS.map(([v, l]) => (
              <option key={String(v)} value={v === null ? 'none' : v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>
      {freq === 'weekly' && (
        <fieldset>
          <legend className="label">On these days</legend>
          <div className="flex flex-wrap gap-2">
            {DAY_SHORT.map((n, i) => {
              const on = draft.repeat!.days.includes(i);
              return (
                <button
                  type="button"
                  key={n}
                  aria-pressed={on}
                  onClick={() => {
                    const days = on ? draft.repeat!.days.filter((x) => x !== i) : [...draft.repeat!.days, i].sort();
                    set({ repeat: { ...draft.repeat!, days } });
                  }}
                  className={`btn !min-w-[44px] !px-2 text-[13px] ${on ? 'bg-primary text-on-primary' : 'bg-surface2'}`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      {freq === 'monthly' && (
        <div>
          <label className="label" htmlFor="f-md">Days of the month (e.g. 15, 30)</label>
          <input
            id="f-md"
            className="field tabular"
            inputMode="numeric"
            value={draft.repeat!.monthDays.join(', ')}
            onChange={(e) =>
              set({
                repeat: {
                  ...draft.repeat!,
                  monthDays: [...new Set(e.target.value.split(/[^\d]+/).map(Number).filter((n) => n >= 1 && n <= 31))]
                }
              })
            }
          />
        </div>
      )}
      {!compact && <ShareFields draft={draft} set={set} />}
      {!compact && (
        <div>
          <label className="label" htmlFor="f-notes">Notes</label>
          <textarea id="f-notes" className="field min-h-[72px] py-2" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
        </div>
      )}
    </div>
  );
}

function ShareFields({ draft, set }: { draft: Draft; set: (p: Partial<Draft>) => void }) {
  const families = useCloud((s) => s.families);
  const members = useCloud((s) => s.members);
  const list = draft.familyId ? members[draft.familyId] ?? [] : [];
  return (
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className="label" htmlFor="f-fam">
          <Users size={13} className="mr-1 inline" aria-hidden />
          Share with
        </label>
        <select id="f-fam" className="field" value={draft.familyId} onChange={(e) => set({ familyId: e.target.value })} disabled={!families.length}>
          <option value="">{families.length ? 'Just me' : 'Just me (no family yet)'}</option>
          {families.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="f-asg">Para kay</label>
        <input id="f-asg" className="field" list="f-asg-list" placeholder="—" value={draft.assignee} onChange={(e) => set({ assignee: e.target.value })} />
        <datalist id="f-asg-list">
          {list.map((m) => (
            <option key={m.userId} value={m.name.split(' ')[0]} />
          ))}
        </datalist>
      </div>
    </div>
  );
}
