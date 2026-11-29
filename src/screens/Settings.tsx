import { useRef, useState, type ReactNode } from 'react';
import { Bell, Download, FileDown, Mic, Moon, ShieldCheck, Smartphone, Trash2, Upload } from 'lucide-react';
import { format } from 'date-fns';
import { useData, DATA_VERSION } from '../store/store';
import { useUI } from '../store/ui';
import { toICS, downloadFile } from '../logic/ics';
import { notify, notificationsSupported } from '../app/engine';
import { speak } from '../voice/speak';
import type { Settings as S } from '../types';

function Row({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="block font-medium">
          {label}
        </label>
        {hint && <p className="text-[13px] text-muted">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ id, checked, onChange }: { id: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-14 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-line'}`}
    >
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-7' : 'left-1'}`} />
    </button>
  );
}

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="card px-4 py-2">
      <h2 className="flex items-center gap-2 pt-2 text-[17px] font-medium">
        {icon}
        {title}
      </h2>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

export function Settings() {
  const settings = useData((s) => s.settings);
  const items = useData((s) => s.items);
  const logs = useData((s) => s.logs);
  const expenses = useData((s) => s.expenses);
  const budgets = useData((s) => s.budgets);
  const { updateSettings, importData, resetAll } = useData.getState();
  const ui = useUI();
  const file = useRef<HTMLInputElement>(null);
  const [perm, setPerm] = useState(notificationsSupported() ? Notification.permission : 'unsupported');
  const up = (p: Partial<S>) => updateSettings(p);
  const tl = settings.lang === 'fil-PH';

  return (
    <div className="space-y-4 pb-6">
      <header>
        <h1 className="text-[28px] font-semibold">Settings</h1>
      </header>

      <Section title="Voice" icon={<Mic size={18} className="text-primary" aria-hidden />}>
        <Row label="Your name" hint="Used in greetings and the morning briefing." htmlFor="s-name">
          <input id="s-name" className="field w-44" value={settings.name} onChange={(e) => up({ name: e.target.value })} placeholder="Andrea" />
        </Row>
        <Row label="Voice language" hint="Tagalog/Taglish understands English too." htmlFor="s-lang">
          <select id="s-lang" className="field w-44" value={settings.lang} onChange={(e) => up({ lang: e.target.value as S['lang'] })}>
            <option value="fil-PH">Tagalog / Taglish</option>
            <option value="en-PH">English (Philippines)</option>
          </select>
        </Row>
        <Row label="Voice replies" hint="Reads back what was saved so you can confirm hands-free." htmlFor="s-replies">
          <Toggle id="s-replies" checked={settings.voiceReplies} onChange={(v) => up({ voiceReplies: v })} />
        </Row>
        <Row label="Listen after asking" hint="When I ask a question out loud, the mic turns on for your answer." htmlFor="s-auto">
          <Toggle id="s-auto" checked={settings.autoListen} onChange={(v) => up({ autoListen: v })} />
        </Row>
        <Row label="Ask what time" hint="If no time was said: “Anong oras? O buong araw?”" htmlFor="s-fq-time">
          <Toggle id="s-fq-time" checked={settings.followUps.time} onChange={(v) => up({ followUps: { ...settings.followUps, time: v } })} />
        </Row>
        <Row label="Ask if it repeats" hint="“Isang beses lang ba, o araw-araw?”" htmlFor="s-fq-rep">
          <Toggle id="s-fq-rep" checked={settings.followUps.repeat} onChange={(v) => up({ followUps: { ...settings.followUps, repeat: v } })} />
        </Row>
        <Row label="Ask if it's a priority" hint="“Priority ba ito?”" htmlFor="s-fq-pri">
          <Toggle id="s-fq-pri" checked={settings.followUps.priority} onChange={(v) => up({ followUps: { ...settings.followUps, priority: v } })} />
        </Row>
        <Row label="Test voice reply" hint="Hear how replies sound on this device.">
          <button className="btn-soft" onClick={() => speak(tl ? 'Na-save. Bukas, alas tres ng hapon.' : 'Saved. Tomorrow at 3 PM.', settings.lang)}>
            Play
          </button>
        </Row>
      </Section>

      <Section title="Reminders" icon={<Bell size={18} className="text-primary" aria-hidden />}>
        <Row label="Notifications" hint={perm === 'granted' ? 'Allowed.' : perm === 'denied' ? 'Blocked — allow them in your browser settings.' : perm === 'unsupported' ? 'Not supported in this browser.' : 'Needed for reminders.'}>
          {perm === 'granted' ? (
            <button className="btn-soft" onClick={() => notify('Paalala test', 'Ganito ang itsura ng paalala.', 'test')}>
              Test
            </button>
          ) : (
            <button
              className="btn-primary"
              disabled={perm === 'unsupported' || perm === 'denied'}
              onClick={async () => setPerm(await Notification.requestPermission())}
            >
              Allow
            </button>
          )}
        </Row>
        <Row label="Default reminder for events" htmlFor="s-def">
          <select id="s-def" className="field w-44" value={settings.defaultReminder} onChange={(e) => up({ defaultReminder: +e.target.value })}>
            {[0, 5, 10, 15, 30, 60].map((m) => (
              <option key={m} value={m}>
                {m === 0 ? 'At the time' : `${m} min before`}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Quiet hours" hint="Hold non-urgent reminders until morning." htmlFor="s-quiet">
          <Toggle id="s-quiet" checked={settings.quietHours.enabled} onChange={(v) => up({ quietHours: { ...settings.quietHours, enabled: v } })} />
        </Row>
        {settings.quietHours.enabled && (
          <Row label="Quiet from – to">
            <div className="flex items-center gap-2">
              <input aria-label="Quiet hours start" type="time" className="field w-32 tabular" value={settings.quietHours.start} onChange={(e) => up({ quietHours: { ...settings.quietHours, start: e.target.value } })} />
              <span aria-hidden>–</span>
              <input aria-label="Quiet hours end" type="time" className="field w-32 tabular" value={settings.quietHours.end} onChange={(e) => up({ quietHours: { ...settings.quietHours, end: e.target.value } })} />
            </div>
          </Row>
        )}
        <Row label="Morning briefing" hint="A notification that reads your day." htmlFor="s-brief">
          <Toggle id="s-brief" checked={settings.briefingEnabled} onChange={(v) => up({ briefingEnabled: v })} />
        </Row>
        {settings.briefingEnabled && (
          <Row label="Briefing time" htmlFor="s-btime">
            <input id="s-btime" type="time" className="field w-32 tabular" value={settings.briefingTime} onChange={(e) => up({ briefingTime: e.target.value })} />
          </Row>
        )}
      </Section>

      <Section title="Look" icon={<Moon size={18} className="text-primary" aria-hidden />}>
        <Row label="Theme" htmlFor="s-theme">
          <select id="s-theme" className="field w-44" value={settings.theme} onChange={(e) => up({ theme: e.target.value as S['theme'] })}>
            <option value="system">Match device</option>
            <option value="light">Light</option>
            <option value="dark">Dark (Gabi)</option>
          </select>
        </Row>
      </Section>

      <Section title="Backup & export" icon={<Download size={18} className="text-primary" aria-hidden />}>
        <Row label="Export to phone calendar" hint=".ics file for Google Calendar, Apple Calendar or Outlook — a backup for critical items.">
          <button className="btn-soft" disabled={!items.length} onClick={() => downloadFile('paalala.ics', toICS(items), 'text/calendar')}>
            <FileDown size={16} /> .ics
          </button>
        </Row>
        <Row label="Download backup" hint="All items, expenses, budgets, history and settings as JSON.">
          <button
            className="btn-soft"
            onClick={() =>
              downloadFile(
                `paalala-backup-${format(new Date(), 'yyyy-MM-dd')}.json`,
                JSON.stringify({ app: 'paalala', version: DATA_VERSION, exportedAt: new Date().toISOString(), items, expenses, budgets, logs, settings }, null, 2),
                'application/json'
              )
            }
          >
            <Download size={16} /> Backup
          </button>
        </Row>
        <Row label="Restore backup" hint="Replaces your current items.">
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const data = JSON.parse(await f.text());
                if (!Array.isArray(data.items)) throw new Error('bad');
                importData(data);
                ui.showToast(`Restored ${data.items.length} items.`, true);
              } catch {
                ui.showToast('That file is not a Paalala backup.');
              }
              e.target.value = '';
            }}
          />
          <button className="btn-soft" onClick={() => file.current?.click()}>
            <Upload size={16} /> Restore
          </button>
        </Row>
      </Section>

      <Section title="Install & privacy" icon={<ShieldCheck size={18} className="text-primary" aria-hidden />}>
        <div className="space-y-3 py-3 text-[14px] leading-relaxed">
          <p className="flex gap-2">
            <Smartphone size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden />
            <span>
              <strong className="font-medium">Install to your home screen</strong> for the most reliable reminders: in Chrome on Android, tap ⋮ → <em>Add to Home screen</em>. On iPhone, tap Share → <em>Add to Home Screen</em>. Reminders ring while Paalala is open or running in the background; for must-not-miss items, also export them to your phone calendar.
            </span>
          </p>
          <p>
            <strong className="font-medium">Your data stays on this device.</strong> Items, history and settings are saved in this browser only — no account, no server.
          </p>
          <p>
            <strong className="font-medium">About voice:</strong> in Chrome, what you say is sent to Google’s speech service to be turned into text. Paalala itself never uploads your schedule. If you prefer, just type — everything works without the mic.
          </p>
        </div>
      </Section>

      <button
        className="btn-danger w-full"
        onClick={() =>
          ui.set({
            confirm: {
              text: 'Erase all items, history and settings on this device?',
              onYes: () => {
                resetAll();
                ui.set({ tab: 'today' });
              }
            }
          })
        }
      >
        <Trash2 size={16} /> Erase everything
      </button>
      <button className="btn-ghost mx-auto block text-[13px] text-muted" onClick={() => ui.set({ tab: 'developer' })}>Paalala v2.0 · data v{DATA_VERSION} · Developer page</button>
    </div>
  );
}
