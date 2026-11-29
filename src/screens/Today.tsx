import { useMemo } from 'react';
import { format, startOfDay } from 'date-fns';
import { AnimatePresence } from 'framer-motion';
import { Volume2, Sun, Moon, Sunset, Clock } from 'lucide-react';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { useNow, useVoice } from '../app/hooks';
import { runCommand } from '../app/commands';
import { occurrencesOn, occurrencesBetween } from '../logic/schedule';
import { freeBlocks } from '../logic/freeTime';
import { fmtHour } from '../logic/format';
import { MicButton } from '../components/MicButton';
import { Timeline } from '../components/Timeline';
import { ItemRow } from '../components/ItemRow';
import { AnswerCard } from '../components/Overlays';

export function Today() {
  const now = useNow(60_000);
  const items = useData((s) => s.items);
  const name = useData((s) => s.settings.name);
  const lang = useData((s) => s.settings.lang);
  const transcript = useUI((s) => s.transcript);
  const { listening, supported } = useVoice();
  const today = startOfDay(now);

  const occs = useMemo(() => occurrencesOn(items, today), [items, today.getTime()]);
  const tasks = occs.filter((o) => o.item.type === 'task' || o.allDay);
  const overdue = useMemo(
    () =>
      items.filter((i) => i.type === 'task' && !i.done && !i.repeat && i.due && new Date(i.due) < today).length,
    [items, today.getTime()]
  );
  const nextFree = useMemo(() => freeBlocks(items, today, { now })[0], [items, now]);
  const upcomingWeek = useMemo(() => occurrencesBetween(items, today, new Date(today.getTime() + 7 * 864e5)).filter((o) => !o.done).length, [items, today.getTime()]);

  const h = now.getHours();
  const tl = lang === 'fil-PH';
  const greet = h < 12 ? (tl ? 'Magandang umaga' : 'Good morning') : h < 18 ? (tl ? 'Magandang hapon' : 'Good afternoon') : tl ? 'Magandang gabi' : 'Good evening';
  const GreetIcon = h < 12 ? Sun : h < 18 ? Sunset : Moon;
  const open = occs.filter((o) => !o.done).length;

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[14px] font-medium text-muted">
            <GreetIcon size={16} aria-hidden /> {format(now, 'EEEE, MMM d')}
          </p>
          <button className="btn-soft !min-h-[40px] shrink-0 text-[14px]" onClick={() => runCommand('Ano schedule ko ngayon?', 'typed')}>
            <Volume2 size={17} /> Read my day
          </button>
        </div>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight md:text-[36px]">
          {greet}
          {name ? (
            <>
              , <span className="text-gradient">{name}</span>
            </>
          ) : null}
          !
        </h1>
        <p className="mt-1 text-[15px] text-muted">
          {open
            ? tl
              ? `May ${open} ka ngayon${overdue ? ` · ${overdue} overdue` : ''}.`
              : `You have ${open} today${overdue ? ` · ${overdue} overdue` : ''}.`
            : tl
              ? `Wala ka pang schedule ngayon. ${upcomingWeek ? `${upcomingWeek} this week.` : ''}`
              : `Nothing today yet. ${upcomingWeek ? `${upcomingWeek} this week.` : ''}`}
        </p>
      </header>

      <section className="hero flex flex-col items-center gap-3 rounded-sheet px-4 py-6 text-center text-white" aria-label="Speak a command">
        <p className="min-h-[24px] max-w-md text-[16px]" aria-live="polite">
          {transcript ? `“${transcript}”` : listening ? 'Nakikinig…' : supported ? 'Sabihin mo, ipapaalala ko.' : 'Type below — voice works best in Chrome.'}
        </p>
        <MicButton light />
        <p className="text-[13px] text-violet-100">{supported ? 'Hold or tap to talk' : 'Voice not available in this browser'}</p>
      </section>

      <AnswerCard />

      {tasks.length > 0 && (
        <section aria-labelledby="due-today">
          <h2 id="due-today" className="mb-2 text-[17px] font-medium">
            {tl ? 'Gagawin ngayon' : 'Due today'}
          </h2>
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {tasks.map((o) => (
                <ItemRow key={o.key} occ={o} />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}

      <section aria-labelledby="timeline">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="timeline" className="text-[17px] font-medium">Timeline</h2>
          {nextFree && (
            <span className="chip text-muted tabular">
              <Clock size={13} aria-hidden /> Free {fmtHour(nextFree.start)}–{fmtHour(nextFree.end)}
            </span>
          )}
        </div>
        <Timeline day={today} occs={occs} />
      </section>
    </div>
  );
}
