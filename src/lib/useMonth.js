import { useMemo } from 'react';
import { api } from './api.js';
import { addMonths } from './dates.js';
import { useLoad } from '../context.jsx';
import { freeMonthly, planGoals, changes, monthlyTip } from './recommend.js';

// Tot ce trebuie pentru Acasă / Obiective / Raport, pentru o lună dată.
export function useMonth(month) {
  const prev = addMonths(month, -1);
  const from = addMonths(month, -5);
  const { data, loading, error } = useLoad(
    () => Promise.all([api.summaries(from), api.categoryTotals([month, prev]), api.goals()]),
    [month]
  );

  return useMemo(() => {
    if (!data) return { loading, error };
    const [sums, totals, goalsAll] = data;
    const empty = { month, income: 0, expenses: 0, savings: 0, balance: 0 };
    const cur = sums.find((s) => s.month === month) || empty;
    const last = sums.find((s) => s.month === prev) || { ...empty, month: prev };
    const six = Array.from({ length: 6 }, (_, i) => addMonths(from, i)).map(
      (m) => sums.find((s) => s.month === m) || { ...empty, month: m }
    );

    const SAV = 'Economii / Obiective'; // economiile nu sunt cheltuieli: au chenarul lor
    const byCat = (m, type = 'expense') => {
      const acc = new Map();
      for (const t of totals.filter((x) => x.month === m && x.type === type && (type !== 'expense' || x.category !== SAV))) {
        acc.set(t.category, (acc.get(t.category) || 0) + Number(t.total));
      }
      return [...acc.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
    };
    const catsNow = byCat(month);
    const catsPrev = byCat(prev);
    // de unde ai încasat (Salariu, Tips, Freelance…)
    const incNow = byCat(month, 'income');
    const incPrev = byCat(prev, 'income');
    const incomeRows = [...new Set([...incNow, ...incPrev].map((c) => c.category))]
      .map((category) => ({ category, now: incNow.find((c) => c.category === category)?.total || 0, prev: incPrev.find((c) => c.category === category)?.total || 0 }))
      .sort((a, b) => b.now - a.now || b.prev - a.prev);

    // Subcategoriile fiecărei categorii (ex. Mâncare → Cafea, Patiserie, Mâncat în oraș)
    const subs = (m) => {
      const acc = new Map();
      for (const t of totals.filter((x) => x.month === m)) {
        const key = `${t.type}|${t.category}|${t.subcategory || ''}`;
        acc.set(key, (acc.get(key) || 0) + Number(t.total));
      }
      return acc;
    };
    const subNow = subs(month);
    const subPrev = subs(prev);
    const subsOf = (category, type = 'expense') => {
      const pre = `${type}|${category}|`;
      const names = new Set();
      for (const k of [...subNow.keys(), ...subPrev.keys()]) if (k.startsWith(pre) && k.length > pre.length) names.add(k.slice(pre.length));
      const hasGeneral = subNow.has(pre) || subPrev.has(pre);
      const rows = [...names].map((n) => ({ name: n, now: subNow.get(pre + n) || 0, prev: subPrev.get(pre + n) || 0 }));
      if (rows.length && hasGeneral) rows.push({ name: 'fără subcategorie', now: subNow.get(pre) || 0, prev: subPrev.get(pre) || 0 });
      return rows.sort((a, b) => b.now - a.now || b.prev - a.prev);
    };

    const goals = goalsAll.filter((g) => g.status === 'active');
    const free = freeMonthly(sums, month);
    const plan = planGoals(goals, free);
    const change = changes(catsNow, catsPrev);
    const tip = monthlyTip({ change, goals, plan });

    return { loading, error, cur, last, six, catsNow, catsPrev, incomeRows, subsOf, goals, goalsAll, free, plan, change, tip, totals };
  }, [data, loading, error, month, prev, from]);
}
