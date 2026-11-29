import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Mic, Trash2, Undo2, Quote } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { useVoice } from '../app/hooks';
import { dayKey, isDoneOn } from '../logic/schedule';
import { toICS, downloadFile } from '../logic/ics';
import { BottomSheet } from './BottomSheet';
import { ItemForm, fromDraft, toDraft, type Draft } from './ItemForm';
import { TypeIcon } from './TypeIcon';

/** Tap a block → edit, move, delete, done, add to phone calendar, or edit by voice. */
export function ItemSheet() {
  const sheet = useUI((s) => s.sheetItem);
  const set = useUI((s) => s.set);
  const item = useData((s) => s.items.find((i) => i.id === sheet?.id));
  const { updateItem, removeItem, toggleDone } = useData.getState();
  const voice = useVoice();
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    if (item)
      setDraft(
        toDraft({
          ...item,
          start: item.start ? new Date(item.start) : undefined,
          end: item.end ? new Date(item.end) : undefined,
          due: item.due ? new Date(item.due) : undefined
        })
      );
    // reset only when another item opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const close = () => set({ sheetItem: null });
  const open = !!item && !!draft;
  const day = sheet?.day ? new Date(`${sheet.day}T00:00:00`) : new Date();
  const done = item ? isDoneOn(item, day) : false;

  const save = () => {
    if (!item || !draft) return;
    const w = fromDraft(draft);
    updateItem(item.id, {
      type: w.type,
      title: w.title,
      start: w.start?.toISOString(),
      end: w.end?.toISOString(),
      due: w.due?.toISOString(),
      allDay: w.allDay,
      repeat: w.repeat,
      reminders: w.reminders,
      notes: w.notes,
      priority: w.priority === 'high' ? 'high' : undefined,
      familyId: w.familyId,
      assignee: w.assignee
    });
    useUI.getState().showToast('Saved changes.', true);
    close();
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      label="Item details"
      title={
        item && (
          <span className="flex items-center gap-2">
            <TypeIcon type={item.type} size={18} />
            <span className={done ? 'line-through opacity-70' : ''}>{item.title}</span>
          </span>
        )
      }
    >
      {item && draft && (
        <>
          {item.heard && (
            <p className="mb-3 flex gap-2 rounded-xl bg-surface2 px-3 py-2 text-[13px] text-muted">
              <Quote size={14} className="mt-0.5 shrink-0" aria-hidden /> {item.heard}
            </p>
          )}
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              className={done ? 'btn-soft' : 'btn-primary'}
              onClick={() => {
                toggleDone(item.id, day);
                useUI.getState().showToast(done ? 'Marked not done.' : `Done: ${item.title}`, true);
                close();
              }}
            >
              {done ? <Undo2 size={16} /> : <Check size={16} />} {done ? 'Not done' : 'Done'}
            </button>
            <button
              className="btn-soft"
              onClick={() => {
                set({ editTarget: item.id, sheetItem: null });
                useUI.getState().showToast(`Say what to change: “Ilipat sa 4pm”, “Tapos na”, or “Cancel”.`);
                voice.start();
              }}
            >
              <Mic size={16} /> By voice
            </button>
            <button
              className="btn-soft"
              onClick={() => downloadFile(`${item.title.replace(/[^\w-]+/g, '_') || 'paalala'}.ics`, toICS([item]), 'text/calendar')}
            >
              <CalendarPlus size={16} /> Calendar
            </button>
            <button
              className="btn-danger"
              onClick={() =>
                set({
                  confirm: {
                    text: `Delete “${item.title}”?`,
                    onYes: () => {
                      removeItem(item.id);
                      useUI.getState().showToast(`Deleted ${item.title}.`, true);
                      close();
                    }
                  }
                })
              }
            >
              <Trash2 size={16} /> Delete
            </button>
          </div>
          <ItemForm draft={draft} onChange={setDraft} />
          {item.repeat && (
            <p className="mt-2 text-[13px] text-muted">
              Repeating · done on {dayKey(day)}: {done ? 'yes' : 'no'}. Changes apply to every repeat.
            </p>
          )}
          <button className="btn-primary mt-4 w-full" onClick={save}>
            Save changes
          </button>
        </>
      )}
    </BottomSheet>
  );
}
