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
import { MoneyPreview, ExpenseSheet } from './components/MoneySheets';
import { Onboarding } from './screens/Onboarding';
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
const IN_MORE: Tab[] = ['more', 'calendar', 'history', 'settings', 'developer'];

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
    more: <More />
  }[tab];

  return (
    <>
      {!onboarded ? (
        <Onboarding />
      ) : (
        <div className="mx-auto flex min-h-[100dvh] max-w-5xl">
          {/* Side rail on tablet/desktop */}
          <nav aria-label="Main" className="sticky top-0 hidden h-[100dvh] w-56 shrink-0 flex-col gap-1 px-3 py-6 md:flex">
            <div className="mb-6 px-3 text-[22px] font-semibold text-primary">Paalala</div>
            {TABS.map((t) => (
              <button
                key={t.id}
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => set({ tab: t.id })}
                className={`btn justify-start ${tab === t.id ? 'bg-primary/15 text-primary' : 'text-muted hover:bg-surface2'}`}
              >
                <t.icon size={20} aria-hidden /> {t.label}
              </button>
            ))}
          </nav>

          <div className="flex min-w-0 flex-1 flex-col">
            <main className="flex-1 px-4 pb-44 pt-6 md:px-6 md:pb-32">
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
            <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 md:sticky md:bottom-0">
              <div className="mx-auto max-w-3xl bg-gradient-to-t from-bg via-bg to-bg/0 px-4 pb-2 pt-4">
                <CommandDock />
              </div>
              <nav aria-label="Tabs" className="grid grid-cols-5 border-t border-line bg-surface md:hidden">
                {BOTTOM.map((t) => {
                  const active = tab === t.id || (t.id === 'more' && IN_MORE.includes(tab));
                  return (
                  <button
                    key={t.id}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => set({ tab: t.id })}
                    className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? 'text-primary' : 'text-muted'}`}
                  >
                    <t.icon size={22} aria-hidden />
                    {t.label}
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
