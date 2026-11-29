import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Home, History as HistoryIcon, ListTodo, Settings as SettingsIcon } from 'lucide-react';
import { useData } from './store/store';
import { useUI, type Tab } from './store/ui';
import { useReminderEngine } from './app/engine';
import { useReducedMotion } from './app/hooks';
import { Today } from './screens/Today';
import { Calendar } from './screens/Calendar';
import { Tasks } from './screens/Tasks';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import { Onboarding } from './screens/Onboarding';
import { CommandDock } from './components/CommandDock';
import { PreviewCard } from './components/PreviewCard';
import { ItemSheet } from './components/ItemSheet';
import { AlertStack, ConfirmDialog, ToastHost } from './components/Overlays';

const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'tasks', label: 'Tasks', icon: ListTodo },
  { id: 'history', label: 'History', icon: HistoryIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon }
];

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

  useEffect(() => {
    document.title = `${TABS.find((t) => t.id === tab)?.label ?? ''} · Paalala`;
  }, [tab]);

  const screen = { today: <Today />, calendar: <Calendar />, tasks: <Tasks />, history: <History />, settings: <Settings /> }[tab];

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
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    aria-current={tab === t.id ? 'page' : undefined}
                    onClick={() => set({ tab: t.id })}
                    className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${tab === t.id ? 'text-primary' : 'text-muted'}`}
                  >
                    <t.icon size={22} aria-hidden />
                    {t.label}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </div>
      )}

      <PreviewCard />
      <ItemSheet />
      <ConfirmDialog />
      <AlertStack />
      <ToastHost />
    </>
  );
}
