/** Things that sync: each has an id and (ideally) an updatedAt. */
export interface Syncable {
  id: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface Tombstone {
  id: string;
  at: string;
}

const stamp = (x: Syncable) => x.updatedAt ?? x.createdAt ?? '';

/**
 * Merge two copies of a list: newest edit of each id wins, and anything
 * deleted (tombstone newer than the item) stays deleted.
 */
export function mergeById<T extends Syncable>(local: T[], remote: T[], tombstones: Tombstone[] = []): T[] {
  const byId = new Map<string, T>();
  for (const r of remote) byId.set(r.id, r);
  for (const l of local) {
    const r = byId.get(l.id);
    if (!r || stamp(l) >= stamp(r)) byId.set(l.id, l);
  }
  const dead = new Map(tombstones.map((t) => [t.id, t.at]));
  return [...byId.values()].filter((x) => {
    const t = dead.get(x.id);
    return !t || stamp(x) > t;
  });
}

/** Keep the newest tombstone per id, and forget ones older than 60 days. */
export function mergeTombstones(a: Tombstone[], b: Tombstone[], now = new Date()): Tombstone[] {
  const m = new Map<string, string>();
  for (const t of [...a, ...b]) if (!m.has(t.id) || m.get(t.id)! < t.at) m.set(t.id, t.at);
  const cutoff = new Date(now.getTime() - 60 * 864e5).toISOString();
  return [...m.entries()].filter(([, at]) => at >= cutoff).map(([id, at]) => ({ id, at }));
}

export interface BudgetLike {
  category: string;
  period: string;
  updatedAt?: string;
}

export function mergeBudgets<T extends BudgetLike>(local: T[], remote: T[]): T[] {
  const key = (b: T) => `${b.category}|${b.period}`;
  const m = new Map<string, T>();
  for (const r of remote) m.set(key(r), r);
  for (const l of local) {
    const r = m.get(key(l));
    if (!r || (l.updatedAt ?? '') >= (r.updatedAt ?? '')) m.set(key(l), l);
  }
  return [...m.values()];
}
