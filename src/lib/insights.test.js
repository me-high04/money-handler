import { describe, it, expect } from 'vitest';
import { spendPerDay, lastWeek, weekSummary, subscriptions, monthCalendar, whatIf } from './insights.js';
import { matchShopping } from './receipt.js';

describe('cât pot cheltui azi', () => {
  const now = new Date(2026, 11, 3); // 3 dec, 29 zile rămase cu azi
  it('scade recurentele care mai vin și împarte la zilele rămase', () => {
    const r = spendPerDay({ balance: 3000, rules: [{ active: true, type: 'expense', amount: 100, day_of_month: 15 }, { active: true, type: 'expense', amount: 1500, day_of_month: 1 }], now });
    expect(r).toMatchObject({ daysLeft: 29, reserved: 100, perDay: 100, over: false });
  });
  it('depășit', () => { expect(spendPerDay({ balance: -20, rules: [], now }).over).toBe(true); });
});

describe('săptămâna trecută', () => {
  const now = new Date(2026, 11, 3); // joi → săptămâna trecută: 23–29 nov
  it('intervalul luni–duminică', () => expect(lastWeek(now)).toEqual({ from: '2026-11-23', to: '2026-11-29' }));
  it('total, top categorie, comparație cu media', () => {
    const tx = [
      { type: 'expense', amount: 100, occurred_on: '2026-11-24', category_id: 'a' },
      { type: 'expense', amount: 50, occurred_on: '2026-11-28', category_id: 'b' },
      { type: 'expense', amount: 800, occurred_on: '2026-11-10', category_id: 'a' },
      { type: 'expense', amount: 999, occurred_on: '2026-12-01', category_id: 'a' }
    ];
    const w = weekSummary(tx, (id) => ({ a: 'Alcool', b: 'Mâncare' }[id]), now);
    expect(w).toMatchObject({ total: 150, count: 2, top: { name: 'Alcool', total: 100 }, avg: 100, diffPct: 50 });
  });
});

describe('abonamente', () => {
  it('cost pe an și scumpiri', () => {
    const s = subscriptions([{ id: 'n', name: 'Netflix', active: true, type: 'expense', amount: 59 }, { id: 's', name: 'Salariu', active: true, type: 'income', amount: 5000 }],
      [{ type: 'expense', amount: 55, note: 'Netflix', occurred_on: '2026-10-15' }, { type: 'expense', amount: 59, note: 'Netflix', occurred_on: '2026-12-15' }]);
    expect(s.yearly).toBe(708);
    expect(s.list[0].rise).toMatchObject({ from: 55, to: 59 });
  });
});

describe('calendar', () => {
  it('decembrie 2026 începe marți și adună pe zile', () => {
    const c = monthCalendar('2026-12-01', [{ type: 'expense', amount: 10, occurred_on: '2026-12-02' }, { type: 'expense', amount: 5, occurred_on: '2026-12-02' }, { type: 'income', amount: 99, occurred_on: '2026-12-02' }]);
    expect(c).toMatchObject({ days: 31, offset: 1 });
    expect(c.totals[1]).toBe(15);
  });
});

describe('ce-ar fi dacă', () => {
  it('banii tăiați aduc obiectivul mai aproape', () => {
    const now = new Date(2026, 11, 1);
    const r = whatIf({ goals: [{ id: 'g', name: 'Vacanță', target_amount: 3000, saved: 0, deadline: null, priority: 3 }], free: 300, avg: 600, pct: 50, now });
    expect(r.extra).toBe(300);
    expect(r.rows[0].monthsSooner).toBe(5); // 10 luni → 5 luni
  });
});

describe('lista de cumpărături ↔ bon', () => {
  it('bifează ce e pe bon', () => {
    const items = [{ id: 1, text: 'Lapte' }, { id: 2, text: 'Roșii cherry' }, { id: 3, text: 'Detergent vase' }, { id: 4, text: 'Baterii' }];
    const hit = matchShopping(items, ['LAPTE ZUZU 1.5% 1L', 'ROSII CHERRY 250G', 'DETERGENT VASE FAIRY', 'PAINE TOAST']);
    expect(hit.map((i) => i.id)).toEqual([1, 2, 3]);
  });
});
