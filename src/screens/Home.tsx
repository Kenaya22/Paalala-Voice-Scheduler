import { useMemo } from 'react';
import { format, startOfDay } from 'date-fns';
import { ArrowRight, CalendarDays, Clock, History, ListTodo, Moon, Sun, Sunset, Wallet, Code2, CalendarClock } from 'lucide-react';
import { useData } from '../store/store';
import { useUI, type Tab } from '../store/ui';
import { useNow, useVoice } from '../app/hooks';
import { runCommand } from '../app/commands';
import { nextUp } from '../app/answers';
import { occurrencesOn, occTime } from '../logic/schedule';
import { allStatuses, rangeDates, totalSpent } from '../logic/budget';
import { durationText, fmtTime, dayLabel } from '../logic/format';
import { formatPeso, categoryLabel } from '../voice/parser/money';
import { MicButton } from '../components/MicButton';
import { Avatar } from '../components/Avatar';
import { useAccount } from '../auth/account';
import { AnswerCard } from '../components/Overlays';
import { Bar } from './Budget';
import { TypeIcon } from '../components/TypeIcon';

const QUICK: { label: string; say: string }[] = [
  { label: 'Ano susunod?', say: 'Ano susunod ko?' },
  { label: 'Basahin ang araw ko', say: 'Ano schedule ko ngayon?' },
  { label: 'Magkano nagastos?', say: 'Magkano na nagastos ko this week?' },
  { label: 'Budget natitira', say: 'Magkano natitira sa budget ko?' },
  { label: 'Kailan ako free?', say: 'Kailan ako free this week?' },
  { label: 'Anong oras na?', say: 'Anong oras na?' },
  { label: 'Ilang araw bago Pasko?', say: 'Ilang araw pa bago Pasko?' },
  { label: 'Ano pwede kong sabihin?', say: 'Help' }
];

const LINKS: { tab: Tab; label: string; icon: typeof Sun; hint: string }[] = [
  { tab: 'today', label: 'Today', icon: CalendarClock, hint: 'Timeline' },
  { tab: 'calendar', label: 'Calendar', icon: CalendarDays, hint: 'Week & month' },
  { tab: 'tasks', label: 'Tasks', icon: ListTodo, hint: 'To-dos' },
  { tab: 'budget', label: 'Budget', icon: Wallet, hint: 'Gastos & budget' },
  { tab: 'history', label: 'History', icon: History, hint: 'Voice log' },
  { tab: 'developer', label: 'Creator', icon: Code2, hint: 'K&A Studios' }
];

/** Home: greeting, the big mic, quick questions and a glance at schedule + budget. */
export function Home() {
  const now = useNow(30_000);
  const items = useData((s) => s.items);
  const expenses = useData((s) => s.expenses);
  const budgets = useData((s) => s.budgets);
  const settings = useData((s) => s.settings);
  const transcript = useUI((s) => s.transcript);
  const set = useUI((s) => s.set);
  const { listening, supported } = useVoice();
  const tl = settings.lang === 'fil-PH';
  const today = startOfDay(now);
  const profile = useAccount((s) => (s.signedIn ? s.profile : null));

  const next = useMemo(() => nextUp(items, now), [items, now]);
  const todayOpen = useMemo(() => occurrencesOn(items, today).filter((o) => !o.done).length, [items, today.getTime()]);
  const month = rangeDates('month', now);
  const spentMonth = totalSpent(expenses, month.from, month.to);
  const mainBudget = allStatuses(expenses, budgets, now)[0];

  const h = now.getHours();
  const greet = h < 12 ? (tl ? 'Magandang umaga' : 'Good morning') : h < 18 ? (tl ? 'Magandang hapon' : 'Good afternoon') : tl ? 'Magandang gabi' : 'Good evening';
  const GreetIcon = h < 12 ? Sun : h < 18 ? Sunset : Moon;

  return (
    <div className="space-y-5">
      <header className="relative">
        <button className="absolute right-0 top-0 rounded-full" onClick={() => set({ tab: 'account' })} aria-label="Account">
          <Avatar name={profile?.name ?? 'Guest'} photo={profile?.photo} size={46} ring />
        </button>
        <p className="flex items-center gap-2 pr-14 text-[14px] font-medium text-muted">
          <GreetIcon size={16} aria-hidden /> {format(now, 'EEEE, MMM d')} · <span className="tabular">{fmtTime(now)}</span>
        </p>
        <h1 className="mt-1 pr-14 text-[30px] font-semibold leading-tight tracking-tight md:text-[40px]">
          {greet}
          {settings.name ? (
            <>
              , <span className="text-gradient">{settings.name}</span>
            </>
          ) : null}
          !
        </h1>
      </header>

      <section
        className="hero rounded-sheet px-5 pb-6 pt-7 text-center text-white"
        aria-label="Speak a command"
      >
        <p className="min-h-[26px] text-[17px] font-medium" aria-live="polite">
          {transcript ? `“${transcript}”` : listening ? 'Nakikinig…' : 'Ano ang ipapaalala ko?'}
        </p>
        <div className="my-6 flex justify-center">
          <MicButton light />
        </div>
        <p className="text-[13px] text-violet-100">
          {supported ? 'Hold or tap · schedule, gastos, budget, “gaano katagal pa…”' : 'Type below — voice works best in Chrome'}
        </p>
      </section>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Quick questions">
        {QUICK.map((q) => (
          <button key={q.label} className="chip min-h-[40px] shrink-0 whitespace-nowrap px-3.5 hover:bg-primary/15" onClick={() => runCommand(q.say, 'typed')}>
            {q.label}
          </button>
        ))}
      </div>

      <AnswerCard />

      <section className="grid gap-3 sm:grid-cols-2">
        <button className="card p-4 text-left" onClick={() => (next ? set({ sheetItem: { id: next.item.id, day: next.key.split('@')[1] } }) : set({ tab: 'today' }))}>
          <p className="eyebrow flex items-center gap-2">
            <span className="icon-chip !h-7 !w-7 !rounded-lg"><Clock size={14} aria-hidden /></span> {tl ? 'Susunod' : 'Up next'}
          </p>
          {next ? (
            <>
              <p className="mt-1 flex items-center gap-2 text-[18px] font-medium">
                <TypeIcon type={next.item.type} /> <span className="truncate">{next.item.title}</span>
              </p>
              <p className="text-[14px] text-muted tabular">
                {next.allDay ? dayLabel(occTime(next), now) : `${dayLabel(occTime(next), now)} · ${fmtTime(occTime(next))}`}
                {!next.allDay && ` · in ${durationText(occTime(next).getTime() - now.getTime(), 'en-PH')}`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[16px] text-muted">{tl ? 'Wala pang susunod. Magdagdag sa pamamagitan ng boses!' : 'Nothing coming up yet.'}</p>
          )}
        </button>

        <button className="card p-4 text-left" onClick={() => set({ tab: 'budget' })}>
          <p className="eyebrow flex items-center gap-2">
            <span className="icon-chip !h-7 !w-7 !rounded-lg"><Wallet size={14} aria-hidden /></span> {tl ? 'Gastos ngayong buwan' : 'Spent this month'}
          </p>
          <p className="mt-2 text-[30px] font-semibold tracking-tight tabular">{formatPeso(spentMonth)}</p>
          {mainBudget ? (
            <div className="mt-2">
              <Bar pct={mainBudget.pct} label="Budget used" />
              <p className="mt-1 text-[13px] text-muted tabular">
                {categoryLabel(mainBudget.budget.category)}: {mainBudget.left < 0 ? `lampas ${formatPeso(-mainBudget.left)}` : `${formatPeso(mainBudget.left)} left`}
              </p>
            </div>
          ) : (
            <p className="text-[13px] text-muted">Say “Budget ko 20000 this month”.</p>
          )}
        </button>
      </section>

      <section aria-label="Go to">
        <h2 className="eyebrow mb-2 px-1">{tl ? 'Puntahan' : 'Go to'}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {LINKS.map((l) => (
            <button key={l.tab} onClick={() => set({ tab: l.tab })} className="card group flex min-h-[72px] items-center gap-3 p-4 text-left">
              <span className="icon-chip">
                <l.icon size={19} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{l.label}</span>
                <span className="block truncate text-[12px] text-muted">{l.tab === 'today' ? `${todayOpen} today` : l.hint}</span>
              </span>
              <ArrowRight size={16} className="hidden text-muted transition-transform group-hover:translate-x-0.5 sm:block" aria-hidden />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
