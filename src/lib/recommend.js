// Recomandări pe reguli, fără AI.
import { monthsUntil, MONTHS } from './dates.js';

/**
 * Bani liberi pe lună = media pe ultimele (max) 3 luni încheiate:
 * venituri − cheltuieli, fără banii puși deoparte (economiile nu sunt „consum”).
 * summaries: [{month, income, expenses, savings}]
 */
export function freeMonthly(summaries, currentMonth) {
  const past = summaries
    .filter((s) => s.month < currentMonth)
    .sort((a, b) => (a.month < b.month ? 1 : -1))
    .slice(0, 3);
  if (!past.length) return null;
  const vals = past.map((s) => Number(s.income) - Number(s.expenses)); // economiile nu sunt cheltuieli: banii liberi = încasat − cheltuit
  return Math.max(0, Math.round(vals.reduce((a, b) => a + b, 0) / vals.length));
}

const addMonthsLabel = (from, n) => {
  const d = new Date(from.getFullYear(), from.getMonth() + n, 1);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/**
 * Împarte banii liberi între obiective: întâi cele cu termen apropiat, apoi după prioritate.
 * goals: [{id, name, target_amount, saved, deadline, priority}]
 * Întoarce pentru fiecare: needed (lei/lună), allocated, status ('ok'|'nu_incape'|'fara_bani'|'atins'), realistic (luna estimată)
 */
export function planGoals(goals, free, now = new Date()) {
  const order = [...goals].sort((a, b) => {
    if (a.deadline && b.deadline) return a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : a.priority - b.priority;
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return a.priority - b.priority;
  });
  let left = free ?? 0;
  const out = {};
  for (const g of order) {
    const remaining = Math.max(0, Number(g.target_amount) - Number(g.saved));
    if (remaining === 0) {
      out[g.id] = { needed: 0, allocated: 0, remaining, status: 'atins', realistic: null };
      continue;
    }
    const months = g.deadline ? monthsUntil(g.deadline, now) : null;
    const needed = months ? Math.ceil(remaining / months) : null;
    const allocated = Math.min(needed ?? left, left);
    left -= allocated;
    let status = 'ok';
    let realistic = null;
    if (allocated <= 0) status = 'fara_bani';
    else if (needed && allocated < needed) status = 'nu_incape';
    if (allocated > 0) realistic = addMonthsLabel(now, Math.ceil(remaining / allocated));
    out[g.id] = { needed, allocated, remaining, status, realistic, months };
  }
  return out;
}

/**
 * „Ce s-a schimbat” față de luna trecută, pe categorii principale de cheltuieli.
 * now/prev: [{category, total}]
 */
export function changes(now, prev) {
  const p = new Map(prev.map((x) => [x.category, Number(x.total)]));
  const n = new Map(now.map((x) => [x.category, Number(x.total)]));
  const names = new Set([...p.keys(), ...n.keys()]);
  const list = [...names]
    .filter((c) => c !== 'Economii / Obiective')
    .map((c) => ({ category: c, now: n.get(c) || 0, prev: p.get(c) || 0 }))
    .map((x) => ({ ...x, diff: x.now - x.prev, pct: x.prev > 0 ? Math.round(((x.now - x.prev) / x.prev) * 100) : null }));
  const ups = list.filter((x) => x.diff >= 50).sort((a, b) => b.diff - a.diff);
  const downs = list.filter((x) => x.diff <= -50).sort((a, b) => a.diff - b.diff);
  return { list, up: ups[0] || null, down: downs[0] || null };
}

/** Un singur sfat pe lună, din datele de mai sus. */
export function monthlyTip({ change, goals, plan }) {
  const blocked = goals.find((g) => plan[g.id]?.status === 'nu_incape');
  if (change.up && blocked) {
    const cut = Math.min(Math.round(change.up.diff / 10) * 10, plan[blocked.id].needed - plan[blocked.id].allocated);
    return {
      title: `${change.up.category} a urcat cu ${Math.round(change.up.diff)} lei față de luna trecută.`,
      body: `Dacă tai ${cut} lei de aici, se apropie „${blocked.name}”.`
    };
  }
  if (change.up) {
    return {
      title: `${change.up.category} a urcat cu ${Math.round(change.up.diff)} lei față de luna trecută.`,
      body: 'Uită-te în Tranzacții pe ce s-au dus.'
    };
  }
  if (blocked) {
    return {
      title: `„${blocked.name}” nu încape până la termen.`,
      body: `Realist: ${plan[blocked.id].realistic}. Sau mută termenul.`
    };
  }
  if (change.down) {
    return { title: `${change.down.category} a scăzut cu ${Math.round(-change.down.diff)} lei.`, body: 'Bine! Ține-o tot așa.' };
  }
  return { title: 'Totul e în grafic.', body: 'Adaugă cheltuielile pe măsură ce apar și îți spun la final de lună ce se vede.' };
}
