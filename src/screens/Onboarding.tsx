import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CalendarDays, Check, ChevronRight, Mic, MessageCircle } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { runCommand } from '../app/commands';
import { notificationsSupported } from '../app/engine';
import { speechSupported } from '../voice/recognizer';
import { MicButton } from '../components/MicButton';
import { CommandDock } from '../components/CommandDock';
import { useReducedMotion } from '../app/hooks';

const CARDS = [
  { icon: MessageCircle, title: 'Say it', body: '“Paalala bukas alas tres ng hapon, meeting with client.” English, Tagalog or Taglish.' },
  { icon: CalendarDays, title: 'See your day', body: 'A calm timeline of events, reminders and tasks — with a live “now” line.' },
  { icon: Bell, title: 'Never forget', body: 'Notifications at the right time, snooze when you need to, and a morning briefing.' }
];

function Art({ step }: { step: number }) {
  // Drawn with SVG — no image files.
  return (
    <svg viewBox="0 0 200 140" className="mx-auto h-36 w-auto" aria-hidden>
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgb(var(--primary))" stopOpacity="0.35" />
          <stop offset="100%" stopColor="rgb(var(--primary))" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="70" r="66" fill="url(#glow)" />
      {step === 0 && (
        <g>
          <rect x="84" y="28" width="32" height="56" rx="16" fill="rgb(var(--primary))" />
          <path d="M70 66a30 30 0 0 0 60 0" stroke="rgb(var(--primary))" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M100 96v14" stroke="rgb(var(--primary))" strokeWidth="6" strokeLinecap="round" />
          <path d="M140 40q10 10 0 20M152 32q18 18 0 36" stroke="rgb(var(--event))" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}
      {step === 1 && (
        <g>
          <rect x="50" y="22" width="100" height="96" rx="14" fill="rgb(var(--surface))" stroke="rgb(var(--line))" strokeWidth="2" />
          <rect x="62" y="36" width="70" height="16" rx="6" fill="rgb(var(--event) / 0.35)" />
          <rect x="62" y="60" width="54" height="16" rx="6" fill="rgb(var(--reminder) / 0.45)" />
          <rect x="62" y="84" width="62" height="16" rx="6" fill="rgb(var(--task) / 0.35)" />
          <path d="M50 72h100" stroke="rgb(var(--now))" strokeWidth="2.5" />
          <circle cx="52" cy="72" r="4" fill="rgb(var(--now))" />
        </g>
      )}
      {step === 2 && (
        <g>
          <path d="M100 30c-18 0-30 14-30 32v20l-10 12h80l-10-12V62c0-18-12-32-30-32z" fill="rgb(var(--reminder))" />
          <circle cx="100" cy="104" r="9" fill="rgb(var(--reminder))" />
          <circle cx="130" cy="38" r="12" fill="rgb(var(--now))" />
          <text x="130" y="43" textAnchor="middle" fontSize="14" fill="white" fontFamily="Lexend">1</text>
        </g>
      )}
    </svg>
  );
}

export function Onboarding() {
  const [step, setStep] = useState(0);
  const settings = useData((s) => s.settings);
  const { updateSettings, setOnboarded } = useData.getState();
  const itemCount = useData((s) => s.items.length);
  const startCount = useRef(itemCount);
  const preview = useUI((s) => s.preview);
  const reduce = useReducedMotion();
  const [mic, setMic] = useState<'idle' | 'ok' | 'no'>('idle');
  const [notif, setNotif] = useState(notificationsSupported() ? Notification.permission : 'unsupported');

  // The practice reminder was saved → show the Today timeline
  useEffect(() => {
    if (step === 4 && itemCount > startCount.current && !preview) setOnboarded(true);
  }, [step, itemCount, preview, setOnboarded]);

  const next = () => setStep((s) => s + 1);

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 pb-6 pt-8">
      <div className="mb-6 flex items-center justify-between">
        <span className="text-[20px] font-semibold text-primary">Paalala</span>
        {step < 4 && (
          <button className="btn-ghost text-[14px] text-muted" onClick={() => setOnboarded(true)}>
            Skip
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
          className="flex flex-1 flex-col"
        >
          {step < 3 && (
            <>
              <Art step={step} />
              <h1 className="mt-6 text-[30px] font-semibold leading-tight">{CARDS[step].title}</h1>
              <p className="mt-2 text-[17px] text-muted">{CARDS[step].body}</p>
              {step === 0 && (
                <div className="mt-6">
                  <label className="label" htmlFor="o-name">What should I call you? (optional)</label>
                  <input id="o-name" className="field" value={settings.name} onChange={(e) => updateSettings({ name: e.target.value })} placeholder="Andrea" />
                </div>
              )}
              <div className="mt-auto flex items-center justify-between pt-8">
                <div className="flex gap-2" aria-label={`Step ${step + 1} of 3`}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-primary' : 'w-2 bg-line'}`} />
                  ))}
                </div>
                <button className="btn-primary" onClick={next}>
                  Next <ChevronRight size={18} />
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="text-[28px] font-semibold leading-tight">Two quick permissions</h1>
              <p className="mt-2 text-muted">Both are optional — you can always type, and change these later in Settings.</p>
              <div className="mt-6 space-y-3">
                <div className="card p-4">
                  <div className="flex items-start gap-3">
                    <Mic className="mt-0.5 text-primary" size={22} aria-hidden />
                    <div className="flex-1">
                      <h2 className="font-medium">Microphone</h2>
                      <p className="text-[14px] text-muted">
                        So you can speak your schedule. In Chrome, speech is turned into text by Google’s speech service. {speechSupported() ? '' : 'This browser has no voice input — typing works fully.'}
                      </p>
                    </div>
                  </div>
                  <button
                    className={mic === 'ok' ? 'btn-soft mt-3 w-full' : 'btn-primary mt-3 w-full'}
                    disabled={mic === 'ok' || !navigator.mediaDevices}
                    onClick={async () => {
                      try {
                        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
                        s.getTracks().forEach((t) => t.stop());
                        setMic('ok');
                      } catch {
                        setMic('no');
                      }
                    }}
                  >
                    {mic === 'ok' ? <><Check size={16} /> Allowed</> : mic === 'no' ? 'Blocked — you can type instead' : 'Allow microphone'}
                  </button>
                </div>
                <div className="card p-4">
                  <div className="flex items-start gap-3">
                    <Bell className="mt-0.5 text-reminder-ink" size={22} aria-hidden />
                    <div className="flex-1">
                      <h2 className="font-medium">Notifications</h2>
                      <p className="text-[14px] text-muted">So I can remind you. Reminders are most reliable when Paalala is installed to your home screen.</p>
                    </div>
                  </div>
                  <button
                    className={notif === 'granted' ? 'btn-soft mt-3 w-full' : 'btn-primary mt-3 w-full'}
                    disabled={notif !== 'default'}
                    onClick={async () => setNotif(await Notification.requestPermission())}
                  >
                    {notif === 'granted' ? <><Check size={16} /> Allowed</> : notif === 'denied' ? 'Blocked in browser settings' : notif === 'unsupported' ? 'Not supported here' : 'Allow notifications'}
                  </button>
                </div>
              </div>
              <button className="btn-primary mt-auto w-full" onClick={next}>
                Continue <ChevronRight size={18} />
              </button>
            </>
          )}

          {step === 4 && (
            <>
              <h1 className="text-[28px] font-semibold leading-tight">Let’s practice</h1>
              <p className="mt-2 text-muted">Tap the mic and say:</p>
              <p className="card mt-3 p-4 text-center text-[19px] font-medium">“Paalala in 1 minute, test”</p>
              <div className="my-8 flex justify-center">
                <MicButton />
              </div>
              <button className="btn-soft mx-auto" onClick={() => runCommand('Paalala in 1 minute, test', 'typed')}>
                Type it for me
              </button>
              <p className="mt-4 text-center text-[13px] text-muted">Then tap Save (or say “Oo”). Your Today timeline will open.</p>
              <div className="mt-auto pt-6">
                <CommandDock showMic={false} />
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
