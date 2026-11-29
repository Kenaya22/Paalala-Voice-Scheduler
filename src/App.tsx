import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, CalendarDays, Code2, Home as HomeIcon, History as HistoryIcon, ListTodo, MoreHorizontal, Settings as SettingsIcon, Wallet } from 'lucide-react';
import { useData } from './store/store';
import { useUI, type Tab } from './store/ui';
import { useReminderEngine } from './app/engine';
import { useReducedMotion, useVoice } from './app/hooks';
import { Today } from './screens/Today';
import { Calendar } from './screens/Calendar';
import { Tasks } from './screens/Tasks';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import { Home } from './screens/Home';
import { Budget } from './screens/Budget';
import { Developer } from './screens/Developer';
import { More } from './screens/More';
import { Splash } from './screens/Splash';
import { ICON } from './config';
import { MoneyPreview, ExpenseSheet } from './components/MoneySheets';
import { Onboarding } from './screens/Onboarding';
import { Auth } from './screens/Auth';
import { Account } from './screens/Account';
import { useAccount } from './auth/account';
import { Avatar } from './components/Avatar';
import { syncNow } from './cloud/sync';
import { Family } from './screens/Family';
import { CommandDock } from './components/CommandDock';
import { PreviewCard } from './components/PreviewCard';
import { ItemSheet } from './components/ItemSheet';
import { AlertStack, ConfirmDialog, ToastHost } from './components/Overlays';

/** Side rail (tablet/desktop) shows everything. */
const TABS: { id: Tab; label: string; icon: typeof HomeIcon }[] = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'today', label: 'Today', icon: CalendarClock },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'tasks', label: 'Tasks', icon: ListTodo },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'history', label: 'History', icon: HistoryIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
  { id: 'developer', label: 'Creator', icon: Code2 }
];
/** Bottom bar on phones: five targets, the rest live under More. */
const BOTTOM: { id: Tab; label: string; icon: typeof HomeIcon }[] = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'today', label: 'Today', icon: CalendarClock },
  { id: 'tasks', label: 'Tasks', icon: ListTodo },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'more', label: 'More', icon: MoreHorizontal }
];
const IN_MORE: Tab[] = ['more', 'calendar', 'history', 'settings', 'developer', 'account', 'family'];

/** Loading page: at least ~1.2 s on start, and again when asked from the Developer page. */
function useSplash() {
  const [state, setState] = useState<'show' | 'leaving' | 'gone'>('show');
  useEffect(() => {
    const run = () => {
      setState('show');
      const t1 = window.setTimeout(() => setState('leaving'), 1300);
      const t2 = window.setTimeout(() => setState('gone'), 1700);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    };
    let cancel = run();
    document.getElementById('boot')?.remove();
    const again = () => {
      cancel();
      cancel = run();
    };
    window.addEventListener('paalala:splash', again);
    return () => {
      cancel();
      window.removeEventListener('paalala:splash', again);
    };
  }, []);
  return state;
}

/** Cloud accounts: sync after changes (debounced), every 45 s, and when the app comes back. */
function useCloudSync(active: boolean) {
  const rev = useData((s) => s.rev);
  useEffect(() => {
    if (!active) return;
    syncNow();
    const id = window.setInterval(() => document.visibilityState === 'visible' && syncNow(), 45_000);
    const vis = () => document.visibilityState === 'visible' && syncNow();
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('online', vis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('online', vis);
    };
  }, [active]);
  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => syncNow(), 2500);
    return () => window.clearTimeout(t);
  }, [rev, active]);
}

function useTheme() {
  const theme = useData((s) => s.settings.theme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    meta?.setAttribute('content', dark ? '#0F0B24' : '#7C3AED');
  }, [theme]);
}

export default function App() {
  useTheme();
  useReminderEngine();
  const onboarded = useData((s) => s.onboarded);
  const signedIn = useAccount((s) => s.signedIn);
  const guest = useAccount((s) => s.guest);
  const profile = useAccount((s) => s.profile);
  const needsAuth = !signedIn && !guest;
  useCloudSync(signedIn && profile?.mode === 'cloud');
  const tab = useUI((s) => s.tab);
  const set = useUI((s) => s.set);
  const reduce = useReducedMotion();
  const splash = useSplash();
  const voice = useVoice();
  // After Paalala asks a question out loud, listen for the answer.
  useEffect(() => {
    const go = () => {
      if (voice.supported) voice.start();
    };
    window.addEventListener('paalala:listen', go);
    return () => window.removeEventListener('paalala:listen', go);
  }, [voice]);

  useEffect(() => {
    document.title = `${TABS.find((t) => t.id === tab)?.label ?? ''} · Paalala`;
    window.scrollTo({ top: 0 });
  }, [tab]);

  const screen = {
    home: <Home />,
    today: <Today />,
    calendar: <Calendar />,
    tasks: <Tasks />,
    budget: <Budget />,
    history: <History />,
    settings: <Settings />,
    developer: <Developer />,
    more: <More />,
    account: <Account />,
    family: <Family />
  }[tab];

  return (
    <>
      <div className="app-bg" aria-hidden>
        <i />
      </div>
      {needsAuth ? (
        <Auth />
      ) : !onboarded ? (
        <Onboarding />
      ) : (
        <div className="mx-auto flex min-h-[100dvh] max-w-5xl">
          {/* Side rail on tablet/desktop */}
          <nav aria-label="Main" className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col p-3 md:flex">
            <div className="card flex h-full flex-col gap-1 p-3">
              <div className="mb-5 flex items-center gap-2.5 px-2 pt-2">
                <img src={ICON} alt="" className="h-9 w-9 rounded-xl shadow-glow" />
                <span className="text-[20px] font-semibold text-gradient">Paalala</span>
              </div>
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => set({ tab: t.id })}
                    className={`btn relative justify-start ${active ? 'text-white' : 'text-muted hover:bg-primary/10 hover:text-text'}`}
                  >
                    {active && (
                      <motion.span layoutId="rail-pill" className="pill-active absolute inset-0 -z-0 rounded-pill" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />
                    )}
                    <t.icon size={20} aria-hidden className="relative" />
                    <span className="relative">{t.label}</span>
                  </button>
                );
              })}
              <button className="btn mt-auto justify-start !px-2 text-left hover:bg-primary/10" onClick={() => set({ tab: 'account' })} aria-label="Account">
                <Avatar name={profile?.name ?? 'Guest'} photo={profile?.photo} size={36} />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium">{profile && signedIn ? profile.name : 'Guest'}</span>
                  <span className="block text-[12px] text-muted">by K&amp;A Studios</span>
                </span>
              </button>
            </div>
          </nav>

          <div className="flex min-w-0 flex-1 flex-col">
            <main className="flex-1 px-4 pb-48 pt-6 md:px-6 md:pb-32">
              <AnimatePresence mode="wait">
                <motion.div
                  key={tab}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  {screen}
                </motion.div>
              </AnimatePresence>
            </main>

            {/* Command dock + bottom tabs */}
            <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 pb-2 md:sticky md:bottom-0 md:pb-4">
              <div className="pointer-events-auto mx-auto max-w-3xl px-3 pb-2 pt-6 md:px-6" style={{ background: 'linear-gradient(to top, rgb(var(--bg)) 35%, rgb(var(--bg) / 0))' }}>
                <CommandDock />
              </div>
              <nav aria-label="Tabs" className="card pointer-events-auto mx-3 grid grid-cols-5 !rounded-[26px] p-1.5 md:hidden">
                {BOTTOM.map((t) => {
                  const active = tab === t.id || (t.id === 'more' && IN_MORE.includes(tab));
                  return (
                    <button
                      key={t.id}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => set({ tab: t.id })}
                      className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-medium transition-colors ${active ? 'text-white' : 'text-muted'}`}
                    >
                      {active && (
                        <motion.span layoutId="tab-pill" className="pill-active absolute inset-0 rounded-[20px]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                      )}
                      <t.icon size={21} aria-hidden className="relative" />
                      <span className="relative">{t.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      )}

      {splash !== 'gone' && <Splash leaving={splash === 'leaving'} />}
      <PreviewCard />
      <MoneyPreview />
      <ExpenseSheet />
      <ItemSheet />
      <ConfirmDialog />
      <AlertStack />
      <ToastHost />
    </>
  );
}
