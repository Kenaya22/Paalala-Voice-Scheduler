import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Budget, Expense, Item } from '../types';
import { getCloud } from '../auth/cloud';
import { useAccount } from '../auth/account';
import { useData } from '../store/store';
import { mergeBudgets, mergeById, mergeTombstones, type Tombstone } from './merge';

export interface Family {
  id: string;
  name: string;
  code: string;
}
export interface Member {
  userId: string;
  name: string;
  avatar?: string;
}

interface CloudState {
  families: Family[];
  members: Record<string, Member[]>;
  /** ids of items that live in a family list */
  familyItemIds: string[];
  lastFamilyPull: string;
  lastFamilyPush: string;
  lastSync: string;
  status: 'off' | 'syncing' | 'ok' | 'error';
  error: string;
  set: (p: Partial<CloudState>) => void;
}

export const useCloud = create<CloudState>()(
  persist(
    (set) => ({
      families: [],
      members: {},
      familyItemIds: [],
      lastFamilyPull: '1970-01-01T00:00:00Z',
      lastFamilyPush: '1970-01-01T00:00:00Z',
      lastSync: '',
      status: 'off',
      error: '',
      set: (p) => set(p)
    }),
    { name: 'paalala:cloud-state', storage: createJSONStorage(() => localStorage), partialize: ({ set: _s, status: _st, error: _e, ...rest }) => rest }
  )
);

export function resetCloudState() {
  useCloud.getState().set({ families: [], members: {}, familyItemIds: [], lastFamilyPull: '1970-01-01T00:00:00Z', lastFamilyPush: '1970-01-01T00:00:00Z', lastSync: '' });
}

const signedInCloud = () => {
  const a = useAccount.getState();
  return a.signedIn && a.profile?.mode === 'cloud' && a.profile.userId ? a.profile.userId : null;
};

interface Blob {
  v: number;
  items: Item[];
  expenses: Expense[];
  budgets: Budget[];
  deleted: Tombstone[];
}

let running: Promise<void> | null = null;

/** Pull, merge and push. Safe to call often; calls overlap into one. */
export function syncNow(): Promise<void> {
  if (!signedInCloud()) {
    useCloud.getState().set({ status: 'off' });
    return Promise.resolve();
  }
  if (running) return running;
  running = doSync().finally(() => (running = null));
  return running;
}

async function doSync() {
  const uid = signedInCloud();
  const sb = await getCloud();
  if (!uid || !sb) return;
  const cs = useCloud.getState();
  cs.set({ status: 'syncing', error: '' });
  try {
    // ── personal data ──
    const { data: row, error } = await sb.from('user_data').select('data').eq('user_id', uid).maybeSingle();
    if (error) throw error;
    const remote = (row?.data ?? { v: 2, items: [], expenses: [], budgets: [], deleted: [] }) as Blob;
    const local = useData.getState();
    const deleted = mergeTombstones(local.deleted, remote.deleted ?? []);
    const familyIds = new Set(cs.familyItemIds);
    const personalLocal = local.items.filter((i) => !i.familyId && !familyIds.has(i.id));
    const familyLocal = local.items.filter((i) => i.familyId || familyIds.has(i.id));
    const items = mergeById(personalLocal, remote.items ?? [], deleted);
    const expenses = mergeById(local.expenses, remote.expenses ?? [], deleted);
    const deadBudgets = new Set(deleted.filter((d) => d.id.startsWith('budget:')).map((d) => d.id.slice(7)));
    const budgets = mergeBudgets(local.budgets, remote.budgets ?? []).filter((b) => !deadBudgets.has(`${b.category}|${b.period}`) || local.budgets.includes(b));
    const blob: Blob = { v: 2, items, expenses, budgets, deleted };
    useData.getState().replaceAll({ items: [...items, ...familyLocal], expenses, budgets, deleted });
    const { error: upErr } = await sb.from('user_data').upsert({ user_id: uid, data: blob, updated_at: new Date().toISOString() });
    if (upErr) throw upErr;

    // ── families ──
    await syncFamilies(uid);
    useCloud.getState().set({ status: 'ok', lastSync: new Date().toISOString() });
  } catch (e) {
    useCloud.getState().set({ status: 'error', error: (e as Error).message ?? String(e) });
  }
}

async function syncFamilies(uid: string) {
  const sb = (await getCloud())!;
  // remember when this pass started: edits made while it runs are pushed next time
  const started = new Date().toISOString();
  const cs = useCloud.getState();
  const { data: mine, error } = await sb.from('family_members').select('family_id, families(id, name, code)').eq('user_id', uid);
  if (error) throw error;
  const families: Family[] = (mine ?? [])
    .map((r) => r.families as unknown as Family | null)
    .filter((f): f is Family => !!f);
  const ids = families.map((f) => f.id);
  const members: Record<string, Member[]> = {};
  if (ids.length) {
    const { data: mem } = await sb.from('family_members').select('family_id, user_id').in('family_id', ids);
    const userIds = [...new Set((mem ?? []).map((m) => m.user_id as string))];
    const { data: profs } = userIds.length ? await sb.from('profiles').select('id, name, avatar').in('id', userIds) : { data: [] };
    const pmap = new Map((profs ?? []).map((p) => [p.id as string, p]));
    for (const m of mem ?? []) {
      const p = pmap.get(m.user_id as string);
      (members[m.family_id as string] ??= []).push({ userId: m.user_id as string, name: (p?.name as string) ?? 'Member', avatar: (p?.avatar as string) ?? undefined });
    }
  }

  let known = new Set(cs.familyItemIds);
  const data = useData.getState();
  let items = data.items;
  // pull shared items changed since last time
  const pullFrom = cs.lastFamilyPull;
  let newestPulled = pullFrom;
  if (ids.length) {
    const { data: rows, error: e2 } = await sb.from('family_items').select('id, family_id, data, deleted, updated_at').in('family_id', ids).gt('updated_at', pullFrom);
    if (e2) throw e2;
    for (const r of rows ?? []) {
      const id = r.id as string;
      if ((r.updated_at as string) > newestPulled) newestPulled = r.updated_at as string;
      known.add(id);
      const remoteItem = { ...(r.data as Item), id, familyId: r.family_id as string };
      const cur = items.find((i) => i.id === id);
      if (r.deleted) {
        if (cur && (cur.updatedAt ?? '') <= (r.updated_at as string)) items = items.filter((i) => i.id !== id);
        continue;
      }
      if (!cur || (cur.updatedAt ?? '') < (remoteItem.updatedAt ?? r.updated_at)) items = cur ? items.map((i) => (i.id === id ? remoteItem : i)) : [...items, remoteItem];
    }
  }
  // drop items of families we left
  items = items.filter((i) => !i.familyId || ids.includes(i.familyId));

  // push local shared changes
  const pushFrom = cs.lastFamilyPush;
  const now = new Date().toISOString();
  // >= so an edit in the same millisecond as the last pass is not missed (re-sending is harmless)
  const changed = items.filter((i) => i.familyId && ids.includes(i.familyId) && (i.updatedAt ?? i.createdAt) >= pushFrom);
  const removed = data.deleted.filter((t) => t.at >= pushFrom && known.has(t.id));
  if (changed.length) {
    const { error: e3 } = await sb
      .from('family_items')
      .upsert(changed.map((i) => ({ id: i.id, family_id: i.familyId!, data: i, deleted: false, updated_by: uid, updated_at: i.updatedAt ?? now })));
    if (e3) throw e3;
    changed.forEach((i) => known.add(i.id));
  }
  for (const t of removed) {
    await sb.from('family_items').update({ deleted: true, updated_by: uid, updated_at: t.at }).eq('id', t.id);
  }
  known = new Set([...known].filter((id) => items.some((i) => i.id === id) || data.deleted.some((t) => t.id === id)));

  if (items !== data.items) useData.getState().replaceAll({ items });
  cs.set({ families, members, familyItemIds: [...known], lastFamilyPull: newestPulled, lastFamilyPush: started });
}

export async function createFamily(name: string): Promise<string | null> {
  const sb = await getCloud();
  if (!sb || !signedInCloud()) return 'Kailangan ng cloud account para sa family.';
  const { error } = await sb.rpc('create_family', { family_name: name.trim() || 'Pamilya' });
  if (error) return error.message;
  await syncNow();
  return null;
}

export async function joinFamily(code: string): Promise<string | null> {
  const sb = await getCloud();
  if (!sb || !signedInCloud()) return 'Kailangan ng cloud account para sa family.';
  const { error } = await sb.rpc('join_family', { invite: code.trim() });
  if (error) return error.message;
  useCloud.getState().set({ lastFamilyPull: '1970-01-01T00:00:00Z' });
  await syncNow();
  return null;
}

export async function leaveFamily(familyId: string): Promise<string | null> {
  const sb = await getCloud();
  const uid = signedInCloud();
  if (!sb || !uid) return 'Not signed in.';
  const { error } = await sb.from('family_members').delete().eq('family_id', familyId).eq('user_id', uid);
  if (error) return error.message;
  await syncNow();
  return null;
}

/** Match a spoken name ("Ben") to a family member, case-insensitive, first name ok. */
export function findMember(name: string): { familyId: string; member: Member } | undefined {
  const { members } = useCloud.getState();
  const n = name.trim().toLowerCase();
  for (const [familyId, list] of Object.entries(members)) {
    const m = list.find((x) => x.name.toLowerCase() === n || x.name.toLowerCase().split(' ')[0] === n);
    if (m) return { familyId, member: m };
  }
  return undefined;
}
