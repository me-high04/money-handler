// Calcule pe reguli pentru: cât pot cheltui azi, rezumatul săptămânii, abonamente, calendar, „ce-ar fi dacă”.
import { planGoals } from './recommend.js';
import { MONTHS } from './dates.js';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const isSpend = (t) => t.type === 'expense' && !t.paid_from_goal;

/**
 * Cât pot cheltui pe zi până la final de lună.
 * Din ce ți-a rămas scad recurentele (cheltuieli) care încă n-au venit luna asta.
 */
export function spendPerDay({ balance, rules = [], now = new Date() }) {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const today = now.getDate();
  const daysLeft = last - today + 1; // inclusiv azi
  const reserved = rules
    .filter((r) => r.active && r.type === 'expense' && Math.min(r.day_of_month, last) > today)
    .reduce((a, r) => a + Number(r.amount), 0);
  const free = Number(balance) - reserved;
  return { daysLeft, reserved, free, perDay: free > 0 ? Math.floor(free / daysLeft) : 0, over: free <= 0 };
}

/** Luni–duminică ale săptămânii trecute. */
export function lastWeek(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = (d.getDay() + 6) % 7; // 0 = luni
  const mon = new Date(d); mon.setDate(d.getDate() - dow - 7);
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  return { from: iso(mon), to: iso(sun) };
}

/**
 * Rezumatul săptămânii trecute față de media ultimelor 8 săptămâni dinainte.
 * txs: tranzacții din ultimele ~9 săptămâni; topOf(category_id) → numele categoriei principale
 */
export function weekSummary(txs, topOf, now = new Date()) {
  const { from, to } = lastWeek(now);
  const inWeek = txs.filter((t) => isSpend(t) && t.occurred_on >= from && t.occurred_on <= to);
  const total = inWeek.reduce((a, t) => a + Number(t.amount), 0);
  const byCat = new Map();
  for (const t of inWeek) {
    const k = topOf(t.category_id) || 'Necategorizat';
    if (k === 'Economii / Obiective') continue;
    byCat.set(k, (byCat.get(k) || 0) + Number(t.amount));
  }
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
  const start = new Date(`${from}T00:00:00`); start.setDate(start.getDate() - 56);
  const before = txs.filter((t) => isSpend(t) && t.occurred_on >= iso(start) && t.occurred_on < from);
  const weeks = before.length ? 8 : 0;
  const avg = weeks ? before.reduce((a, t) => a + Number(t.amount), 0) / weeks : null;
  const diffPct = avg ? Math.round(((total - avg) / avg) * 100) : null;
  return { from, to, total, count: inWeek.length, top: top ? { name: top[0], total: top[1] } : null, avg, diffPct };
}

/**
 * Abonamente: cost pe an + scumpiri.
 * rules: recurențele active; txs: tranzacții recurente din ultimele luni (pentru prețul de dinainte)
 */
export function subscriptions(rules, txs = []) {
  const active = rules.filter((r) => r.active && r.type === 'expense');
  const list = active.map((r) => {
    const past = txs
      .filter((t) => t.type === 'expense' && (t.recurring_rule_id ? t.recurring_rule_id === r.id : norm(t.note) === norm(r.name)))
      .sort((a, b) => (a.occurred_on < b.occurred_on ? -1 : 1));
    const first = past[0];
    const rise = first && Number(r.amount) > Number(first.amount) ? { from: Number(first.amount), to: Number(r.amount), since: first.occurred_on } : null;
    return { ...r, yearly: Number(r.amount) * 12, rise };
  }).sort((a, b) => b.yearly - a.yearly);
  return { list, yearly: list.reduce((a, r) => a + r.yearly, 0), monthly: list.reduce((a, r) => a + Number(r.amount), 0) };
}
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Calendarul lunii: totalul cheltuit pe fiecare zi + grila luni-duminică. */
export function monthCalendar(month, txs) {
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const totals = Array(days).fill(0);
  const items = Array.from({ length: days }, () => []);
  for (const t of txs) {
    if (!isSpend(t) || !t.occurred_on.startsWith(month.slice(0, 7))) continue;
    const d = Number(t.occurred_on.slice(8, 10)) - 1;
    totals[d] += Number(t.amount);
    items[d].push(t);
  }
  const max = Math.max(1, ...totals);
  return { days, offset, totals, items, max };
}

const WD = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'];
/** În ce zi a săptămânii cheltui cel mai mult (medie pe ultimele ~3 luni). */
export function weekdayPattern(txs) {
  const sums = Array(7).fill(0); const daysSeen = Array.from({ length: 7 }, () => new Set());
  for (const t of txs) {
    if (!isSpend(t)) continue;
    const wd = (new Date(`${t.occurred_on}T00:00:00`).getDay() + 6) % 7;
    sums[wd] += Number(t.amount); daysSeen[wd].add(t.occurred_on);
  }
  const avgs = sums.map((s, i) => (daysSeen[i].size ? s / daysSeen[i].size : 0));
  const best = avgs.indexOf(Math.max(...avgs));
  const overall = avgs.filter(Boolean).reduce((a, b) => a + b, 0) / (avgs.filter(Boolean).length || 1);
  return { avgs, top: avgs[best] ? { day: WD[best], avg: avgs[best], vsAvgPct: overall ? Math.round(((avgs[best] - overall) / overall) * 100) : null } : null };
}

/** Media lunară pe categorie (ultimele 3 luni încheiate). txs: ultimele 3 luni; topOf → nume categorie principală */
export function categoryMonthlyAvg(txs, topOf, months = 3) {
  const acc = new Map();
  for (const t of txs) {
    if (!isSpend(t)) continue;
    const k = topOf(t.category_id);
    if (!k || k === 'Economii / Obiective') continue;
    acc.set(k, (acc.get(k) || 0) + Number(t.amount));
  }
  return [...acc.entries()].map(([name, total]) => ({ name, avg: Math.round(total / months) })).sort((a, b) => b.avg - a.avg);
}

const monthIndex = (label) => {
  if (!label) return null;
  const [mn, y] = label.split(' ');
  return Number(y) * 12 + MONTHS.indexOf(mn);
};
/**
 * „Ce-ar fi dacă” tai X% dintr-o categorie: cu cât crește banul liber și când ajungi la fiecare obiectiv.
 */
export function whatIf({ goals, free, avg, pct, now = new Date() }) {
  const extra = Math.round((avg * pct) / 100);
  const before = planGoals(goals, free ?? 0, now);
  const after = planGoals(goals, (free ?? 0) + extra, now);
  const rows = goals.map((g) => {
    const a = before[g.id], b = after[g.id];
    const ia = monthIndex(a?.realistic), ib = monthIndex(b?.realistic);
    return { id: g.id, name: g.name, before: a?.realistic || (a?.status === 'atins' ? 'strâns' : '—'), after: b?.realistic || (b?.status === 'atins' ? 'strâns' : '—'), monthsSooner: ia != null && ib != null ? ia - ib : null, fixed: a?.status === 'nu_incape' && b?.status !== 'nu_incape' };
  });
  return { extra, yearly: extra * 12, rows };
}
