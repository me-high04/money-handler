// Bugete, provocări săptămânale și scorul săptămânii. Funcții pure, testabile.
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const SAV = 'Economii / Obiective';
const isSpend = (t, byId) => t.type === 'expense' && !t.paid_from_goal && !byId?.get(t.category_id)?.is_savings;

export function weekStart(now = new Date(), offset = 0) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return iso(d);
}
export function weekEnd(start) { const d = new Date(`${start}T00:00:00`); d.setDate(d.getDate() + 6); return iso(d); }
export const daysLeftInWeek = (now = new Date()) => 6 - ((now.getDay() + 6) % 7);

// toate id-urile unei categorii (ea + subcategoriile)
export const familyOf = (catId, categories) => new Set([catId, ...categories.filter((c) => c.parent_id === catId).map((c) => c.id)]);
export const topId = (catId, byId) => { const c = byId.get(catId); return c?.parent_id || c?.id || null; };

// ---------- BUGETE ----------
export function budgetProgress(budgets, txs, byId, month) {
  const end = month.slice(0, 7);
  const spent = new Map();
  for (const t of txs) {
    if (!isSpend(t, byId) || !t.occurred_on.startsWith(end)) continue;
    const k = topId(t.category_id, byId);
    if (k) spent.set(k, (spent.get(k) || 0) + Number(t.amount));
  }
  return (budgets || [])
    .filter((b) => Number(b.amount) > 0 && byId.get(b.category_id))
    .map((b) => {
      const s = spent.get(b.category_id) || 0;
      const ratio = s / Number(b.amount);
      return { ...b, name: byId.get(b.category_id).name, spent: s, ratio, level: ratio >= 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok' };
    })
    .sort((a, b) => b.ratio - a.ratio);
}

// ---------- PROVOCĂRI ----------
// Unde s-ar putea economisi ușor: lucruri „de plăcere”, nu chiria
const CANDIDATES = ['Livrări', 'Mâncat în oraș', 'Cafea', 'Patiserie', 'Taxi', 'Ieșiri în oraș', 'La bar', 'La magazin', 'Țigări & tutun', 'Streaming'];
const ALCOHOL = 'Alcool';

export function challengeOptions(txs, categories, byId, now = new Date()) {
  const thisWeek = weekStart(now);
  const from = weekStart(now, -8);
  const sums = new Map();
  for (const t of txs) {
    if (!isSpend(t, byId) || t.occurred_on < from || t.occurred_on >= thisWeek) continue;
    sums.set(t.category_id, (sums.get(t.category_id) || 0) + Number(t.amount));
  }
  const out = [];
  for (const c of categories) {
    if (!CANDIDATES.includes(c.name) || c.kind !== 'expense') continue;
    const avg = (sums.get(c.id) || 0) / 8;
    if (avg < 25) continue;
    const parent = byId.get(c.parent_id)?.name;
    const label = parent === ALCOHOL ? `alcool ${c.name.toLowerCase()}` : c.name.toLowerCase();
    if (avg < 120) out.push({ category_id: c.id, title: `O săptămână fără ${label}`, target: 0, baseline: Math.round(avg) });
    else { const target = Math.max(10, Math.round((avg * 0.5) / 10) * 10); out.push({ category_id: c.id, title: `${c.name} sub ${target} lei săptămâna asta`, target, baseline: Math.round(avg) }); }
  }
  out.sort((a, b) => (b.baseline - b.target) - (a.baseline - a.target));
  out.push({ category_id: null, title: '3 zile fără nicio cheltuială săptămâna asta', target: 3, baseline: 0 });
  return out;
}

export function challengeProgress(ch, txs, categories, byId, now = new Date()) {
  const from = ch.week_start, to = weekEnd(from);
  const todayIso = iso(now);
  const ended = todayIso > to;
  const inWeek = txs.filter((t) => isSpend(t, byId) && t.occurred_on >= from && t.occurred_on <= to);
  if (!ch.category_id) {
    const days = new Set(inWeek.map((t) => t.occurred_on));
    const last = ended ? to : todayIso;
    let free = 0;
    for (let d = new Date(`${from}T00:00:00`); iso(d) <= last; d.setDate(d.getDate() + 1)) if (!days.has(iso(d))) free++;
    const won = free >= ch.target;
    return { kind: 'days', value: free, target: ch.target, ratio: Math.min(1, free / ch.target), ended, won, lost: ended && !won, saved: 0 };
  }
  const fam = familyOf(ch.category_id, categories);
  const spent = inWeek.filter((t) => fam.has(t.category_id)).reduce((a, t) => a + Number(t.amount), 0);
  const lost = spent > ch.target + 0.001;
  const won = ended && !lost;
  return { kind: 'spend', value: spent, target: Number(ch.target), ratio: ch.target > 0 ? spent / ch.target : spent > 0 ? 1 : 0, ended, won, lost, saved: Math.max(0, Math.round(Number(ch.baseline) - spent)) };
}

// provocarea comună: categorie comună cu cele mai mari cheltuieli, ținta = 90% din media săptămânală a casei
export function householdChallengeOption(sharedTxs, sharedIds, byId, now = new Date()) {
  const thisWeek = weekStart(now);
  const from = weekStart(now, -4);
  const sums = new Map();
  for (const t of sharedTxs) {
    if (t.type !== 'expense' || t.occurred_on < from || t.occurred_on >= thisWeek) continue;
    const k = topId(t.category_id, byId) && sharedIds.includes(t.category_id) ? t.category_id : topId(t.category_id, byId);
    sums.set(k, (sums.get(k) || 0) + Number(t.amount));
  }
  const best = [...sums.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!best || best[1] / 4 < 40) return null;
  const avg = best[1] / 4;
  const target = Math.round((avg * 0.9) / 10) * 10;
  return { category_id: best[0], title: `${byId.get(best[0])?.name || 'Comun'} sub ${target} lei împreună`, target, baseline: Math.round(avg) };
}

// ---------- SCORUL SĂPTĂMÂNII (0–100) ----------
export function weeklyScore({ txs, moves = [], budgets = [], challenge = null, categories, byId, start }) {
  const end = weekEnd(start);
  const inWeek = txs.filter((t) => t.occurred_on >= start && t.occurred_on <= end);
  const spendTx = inWeek.filter((t) => isSpend(t, byId));
  const parts = [];

  // 1) bugete (40): fiecare buget are o „porție” pe săptămână
  const active = (budgets || []).filter((b) => Number(b.amount) > 0);
  if (active.length) {
    const daysInMonth = new Date(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0).getDate();
    let okN = 0;
    for (const b of active) {
      const fam = familyOf(b.category_id, categories);
      const s = spendTx.filter((t) => fam.has(t.category_id)).reduce((a, t) => a + Number(t.amount), 0);
      if (s <= (Number(b.amount) * 7) / daysInMonth + 0.01) okN++;
    }
    const pts = Math.round((okN / active.length) * 40);
    parts.push({ key: 'buget', label: 'Bugete respectate', pts, max: 40, hint: `${okN} din ${active.length} bugete în limita săptămânii`, tip: 'Uită-te la categoria care a sărit de buget și pune-ți o provocare pe ea.' });
  } else {
    parts.push({ key: 'buget', label: 'Bugete respectate', pts: 20, max: 40, hint: 'Nu ai bugete încă', tip: 'Pune-ți bugete pe categorii: primești până la 40 de puncte.' });
  }

  // 2) economii (20)
  const savedMoves = moves.filter((m) => m.occurred_on >= start && m.occurred_on <= end).reduce((a, m) => a + Number(m.amount), 0);
  const savedGoals = inWeek.filter((t) => t.type === 'expense' && byId.get(t.category_id)?.is_savings && !t.paid_from_goal).reduce((a, t) => a + Number(t.amount), 0);
  const saved = savedMoves + savedGoals;
  parts.push({ key: 'eco', label: 'Ai pus bani deoparte', pts: saved > 0 ? 20 : 0, max: 20, hint: saved > 0 ? `${Math.round(saved)} lei` : 'Nimic săptămâna asta', tip: 'Pune deoparte chiar și 20 de lei: contează obiceiul, nu suma.' });

  // 3) la zi (20)
  const unknown = inWeek.filter((t) => t.type === 'expense' && !t.category_id && !t.paid_from_goal).length;
  parts.push({ key: 'zi', label: 'Totul pe categorii', pts: Math.max(0, 20 - unknown * 5), max: 20, hint: unknown ? `${unknown} fără categorie` : 'Nimic de verificat', tip: 'Deschide „De verificat” și glisează cartonașele: durează un minut.' });

  // 4) provocarea (20)
  if (challenge && challenge.status !== 'skipped') {
    const p = challengeProgress(challenge, txs, categories, byId, new Date(`${end}T23:59:00`));
    parts.push({ key: 'prov', label: 'Provocarea săptămânii', pts: p.won ? 20 : 0, max: 20, hint: p.won ? 'Reușită' : 'Nereușită', tip: 'Alege o provocare mai ușoară săptămâna asta: o reușită valorează 20 de puncte.' });
  } else {
    parts.push({ key: 'prov', label: 'Provocarea săptămânii', pts: 0, max: 20, hint: 'N-ai avut provocare', tip: 'Acceptă provocarea săptămânii de pe Acasă: până la 20 de puncte.' });
  }
  const score = parts.reduce((a, p) => a + p.pts, 0);
  const weakest = [...parts].sort((a, b) => (a.pts / a.max) - (b.pts / b.max))[0];
  return { score, parts, tip: weakest.pts < weakest.max ? weakest.tip : 'Săptămână perfectă. Ține-o tot așa!', spent: spendTx.reduce((a, t) => a + Number(t.amount), 0) };
}

export const scoreWord = (s) => (s >= 85 ? 'Excelent' : s >= 70 ? 'Foarte bine' : s >= 50 ? 'Bine' : s >= 30 ? 'Se poate mai bine' : 'Săptămână grea');
export { SAV };
