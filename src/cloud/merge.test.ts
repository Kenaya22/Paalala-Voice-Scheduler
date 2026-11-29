import { describe, expect, it } from 'vitest';
import { mergeBudgets, mergeById, mergeTombstones } from './merge';

const it_ = (id: string, updatedAt: string, title = id) => ({ id, updatedAt, title });

describe('sync merge', () => {
  it('keeps items from both devices', () => {
    const m = mergeById([it_('a', '2026-12-01')], [it_('b', '2026-12-01')]);
    expect(m.map((x) => x.id).sort()).toEqual(['a', 'b']);
  });
  it('newest edit wins', () => {
    const m = mergeById([it_('a', '2026-12-01T10:00', 'old')], [it_('a', '2026-12-01T11:00', 'new')]);
    expect(m[0].title).toBe('new');
    const m2 = mergeById([it_('a', '2026-12-01T12:00', 'mine')], [it_('a', '2026-12-01T11:00', 'theirs')]);
    expect(m2[0].title).toBe('mine');
  });
  it('deleted stays deleted, unless edited after deleting', () => {
    const tomb = [{ id: 'a', at: '2026-12-01T12:00' }];
    expect(mergeById([], [it_('a', '2026-12-01T11:00')], tomb)).toEqual([]);
    expect(mergeById([], [it_('a', '2026-12-01T13:00')], tomb)).toHaveLength(1);
  });
  it('tombstones merge and expire', () => {
    const now = new Date('2026-12-01T00:00:00Z');
    const t = mergeTombstones([{ id: 'a', at: '2026-11-30T00:00:00Z' }, { id: 'old', at: '2026-01-01T00:00:00Z' }], [{ id: 'a', at: '2026-11-30T05:00:00Z' }], now);
    expect(t).toEqual([{ id: 'a', at: '2026-11-30T05:00:00Z' }]);
  });
  it('budgets merge by category and period', () => {
    const m = mergeBudgets(
      [{ category: 'food', period: 'month', amount: 5000, updatedAt: '2026-12-02' }],
      [{ category: 'food', period: 'month', amount: 4000, updatedAt: '2026-12-01' }, { category: 'all', period: 'month', amount: 20000, updatedAt: '2026-12-01' }]
    );
    expect(m.find((b) => b.category === 'food')!.amount).toBe(5000);
    expect(m).toHaveLength(2);
  });
});
