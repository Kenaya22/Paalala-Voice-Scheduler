import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { addDays, addMinutes, format, startOfDay } from 'date-fns';
import { Beaker, Bell, CheckCircle2, Code2, Database, ExternalLink, FolderGit2, Heart, MessageSquareText, Play, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { APP, ART, BUILD_TIME, DEVELOPER } from '../config';
import { useData, DATA_VERSION, STORAGE_KEY, uid } from '../store/store';
import { useUI } from '../store/ui';
import { parse } from '../voice/parser/intent';
import { HELP_LINES } from '../voice/parser/questions';
import { speechSupported } from '../voice/recognizer';
import { ttsSupported } from '../voice/speak';
import { notify, notificationsSupported } from '../app/engine';
import { runCommand } from '../app/commands';
import type { Expense, Item } from '../types';

function Card({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="mb-3 flex items-center gap-2 text-[17px] font-medium">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Check({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <li className="flex items-start gap-2 py-1.5">
      {ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-task-ink" aria-label="OK" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-now" aria-label="Not available" />}
      <span>
        {label}
        {detail && <span className="block text-[13px] text-muted">{detail}</span>}
      </span>
    </li>
  );
}

/** Turn Date objects into readable strings for the parser playground. */
function pretty(v: unknown): string {
  return JSON.stringify(
    v,
    (_k, val) => {
      if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(val)) return format(new Date(val), "EEE MMM d yyyy, h:mm a");
      return val;
    },
    2
  );
}

function sampleData(): { items: Item[]; expenses: Expense[] } {
  const now = new Date();
  const d0 = startOfDay(now);
  const at = (days: number, h: number, m = 0) => new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + days, h, m).toISOString();
  const base = { done: false, source: 'typed' as const, createdAt: now.toISOString() };
  const items: Item[] = [
    { ...base, id: uid(), type: 'event', title: 'Finance team meeting', start: at(0, 10), end: at(0, 11), allDay: false, reminders: [15] },
    { ...base, id: uid(), type: 'event', title: 'Client call', start: at(0, 15), end: at(0, 15, 30), allDay: false, reminders: [10] },
    { ...base, id: uid(), type: 'reminder', title: 'Inom gamot', start: at(0, 20), allDay: false, reminders: [0], repeat: { freq: 'daily', days: [], monthDays: [] } },
    { ...base, id: uid(), type: 'task', title: 'Submit report', due: addDays(d0, 2).toISOString(), allDay: true, reminders: [] },
    { ...base, id: uid(), type: 'reminder', title: 'Bayad renta', start: d0.toISOString(), allDay: true, reminders: [], repeat: { freq: 'monthly', days: [], monthDays: [15, 30] } },
    { ...base, id: uid(), type: 'event', title: 'Mass', start: at(0, 9), end: at(0, 10), allDay: false, reminders: [30], repeat: { freq: 'weekly', days: [0], monthDays: [] } }
  ];
  const ex = (amount: number, category: string, note: string, daysAgo: number, kind: Expense['kind'] = 'expense'): Expense => ({
    id: uid(), kind, amount, category, note, date: addMinutes(addDays(now, -daysAgo), -30).toISOString(), source: 'typed', createdAt: now.toISOString()
  });
  const expenses = [ex(250, 'food', 'Lunch', 0), ex(180, 'transport', 'Grab', 0), ex(1500, 'groceries', 'Palengke', 2), ex(2300, 'bills', 'Meralco', 4), ex(25000, 'income', 'Sweldo', 5, 'income')];
  return { items, expenses };
}

export function Developer() {
  const data = useData();
  const ui = useUI();
  const [text, setText] = useState('Paalala bukas alas tres ng hapon, meeting with client, remind me 30 minutes before');
  const result = useMemo(() => {
    try {
      const p = parse(text, { defaultReminder: data.settings.defaultReminder });
      const { heard: _h, ...rest } = p;
      void _h;
      return pretty(rest);
    } catch (e) {
      return String(e);
    }
  }, [text, data.settings.defaultReminder]);

  const [voices, setVoices] = useState(0);
  const [sw, setSw] = useState<boolean | null>(null);
  const [bytes, setBytes] = useState(0);
  useEffect(() => {
    const v = () => setVoices(window.speechSynthesis?.getVoices().length ?? 0);
    v();
    window.speechSynthesis?.addEventListener?.('voiceschanged', v);
    navigator.serviceWorker?.getRegistration().then((r) => setSw(!!r)).catch(() => setSw(false));
    setBytes((localStorage.getItem(STORAGE_KEY) ?? '').length * 2);
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', v);
  }, [data.items.length, data.expenses.length]);

  const standalone = window.matchMedia?.('(display-mode: standalone)').matches;

  return (
    <div className="space-y-4 pb-6">
      <header
        className={`relative overflow-hidden rounded-sheet shadow-lift ${ART.creator ? 'text-text' : 'p-5 text-white'}`}
        style={ART.creator ? { aspectRatio: '768 / 1376', maxHeight: '78vh', background: `url(${ART.creator}) center top / cover` } : { background: 'linear-gradient(135deg, #4C1D95, #1E1B4B)' }}
      >
        <div className={ART.creator ? 'absolute inset-x-0 bottom-0 p-5' : ''} style={ART.creator ? { background: 'linear-gradient(to top, rgb(var(--bg) / 0.92) 55%, rgb(var(--bg) / 0))' } : undefined}>
          <p className="eyebrow flex items-center gap-2 !text-primary">
            <Code2 size={14} aria-hidden /> Creator
          </p>
          <h1 className="mt-1 text-[32px] font-semibold tracking-tight">
            <span className={ART.creator ? 'text-gradient' : ''}>{DEVELOPER.name}</span>
          </h1>
          <p className={ART.creator ? 'text-muted' : 'text-violet-200'}>{DEVELOPER.role}</p>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-[13px]">
          <div>
            <dt className={ART.creator ? 'text-muted' : 'text-violet-300'}>Version</dt>
            <dd className="font-medium tabular">v{APP.version}</dd>
          </div>
          <div>
            <dt className={ART.creator ? 'text-muted' : 'text-violet-300'}>Data</dt>
            <dd className="font-medium tabular">v{DATA_VERSION}</dd>
          </div>
          <div>
            <dt className={ART.creator ? 'text-muted' : 'text-violet-300'}>Built</dt>
            <dd className="font-medium tabular">{BUILD_TIME === 'dev' ? 'dev' : format(new Date(BUILD_TIME), 'MMM d, HH:mm')}</dd>
          </div>
        </dl>
        </div>
      </header>

      <Card title="About the creators" icon={<Heart size={18} className="text-now" aria-hidden />}>
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-[18px] font-semibold text-on-primary" aria-hidden>
            {DEVELOPER.initials}
          </div>
          <div className="min-w-0">
            <p className="text-[17px] font-medium">{DEVELOPER.name}</p>
            <p className="text-[14px] text-muted">
              {DEVELOPER.role} · {DEVELOPER.location}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn-soft text-[14px]" href={APP.repo} target="_blank" rel="noreferrer">
            <FolderGit2 size={16} /> Source code
          </a>
          <a className="btn-soft text-[14px]" href={APP.site} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Live site
          </a>
        </div>
        <p className="mt-3 text-[13px] text-muted">Built with Vite, React, TypeScript, Tailwind, Framer Motion, Zustand, date-fns and the Web Speech API. Artwork by K&amp;A Studios; everything else is drawn with CSS and SVG.</p>
      </Card>

      <Card title="Parser playground" icon={<Beaker size={18} className="text-primary" aria-hidden />}>
        <label className="label" htmlFor="dev-parse">Type any command to see how it is understood (nothing is saved)</label>
        <textarea id="dev-parse" className="field min-h-[64px] py-2" value={text} onChange={(e) => setText(e.target.value)} />
        <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-surface2 p-3 text-[12px] leading-relaxed">{result}</pre>
        <button className="btn-primary mt-2" onClick={() => runCommand(text, 'typed')}>
          <Play size={16} /> Run it for real
        </button>
      </Card>

      <Card title="Device check" icon={<Sparkles size={18} className="text-primary" aria-hidden />}>
        <ul className="text-[15px]">
          <Check ok={speechSupported()} label="Voice input (SpeechRecognition)" detail={speechSupported() ? `Language: ${data.settings.lang}` : 'Use Chrome on Android or desktop for voice.'} />
          <Check ok={ttsSupported() && voices > 0} label="Voice replies (speechSynthesis)" detail={`${voices} voices on this device`} />
          <Check ok={notificationsSupported() && Notification.permission === 'granted'} label="Notifications" detail={notificationsSupported() ? `Permission: ${Notification.permission}` : 'Not supported'} />
          <Check ok={!!sw} label="Service worker (offline + notification buttons)" detail={sw === null ? 'Checking…' : sw ? 'Registered' : 'Not registered (normal in dev or the single-file app)'} />
          <Check ok={!!standalone} label="Installed to home screen" detail={standalone ? 'Running as an app' : 'Running in a browser tab'} />
          <Check ok={window.isSecureContext} label="Secure context (needed for the mic)" />
          <Check ok={navigator.onLine} label="Online" detail="Voice in Chrome needs internet; everything else works offline." />
        </ul>
      </Card>

      <Card title="Data" icon={<Database size={18} className="text-primary" aria-hidden />}>
        <dl className="grid grid-cols-2 gap-2 text-[14px] sm:grid-cols-5">
          {[
            ['Items', data.items.length],
            ['Expenses', data.expenses.length],
            ['Budgets', data.budgets.length],
            ['Voice log', data.logs.length],
            ['Storage', `${(bytes / 1024).toFixed(1)} KB`]
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface2 p-3">
              <dt className="text-[12px] text-muted">{k}</dt>
              <dd className="text-[18px] font-semibold tabular">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            className="btn-soft text-[14px]"
            onClick={() => {
              const s = sampleData();
              data.importData({ items: [...data.items, ...s.items], expenses: [...data.expenses, ...s.expenses] });
              ui.showToast('Sample data added.', true);
            }}
          >
            <Sparkles size={16} /> Add sample data
          </button>
          <button
            className="btn-soft text-[14px]"
            onClick={() => {
              const t = addMinutes(new Date(), 1);
              data.addItem({ id: uid(), type: 'reminder', title: 'Test reminder', start: new Date(t.setSeconds(0, 0)).toISOString(), allDay: false, reminders: [0], done: false, source: 'typed', createdAt: new Date().toISOString() });
              ui.showToast('A test reminder will ring in about 1 minute.', true);
            }}
          >
            <Bell size={16} /> Reminder in 1 min
          </button>
          <button className="btn-soft text-[14px]" onClick={() => notify('Paalala test', 'Ganito ang itsura ng notification.', 'dev-test')}>
            <Bell size={16} /> Test notification
          </button>
          <button className="btn-soft text-[14px]" onClick={() => data.setOnboarded(false)}>
            <RotateCcw size={16} /> Show onboarding
          </button>
          <button className="btn-soft text-[14px]" onClick={() => {
              ui.set({ tab: 'home' });
              window.dispatchEvent(new Event('paalala:splash'));
            }}>
            <RotateCcw size={16} /> Show loading page
          </button>
        </div>
      </Card>

      <Card title="Voice command reference" icon={<MessageSquareText size={18} className="text-primary" aria-hidden />}>
        <ul className="divide-y divide-line">
          {HELP_LINES.map(([k, v]) => (
            <li key={k} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-[13px] font-medium text-muted">{k}</span>
              <button className="text-left text-[14px] text-primary hover:underline" onClick={() => setText(v)}>
                “{v}”
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <p className="text-center text-[12px] text-muted">Today is {format(startOfDay(new Date()), 'yyyy-MM-dd')} · storage key “{STORAGE_KEY}”</p>
    </div>
  );
}
