import { useState } from 'react';
import { Pencil, Quote, Repeat as RepeatIcon, Bell, AlertTriangle, Check } from 'lucide-react';
import { useUI } from '../store/ui';
import { savePreview } from '../app/commands';
import { dayLabel, fmtTime } from '../logic/format';
import { describeRepeat } from '../voice/parser/repeat';
import { BottomSheet } from './BottomSheet';
import { ItemForm, fromDraft, toDraft } from './ItemForm';
import { TYPE_BG, TYPE_LABEL, TypeIcon } from './TypeIcon';
import { MicButton } from './MicButton';

/** Shows what was heard and exactly what will be saved, before saving. */
export function PreviewCard() {
  const preview = useUI((s) => s.preview);
  const set = useUI((s) => s.set);
  const transcript = useUI((s) => s.transcript);
  const [editing, setEditing] = useState(false);
  const close = () => {
    set({ preview: null });
    setEditing(false);
  };
  if (!preview) return <BottomSheet open={false} onClose={close} label="Preview">{null}</BottomSheet>;

  const when = preview.type === 'task' ? preview.due : preview.start;
  const flipAmPm = () => {
    if (!when) return;
    const d = new Date(when.getTime() + (when.getHours() < 12 ? 12 : -12) * 3600_000);
    const len = preview.start && preview.end ? preview.end.getTime() - preview.start.getTime() : 0;
    set({
      preview: {
        ...preview,
        timeGuessed: false,
        start: preview.type === 'task' ? undefined : d,
        end: preview.type !== 'task' && len ? new Date(d.getTime() + len) : undefined,
        due: preview.type === 'task' ? d : undefined
      }
    });
  };

  return (
    <BottomSheet open onClose={close} label="Preview before saving" title={editing ? 'Edit before saving' : 'Ito ba?'}>
      {preview.source === 'voice' && (
        <p className="mb-3 flex gap-2 rounded-xl bg-surface2 px-3 py-2 text-[14px] text-muted">
          <Quote size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            <span className="sr-only">Heard: </span>
            {preview.heard}
          </span>
        </p>
      )}

      {editing ? (
        <ItemForm
          compact
          draft={toDraft(preview)}
          onChange={(d) => {
            const w = fromDraft(d);
            set({ preview: { ...preview, ...w, timeGuessed: false } });
          }}
        />
      ) : (
        <div className={`rounded-card p-4 ${TYPE_BG[preview.type]}`}>
          <div className="mb-1 flex items-center gap-2 text-[13px] font-medium">
            <TypeIcon type={preview.type} />
            {TYPE_LABEL[preview.type]}
          </div>
          <div className="text-[20px] font-medium leading-tight">{preview.title}</div>
          <dl className="mt-2 space-y-1 text-[15px]">
            <div className="tabular">
              <dt className="sr-only">When</dt>
              <dd>
                {when ? (
                  <>
                    <strong className="font-medium">{dayLabel(when)}</strong>
                    {when && ' · '}
                    {preview.allDay ? 'All day' : fmtTime(when)}
                    {preview.end && !preview.allDay && ` – ${fmtTime(preview.end)}`}
                  </>
                ) : (
                  'Someday (no date)'
                )}
              </dd>
            </div>
            {preview.repeat && (
              <div className="flex items-center gap-1.5">
                <RepeatIcon size={15} aria-hidden />
                <dd>{describeRepeat(preview.repeat)}</dd>
              </div>
            )}
            {when && preview.reminders.length > 0 && (
              <div className="flex items-center gap-1.5 tabular">
                <Bell size={15} aria-hidden />
                <dd>
                  {preview.allDay
                    ? 'Reminder at 8:00 AM'
                    : preview.reminders[0] === 0
                      ? `Reminder on time`
                      : `Reminder ${fmtTime(new Date(when.getTime() - preview.reminders[0] * 60000))}`}
                </dd>
              </div>
            )}
          </dl>
          {preview.timeGuessed && when && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-surface px-3 py-2 text-[14px]">
              <AlertTriangle size={16} className="text-reminder-ink" aria-hidden />
              <span>Hula ko: {fmtTime(when)}.</span>
              <button className="btn-soft !min-h-[36px] !px-3 text-[13px]" onClick={flipAmPm}>
                Make it {when.getHours() < 12 ? 'PM' : 'AM'}
              </button>
            </div>
          )}
        </div>
      )}

      <p className="mt-3 text-center text-[13px] text-muted" aria-live="polite">
        {transcript ? `“${transcript}”` : 'Say “Oo” to save, or “Palitan ng 4pm” to change it.'}
      </p>

      <div className="mt-3 flex items-center gap-2">
        <MicButton size="sm" />
        <button className="btn-soft flex-1" onClick={() => setEditing((e) => !e)}>
          <Pencil size={16} /> {editing ? 'Done editing' : 'Edit'}
        </button>
        <button
          className="btn-primary flex-[1.4]"
          onClick={() => {
            setEditing(false);
            savePreview();
          }}
        >
          <Check size={18} /> Save
        </button>
      </div>
    </BottomSheet>
  );
}
