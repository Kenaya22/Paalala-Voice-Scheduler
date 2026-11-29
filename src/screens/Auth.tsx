import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Cloud, Eye, EyeOff, Loader2, Lock, Mail, MailCheck, Smartphone, User } from 'lucide-react';
import { ART, ICON } from '../config';
import { cloudEnabled } from '../auth/cloud';
import { continueAsGuest, logIn, passwordStrength, resetPassword, signUp, useAccount, validateSignUp } from '../auth/account';
import { useData } from '../store/store';
import { AvatarPicker } from '../components/Avatar';
import { useReducedMotion } from '../app/hooks';

type Mode = 'login' | 'signup';

function Field({ id, label, icon, type = 'text', value, onChange, autoComplete, right }: {
  id: string;
  label: string;
  icon: React.ReactNode;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  right?: React.ReactNode;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden>{icon}</span>
        <input id={id} type={type} className="field !pl-10 !pr-11" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} />
        {right && <span className="absolute right-1 top-1/2 -translate-y-1/2">{right}</span>}
      </div>
    </div>
  );
}

/** Welcome + Log in / Sign up (with profile picture). */
export function Auth() {
  const reduce = useReducedMotion();
  const pending = useAccount((s) => s.pendingEmail);
  const hasLocal = useAccount((s) => !!s.local);
  const [mode, setMode] = useState<Mode>(hasLocal || pending ? 'login' : 'signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(pending ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(pending ? `Kumpirmahin muna ang email na pinadala sa ${pending}, saka mag-log in.` : '');
  const cloud = cloudEnabled();
  const strength = passwordStrength(password);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (mode === 'signup') {
      const bad = validateSignUp({ name, email, password, confirm });
      if (bad) return setError(bad);
    } else if (!email || !password) return setError('Ilagay ang email at password.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const r = await signUp({ name, email, password, photo });
        if (!r.ok) setError(r.message ?? 'Hindi nakagawa ng account.');
        else if (r.needsConfirm) {
          setInfo(`Halos tapos na! Buksan ang email na pinadala sa ${email.trim()} para kumpirmahin, saka mag-log in.`);
          setMode('login');
          setPassword('');
          setConfirm('');
        } else useData.getState().updateSettings({ name: name.trim().split(' ')[0] });
      } else {
        const r = await logIn(email, password);
        if (!r.ok) setError(r.message ?? 'Hindi naka-log in.');
        else {
          const p = useAccount.getState().profile;
          if (p && !useData.getState().settings.name) useData.getState().updateSettings({ name: p.name.split(' ')[0] });
        }
      }
    } catch (err) {
      setError((err as Error).message || 'May mali. Subukan ulit.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
      {/* night-sky header: the art keeps its shape so the mic sits in the glowing circle */}
      <div className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: 'calc(min(100vw, 560px) * 1240 / 652 * 0.62)' }} aria-hidden>
        {ART.splash && <div className="absolute inset-0 scale-110 blur-2xl" style={{ background: `url(${ART.splash}) center top / cover` }} />}
        <div
          className="absolute left-1/2 top-0 -translate-x-1/2"
          style={{ width: 'min(100vw, 560px)', aspectRatio: '652 / 1240', background: ART.splash ? `url(${ART.splash}) center top / cover` : 'var(--grad-hero)' }}
        >
          <div className="absolute flex items-center justify-center" style={{ left: '49.7%', top: '29.3%', width: '22%', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}>
            <img src={ICON} alt="" className="h-full w-full rounded-full shadow-glow" />
          </div>
        </div>
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgb(15 11 36 / 0) 55%, rgb(var(--bg)) 99%)' }} />
      </div>

      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 pb-8" style={{ paddingTop: 'calc(min(100vw, 560px) * 1240 / 652 * 0.43)' }}>
        <motion.div initial={reduce ? false : { y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mb-5 text-center text-white">
          <h1 className="text-[36px] font-semibold tracking-tight drop-shadow-[0_2px_14px_rgba(20,10,60,0.7)]">Paalala</h1>
          <p className="text-violet-100 drop-shadow">Sabihin mo, ipapaalala ko.</p>
        </motion.div>

        <motion.div layout className="card p-5" initial={reduce ? false : { y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.05 }}>
          <div role="tablist" aria-label="Account" className="relative mb-5 grid grid-cols-2 rounded-pill bg-surface2 p-1">
            {(['login', 'signup'] as Mode[]).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError('');
                }}
                className={`relative min-h-[42px] rounded-pill text-[15px] font-medium transition-colors ${mode === m ? 'text-white' : 'text-muted'}`}
              >
                {mode === m && <motion.span layoutId="auth-pill" className="pill-active absolute inset-0 rounded-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span className="relative">{m === 'login' ? 'Log in' : 'Sign up'}</span>
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-3" noValidate>
            <AnimatePresence initial={false}>
              {mode === 'signup' && (
                <motion.div key="su" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-3 overflow-hidden">
                  <AvatarPicker name={name} photo={photo} onChange={setPhoto} />
                  <Field id="a-name" label="Pangalan" icon={<User size={17} />} value={name} onChange={setName} autoComplete="name" />
                </motion.div>
              )}
            </AnimatePresence>
            <Field id="a-email" label="Email" icon={<Mail size={17} />} type="email" value={email} onChange={setEmail} autoComplete="email" />
            <Field
              id="a-pass"
              label="Password"
              icon={<Lock size={17} />}
              type={show ? 'text' : 'password'}
              value={password}
              onChange={setPassword}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              right={
                <button type="button" className="btn-ghost !min-h-[40px] !min-w-[40px] !px-0 text-muted" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              }
            />
            {mode === 'signup' && (
              <>
                <div className="flex items-center gap-2" aria-label={`Password strength ${['weak', 'okay', 'good', 'strong'][strength]}`}>
                  {[1, 2, 3].map((i) => (
                    <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${strength >= i ? (strength === 1 ? 'bg-reminder' : 'bg-task') : 'bg-line'}`} />
                  ))}
                  <span className="w-14 text-right text-[12px] text-muted">{['', 'Okay', 'Maganda', 'Matibay'][strength] || '8+ chars'}</span>
                </div>
                <Field id="a-confirm" label="Ulitin ang password" icon={<Lock size={17} />} type={show ? 'text' : 'password'} value={confirm} onChange={setConfirm} autoComplete="new-password" />
              </>
            )}

            {error && <p role="alert" className="rounded-xl bg-now/10 px-3 py-2 text-[14px] text-now">{error}</p>}
            {info && (
              <p role="status" className="flex gap-2 rounded-xl bg-task/10 px-3 py-2 text-[14px] text-task-ink">
                <MailCheck size={18} className="mt-0.5 shrink-0" aria-hidden /> {info}
              </p>
            )}

            <button className="btn-primary w-full !min-h-[50px] text-[16px]" disabled={busy}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
              {mode === 'login' ? 'Log in' : 'Gumawa ng account'}
            </button>
            {mode === 'login' && (
              <button
                type="button"
                className="btn-ghost w-full text-[14px] text-muted"
                onClick={async () => {
                  if (!email) return setError('Ilagay muna ang email mo.');
                  setInfo(await resetPassword(email));
                }}
              >
                Nakalimutan ang password?
              </button>
            )}
          </form>

          <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface2 px-3 py-2 text-[12.5px] text-muted">
            {cloud ? <Cloud size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden /> : <Smartphone size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />}
            {cloud
              ? 'Cloud account: your schedule syncs to all your devices and can be shared with family.'
              : 'Account on this device: your data stays on this phone, protected by your password. Turn on Cloud in Settings to sync and share.'}
          </p>
        </motion.div>

        <button className="btn-ghost mx-auto mt-4 text-[14px] text-muted" onClick={continueAsGuest}>
          Gamitin muna nang walang account
        </button>
        <p className="mt-auto pt-6 text-center text-[12px] text-muted">by K&amp;A Studios</p>
      </div>
    </div>
  );
}
