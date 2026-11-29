import { useState } from 'react';
import { CheckCircle2, Cloud, Copy, LogOut, RefreshCw, Share2, UserPlus, Users, AlertCircle } from 'lucide-react';
import { useAccount } from '../auth/account';
import { cloudEnabled } from '../auth/cloud';
import { createFamily, joinFamily, leaveFamily, syncNow, useCloud } from '../cloud/sync';
import { useData } from '../store/store';
import { useUI } from '../store/ui';
import { occurrencesBetween, occTime } from '../logic/schedule';
import { dayLabel, fmtTime } from '../logic/format';
import { Avatar } from '../components/Avatar';
import { TypeIcon } from '../components/TypeIcon';
import { addDays, startOfDay } from 'date-fns';

export function Family() {
  const profile = useAccount((s) => s.profile);
  const signedIn = useAccount((s) => s.signedIn);
  const { families, members, status, error, lastSync } = useCloud();
  const items = useData((s) => s.items);
  const ui = useUI();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const cloud = signedIn && profile?.mode === 'cloud';

  const run = async (f: () => Promise<string | null>, ok: string) => {
    setBusy(true);
    setMsg('');
    const err = await f();
    setBusy(false);
    setMsg(err ?? ok);
  };

  if (!cloud) {
    return (
      <div className="space-y-4">
        <h1 className="text-[28px] font-semibold">Family</h1>
        <section className="card flex flex-col items-center gap-3 p-6 text-center">
          <span className="icon-chip !h-14 !w-14">
            <Users size={26} aria-hidden />
          </span>
          <p className="text-[17px] font-medium">Ibahagi ang schedule sa pamilya</p>
          <p className="text-muted">
            Isang listahan para sa buong bahay: “Paalala kay Ben, bayad tubig bukas”. Kailangan ng cloud account para dito.
          </p>
          <button className="btn-primary" onClick={() => ui.set({ tab: 'account' })}>
            <Cloud size={17} /> {cloudEnabled() ? 'Log in with a cloud account' : 'Set up cloud'}
          </button>
        </section>
      </div>
    );
  }

  const now = new Date();
  const shared = occurrencesBetween(items.filter((i) => i.familyId), startOfDay(now), addDays(now, 7))
    .filter((o) => !o.done)
    .slice(0, 12);

  return (
    <div className="space-y-4 pb-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold">Family</h1>
          <p className="flex items-center gap-1.5 text-[13px] text-muted">
            {status === 'error' ? <AlertCircle size={14} className="text-now" aria-hidden /> : <CheckCircle2 size={14} className="text-task-ink" aria-hidden />}
            {status === 'syncing' ? 'Syncing…' : status === 'error' ? `Sync problem: ${error}` : lastSync ? `Synced ${fmtTime(new Date(lastSync))}` : 'Not synced yet'}
          </p>
        </div>
        <button className="btn-soft" onClick={() => syncNow()} disabled={status === 'syncing'} aria-label="Sync now">
          <RefreshCw size={16} className={status === 'syncing' ? 'animate-spin' : ''} /> Sync
        </button>
      </header>

      {families.map((f) => (
        <section key={f.id} className="card space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[19px] font-semibold">{f.name}</h2>
            <button
              className="btn-ghost !min-h-[36px] text-[13px] text-muted"
              onClick={() => ui.set({ confirm: { text: `Umalis sa ${f.name}?`, onYes: () => run(() => leaveFamily(f.id), 'Umalis ka na.') } })}
            >
              <LogOut size={15} /> Leave
            </button>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-surface2 p-3">
            <div className="flex-1">
              <p className="eyebrow">Invite code</p>
              <p className="text-[24px] font-semibold tracking-[0.3em] tabular">{f.code}</p>
            </div>
            <button className="btn-soft !px-3" aria-label="Copy code" onClick={() => navigator.clipboard?.writeText(f.code).then(() => ui.showToast('Copied.'))}>
              <Copy size={16} />
            </button>
            {'share' in navigator && (
              <button
                className="btn-primary !px-3"
                aria-label="Share invite"
                onClick={() => navigator.share({ title: 'Paalala family', text: `Sali ka sa "${f.name}" sa Paalala! Code: ${f.code}` }).catch(() => {})}
              >
                <Share2 size={16} />
              </button>
            )}
          </div>
          <ul className="flex flex-wrap gap-3">
            {(members[f.id] ?? []).map((m) => (
              <li key={m.userId} className="flex items-center gap-2 rounded-pill bg-surface2 py-1 pl-1 pr-3">
                <Avatar name={m.name} photo={m.avatar} size={32} />
                <span className="text-[14px] font-medium">{m.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {families.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-2 text-[17px] font-medium">Shared this week</h2>
          {!shared.length && <p className="text-[14px] text-muted">Wala pa. Say “Paalala kay {members[families[0].id]?.find((m) => m.userId !== profile?.userId)?.name.split(' ')[0] ?? 'Ben'}, bayad tubig bukas 9am”.</p>}
          <ul className="divide-y divide-line">
            {shared.map((o) => (
              <li key={o.key}>
                <button className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left" onClick={() => ui.set({ sheetItem: { id: o.item.id, day: o.key.split('@')[1] } })}>
                  <TypeIcon type={o.item.type} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{o.item.title}</span>
                    <span className="text-[13px] text-muted">
                      {dayLabel(o.date, now)}
                      {!o.allDay && ` · ${fmtTime(occTime(o))}`}
                      {o.item.assignee && ` · para kay ${o.item.assignee}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-[17px] font-medium">
          <UserPlus size={18} className="text-primary" aria-hidden /> {families.length ? 'Another family' : 'Start or join a family'}
        </h2>
        <div className="flex gap-2">
          <input aria-label="Family name" className="field" placeholder="Pangalan, hal. Pamilya Santos" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn-primary shrink-0" disabled={busy || !name.trim()} onClick={() => run(() => createFamily(name), 'Nagawa na! I-share ang code.').then(() => setName(''))}>
            Create
          </button>
        </div>
        <div className="flex gap-2">
          <input aria-label="Invite code" className="field uppercase tracking-[0.2em]" placeholder="CODE" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn-soft shrink-0" disabled={busy || code.trim().length < 4} onClick={() => run(() => joinFamily(code), 'Sumali ka na!').then(() => setCode(''))}>
            Join
          </button>
        </div>
        {msg && <p className="text-[14px] text-muted" role="status">{msg}</p>}
      </section>
    </div>
  );
}
