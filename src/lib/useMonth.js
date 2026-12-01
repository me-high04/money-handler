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

    const byCat = (m) => {
      const acc = new Map();
      for (const t of totals.filter((x) => x.month === m && x.type === 'expense')) {
        acc.set(t.category, (acc.get(t.category) || 0) + Number(t.total));
      }
      return [...acc.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
    };
    const catsNow = byCat(month);
    const catsPrev = byCat(prev);

    const goals = goalsAll.filter((g) => g.status === 'active');
    const free = freeMonthly(sums, month);
    const plan = planGoals(goals, free);
    const change = changes(catsNow, catsPrev);
    const tip = monthlyTip({ change, goals, plan });

    return { loading, error, cur, last, six, catsNow, catsPrev, goals, goalsAll, free, plan, change, tip, totals };
  }, [data, loading, error, month, prev, from]);
}
