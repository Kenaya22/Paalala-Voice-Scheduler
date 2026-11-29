import { CalendarDays, ChevronRight, Code2, History, Settings } from 'lucide-react';
import { useUI, type Tab } from '../store/ui';

const ROWS: { tab: Tab; label: string; hint: string; icon: typeof Settings }[] = [
  { tab: 'calendar', label: 'Calendar', hint: 'Week strip and month view', icon: CalendarDays },
  { tab: 'history', label: 'History', hint: 'Every command heard', icon: History },
  { tab: 'settings', label: 'Settings', hint: 'Voice, reminders, theme, backup', icon: Settings },
  { tab: 'developer', label: 'Creator · K&A Studios', hint: 'About, parser playground, device check', icon: Code2 }
];

export function More() {
  const set = useUI((s) => s.set);
  return (
    <div className="space-y-4">
      <h1 className="text-[28px] font-semibold">More</h1>
      <ul className="space-y-2">
        {ROWS.map((r) => (
          <li key={r.tab}>
            <button className="card flex min-h-[64px] w-full items-center gap-3 px-4 text-left" onClick={() => set({ tab: r.tab })}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <r.icon size={20} aria-hidden />
              </span>
              <span className="flex-1">
                <span className="block font-medium">{r.label}</span>
                <span className="block text-[13px] text-muted">{r.hint}</span>
              </span>
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
