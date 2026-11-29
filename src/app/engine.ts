import { useEffect } from 'react';
import { format, startOfDay, addMinutes } from 'date-fns';
import { useData, uid } from '../store/store';
import { useUI } from '../store/ui';
import { remindersBetween, snoozeUntil, type SnoozeChoice } from '../logic/reminders';
import { occurrencesOn, dayKey, nextOccurrence } from '../logic/schedule';
import { dayBriefing, fmtTime } from '../logic/format';
import { speak } from '../voice/speak';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export async function notify(title: string, body: string, tag: string, itemId?: string, day?: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const options: NotificationOptions & { actions?: { action: string; title: string }[]; renotify?: boolean } = {
    body,
    tag,
    icon: './icon.svg',
    badge: './icon.svg',
    data: { itemId, day },
    requireInteraction: !!itemId,
    renotify: true
  };
  if (itemId)
    options.actions = [
      { action: 'done', title: 'Done' },
      { action: 'snooze', title: 'Snooze 15 min' }
    ];
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return await reg.showNotification(title, options);
  } catch {
    /* fall through */
  }
  try {
    new Notification(title, options);
  } catch {
    /* some mobile browsers only allow service-worker notifications */
  }
}

export function snooze(itemId: string, choice: SnoozeChoice) {
  const data = useData.getState();
  const item = data.items.find((i) => i.id === itemId);
  if (!item) return;
  const at = snoozeUntil(choice, new Date());
  data.addSnooze({ id: uid(), itemId, title: item.title, fireAt: at.toISOString() });
  useUI.getState().showToast(`Snoozed until ${fmtTime(at)}${choice === 'tomorrow' ? ' tomorrow' : ''}.`);
}

export function markDoneFromAlert(itemId: string, day?: string) {
  const data = useData.getState();
  const item = data.items.find((i) => i.id === itemId);
  if (!item) return;
  const d = day ? new Date(`${day}T00:00:00`) : item.repeat ? nextOccurrence(item, startOfDay(new Date()))?.date : undefined;
  if (item.repeat ? !item.doneDates?.includes(dayKey(d ?? new Date())) : !item.done) data.toggleDone(itemId, d ?? new Date());
  useUI.getState().showToast(`Done: ${item.title}`, true);
}

function handleAction(action: string, itemId?: string, day?: string) {
  if (!itemId) return;
  if (action === 'done') markDoneFromAlert(itemId, day);
  else if (action === 'snooze') snooze(itemId, '15m');
  else useUI.getState().set({ sheetItem: { id: itemId, day } });
}

function tick() {
  const data = useData.getState();
  const ui = useUI.getState();
  const now = new Date();
  const q = data.settings.quietHours;
  // catch up on missed reminders for up to 12 hours (e.g. the phone was asleep)
  const last = data.lastCheck ? new Date(Math.max(new Date(data.lastCheck).getTime(), now.getTime() - 12 * 3600_000)) : addMinutes(now, -1);
  const due = remindersBetween(data.items, last, now, q).filter((r) => !data.fired.includes(r.key));
  const visible = document.visibilityState === 'visible';
  for (const r of due) {
    const late = now.getTime() - r.fireAt.getTime() > 10 * 60_000;
    const body =
      r.lead > 0 && r.lead < 1440
        ? `In ${r.lead >= 60 ? `${r.lead / 60} hr` : `${r.lead} min`} · ${fmtTime(r.at)}`
        : r.lead >= 1440
          ? `Tomorrow · ${format(r.at, 'EEE h:mm a')}`
          : `Now · ${fmtTime(r.at)}${late ? ' (missed)' : ''}`;
    const day = r.occKey.split('@')[1];
    const hi = data.items.find((i) => i.id === r.itemId)?.priority === 'high';
    const title = hi ? `Priority: ${r.title}` : r.title;
    notify(title, body, r.key, r.itemId, day);
    ui.pushAlert({ key: r.key, itemId: r.itemId, title, body });
    if (visible && data.settings.voiceReplies && !late)
      speak(data.settings.lang === 'fil-PH' ? `Paalala: ${r.title}.` : `Reminder: ${r.title}.`, data.settings.lang);
  }
  data.markFired(due.map((r) => r.key), now);

  for (const s of data.snoozes) {
    if (new Date(s.fireAt) <= now) {
      notify(s.title, 'Snoozed reminder', `snooze-${s.id}`, s.itemId);
      ui.pushAlert({ key: `snooze-${s.id}`, itemId: s.itemId, title: s.title, body: 'Snoozed reminder' });
      data.removeSnooze(s.id);
    }
  }

  // Morning briefing
  const st = data.settings;
  if (st.briefingEnabled) {
    const [bh, bm] = st.briefingTime.split(':').map(Number);
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), bh, bm || 0);
    const today = dayKey(now);
    if (now >= at && now.getTime() - at.getTime() < 3 * 3600_000 && data.lastBriefing !== today) {
      const text = dayBriefing(occurrencesOn(data.items, now), now, st.lang, st.name, true, now);
      notify(st.lang === 'fil-PH' ? 'Ang araw mo ngayon' : 'Your day today', text, `briefing-${today}`);
      ui.set({ answer: { title: 'Morning briefing', text } });
      if (visible && st.voiceReplies) speak(text, st.lang);
      data.setLastBriefing(today);
    }
  }
}

/** Checks reminders every 15 seconds while the app is open or in the background. */
export function useReminderEngine() {
  useEffect(() => {
    tick();
    const id = window.setInterval(tick, 15_000);
    const onVis = () => tick();
    document.addEventListener('visibilitychange', onVis);
    const onMsg = (e: MessageEvent) => {
      const m = e.data as { type?: string; action?: string; itemId?: string; day?: string };
      if (m?.type === 'paalala-action') handleAction(m.action ?? 'open', m.itemId, m.day);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    // opened from a notification while the app was closed
    const params = new URLSearchParams(location.search);
    if (params.get('action')) {
      handleAction(params.get('action')!, params.get('item') ?? undefined, params.get('day') ?? undefined);
      history.replaceState(null, '', location.pathname);
    }
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      navigator.serviceWorker?.removeEventListener('message', onMsg);
    };
  }, []);
}
