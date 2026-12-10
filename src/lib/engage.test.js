import { describe, it, expect } from 'vitest';
import { weekStart, budgetProgress, challengeOptions, challengeProgress, weeklyScore } from './engage.js';

const cats = [
  { id: 'man', name: 'Mâncare', kind: 'expense', parent_id: null },
  { id: 'liv', name: 'Livrări', kind: 'expense', parent_id: 'man' },
  { id: 'caf', name: 'Cafea', kind: 'expense', parent_id: 'man' },
  { id: 'eco', name: 'Economii / Obiective', kind: 'expense', parent_id: null, is_savings: true }
];
const byId = new Map(cats.map((c) => [c.id, c]));
const T = (d, amount, category_id, type = 'expense') => ({ occurred_on: d, amount, category_id, type, paid_from_goal: false });
const now = new Date('2026-12-10T12:00:00'); // joi

describe('engage', () => {
  it('week starts on Monday', () => {
    expect(weekStart(now)).toBe('2026-12-07');
    expect(weekStart(now, -1)).toBe('2026-11-30');
  });
  it('budget progress sums subcategories, ignores savings', () => {
    const b = budgetProgress([{ category_id: 'man', amount: 100 }], [T('2026-12-02', 50, 'liv'), T('2026-12-03', 35, 'caf'), T('2026-12-03', 500, 'eco')], byId, '2026-12-01');
    expect(b[0].spent).toBe(85);
    expect(b[0].level).toBe('warn');
  });
  it('suggests a challenge from frequent delivery spending', () => {
    const txs = Array.from({ length: 8 }, (_, i) => T(`2026-11-${String(2 + i * 3).padStart(2, '0')}`, 60, 'liv'));
    const opts = challengeOptions(txs, cats, byId, now);
    expect(opts[0].category_id).toBe('liv');
    expect(opts.at(-1).category_id).toBe(null);
  });
  it('challenge progress: spend and no-spend days', () => {
    const ch = { week_start: '2026-12-07', category_id: 'man', target: 50, baseline: 120 };
    const p = challengeProgress(ch, [T('2026-12-08', 30, 'liv')], cats, byId, new Date('2026-12-14T10:00:00'));
    expect(p.won).toBe(true); expect(p.saved).toBe(90);
    const d = challengeProgress({ week_start: '2026-12-07', category_id: null, target: 3 }, [T('2026-12-08', 30, 'liv')], cats, byId, new Date('2026-12-09T10:00:00'));
    expect(d.value).toBe(2);
  });
  it('weekly score adds up to 100 max', () => {
    const s = weeklyScore({ txs: [T('2026-12-08', 10, 'caf'), T('2026-12-08', 100, 'eco')], budgets: [{ category_id: 'man', amount: 1000 }], categories: cats, byId, start: '2026-12-07', challenge: null });
    expect(s.score).toBe(80);
    expect(s.parts).toHaveLength(4);
  });
});
