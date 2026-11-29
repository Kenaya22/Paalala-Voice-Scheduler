import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '../types';

// ── a tiny in-memory stand-in for the Supabase tables used by sync ─────────
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
let currentUser = 'u1';

function table(name: string) {
  db[name] ??= [];
  const filters: ((r: Row) => boolean)[] = [];
  let mode: 'select' | 'update' | 'delete' = 'select';
  let patch: Row = {};
  let joinFamilies = false;
  const rows = () => db[name].filter((r) => filters.every((f) => f(r)));
  const result = () => {
    if (mode === 'update') {
      rows().forEach((r) => Object.assign(r, patch));
      return { data: null, error: null };
    }
    if (mode === 'delete') {
      const keep = db[name].filter((r) => !filters.every((f) => f(r)));
      db[name] = keep;
      return { data: null, error: null };
    }
    let out = rows().map((r) => ({ ...r }));
    if (joinFamilies) out = out.map((r) => ({ ...r, families: db.families.find((f) => f.id === r.family_id) ?? null }));
    return { data: out, error: null };
  };
  const q = {
    select(cols?: string) {
      if (cols?.includes('families(')) joinFamilies = true;
      return q;
    },
    eq(c: string, v: unknown) {
      filters.push((r) => r[c] === v);
      return q;
    },
    in(c: string, v: unknown[]) {
      filters.push((r) => v.includes(r[c]));
      return q;
    },
    gt(c: string, v: string) {
      filters.push((r) => String(r[c]) > v);
      return q;
    },
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    upsert: async (v: Row | Row[]) => {
      const key = name === 'user_data' ? 'user_id' : 'id';
      for (const r of Array.isArray(v) ? v : [v]) {
        const i = db[name].findIndex((x) => x[key] === r[key]);
        if (i >= 0) db[name][i] = { ...db[name][i], ...r };
        else db[name].push({ ...r });
      }
      return { error: null };
    },
    update(p: Row) {
      mode = 'update';
      patch = p;
      return q;
    },
    delete() {
      mode = 'delete';
      return q;
    },
    then(res: (v: unknown) => void) {
      res(result());
    }
  };
  return q;
}

const fakeClient = {
  from: (n: string) => table(n),
  rpc: async (fn: string, args: Row) => {
    db.families ??= [];
    db.family_members ??= [];
    if (fn === 'create_family') {
      const fam = { id: 'fam1', name: args.family_name, code: 'ABC234' };
      db.families.push(fam);
      db.family_members.push({ family_id: 'fam1', user_id: currentUser });
      return { data: fam, error: null };
    }
    if (fn === 'join_family') {
      const fam = db.families.find((f) => f.code === args.invite);
      if (!fam) return { data: null, error: { message: 'no family' } };
      db.family_members.push({ family_id: fam.id, user_id: currentUser });
      return { data: fam, error: null };
    }
    return { data: null, error: null };
  }
};

vi.mock('../auth/cloud', () => ({ getCloud: async () => fakeClient, cloudEnabled: () => true, cloudConfig: () => ({ url: 'x', anonKey: 'y' }) }));

const { useData } = await import('../store/store');
const { useAccount } = await import('../auth/account');
const { useCloud, syncNow, createFamily, joinFamily, resetCloudState } = await import('./sync');

const mk = (id: string, title: string, extra: Partial<Item> = {}): Item => ({
  id, type: 'reminder', title, allDay: true, reminders: [], done: false, source: 'typed', createdAt: '2026-12-01T00:00:00Z', start: '2026-12-02T00:00:00Z', ...extra
});

/** Switch "phones": each device has its own local store. */
const devices: Record<string, { data: unknown; cloud: unknown }> = {};
function useDevice(name: string, user: string) {
  if (devices.current) devices[devices.current as unknown as string] = { data: useData.getState(), cloud: useCloud.getState() } as never;
  const saved = devices[name];
  if (saved) {
    useData.setState(saved.data as never, true);
    useCloud.setState(saved.cloud as never, true);
  } else {
    useData.setState({ items: [], expenses: [], budgets: [], deleted: [], rev: 0 });
    resetCloudState();
  }
  currentUser = user;
  useAccount.setState({ signedIn: true, guest: false, profile: { name: user, email: `${user}@x.co`, mode: 'cloud', userId: user } });
  (devices as Record<string, unknown>).current = name;
}

beforeEach(() => {
  for (const k of Object.keys(db)) delete db[k];
  for (const k of Object.keys(devices)) delete devices[k];
});

describe('cloud sync', () => {
  it('two phones of the same person end up with the same items, and deletes stick', async () => {
    useDevice('phoneA', 'u1');
    useData.getState().addItem(mk('a', 'Bayad renta'));
    await syncNow();
    useDevice('phoneB', 'u1');
    useData.getState().addItem(mk('b', 'Inom gamot'));
    await syncNow();
    expect(useData.getState().items.map((i) => i.title).sort()).toEqual(['Bayad renta', 'Inom gamot']);
    useData.getState().removeItem('a');
    await syncNow();
    useDevice('phoneA', 'u1');
    await syncNow();
    expect(useData.getState().items.map((i) => i.title)).toEqual(['Inom gamot']);
  });

  it('family items are shared between two people', async () => {
    useDevice('mom', 'u1');
    expect(await createFamily('Pamilya Santos')).toBeNull();
    expect(useCloud.getState().families[0].code).toBe('ABC234');
    useData.getState().addItem(mk('f1', 'Bayad tubig', { familyId: 'fam1', assignee: 'Ben' }));
    useData.getState().addItem(mk('p1', 'Personal ko'));
    await syncNow();

    useDevice('ben', 'u2');
    expect(await joinFamily('ABC234')).toBeNull();
    const titles = useData.getState().items.map((i) => i.title);
    expect(titles).toContain('Bayad tubig');
    expect(titles).not.toContain('Personal ko');

    // Ben marks it done → mom sees it done
    useData.getState().toggleDone('f1');
    await syncNow();
    useDevice('mom', 'u1');
    await syncNow();
    expect(useData.getState().items.find((i) => i.id === 'f1')!.done).toBe(true);

    // mom deletes it → gone for Ben too
    useData.getState().removeItem('f1');
    await syncNow();
    useDevice('ben', 'u2');
    await syncNow();
    expect(useData.getState().items.find((i) => i.id === 'f1')).toBeUndefined();
  });
});
