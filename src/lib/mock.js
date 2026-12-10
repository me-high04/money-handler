// Date false pentru testarea vizuală (VITE_MOCK=1). Intenționat cu nume lungi și sume mari,
// ca să prindem ce iese din ecran.
import { monthStart, addMonths, today } from './dates.js';

const C = (id, name, kind = 'expense', parent_id = null, keywords = [], is_savings = false) => ({ id, name, kind, parent_id, keywords, is_savings, user_id: null });
const categories = [
  C('loc', 'Locuință'), C('chirie', 'Chirie', 'expense', 'loc', ['chirie']), C('util', 'Utilități', 'expense', 'loc', ['curent', 'gaz']),
  C('inet', 'Internet & telefon', 'expense', 'loc', ['digi', 'internet']), { ...C('casa', 'Casă & curățenie', 'expense', 'loc', ['detergent']), is_shared: true },
  C('pers', 'Personal'), C('ing', 'Îngrijire', 'expense', 'pers', ['frizer']),
  C('man', 'Mâncare'), { ...C('sup', 'Supermarket', 'expense', 'man', ['lidl', 'kaufland']), is_shared: true }, C('caf', 'Cafea', 'expense', 'man', ['cafea']),
  C('liv', 'Livrări', 'expense', 'man', ['glovo', 'bolt food']), C('rest', 'Mâncat în oraș', 'expense', 'man', ['pizza', 'kfc']),
  C('pat', 'Patiserie', 'expense', 'man', ['covrig', 'patiserie']),
  C('tr', 'Transport'), C('taxi', 'Taxi', 'expense', 'tr', ['bolt', 'uber']), C('pub', 'Transport public', 'expense', 'tr', ['metrou']),
  C('abo', 'Abonamente'), C('str', 'Streaming', 'expense', 'abo', ['netflix', 'spotify']),
  C('dis', 'Distracție'), C('hob', 'Hobby', 'expense', 'dis', ['corzi']), C('ies', 'Ieșiri în oraș', 'expense', 'dis', ['club', 'concert']),
  C('alc', 'Alcool'), C('alcm', 'La magazin', 'expense', 'alc', ['bere', 'vin', 'rom', 'vodka', 'neumarkt', 'ciucas']), C('alcb', 'La bar', 'expense', 'alc', ['bar', 'la bar', 'pub', 'cocktail']),
  C('san', 'Sănătate'), C('far', 'Farmacie', 'expense', 'san', ['farmacie']),
  C('alt', 'Altele'), C('anim', 'Animale', 'expense', null, ['pisici']), C('eco', 'Economii / Obiective', 'expense', null, ['economii'], true),
  C('sal', 'Salariu', 'income', null, ['salariu']), C('free', 'Freelance', 'income', null, ['factura'])
];

const m0 = monthStart();
const day = (n) => `${m0.slice(0, 8)}${String(Math.min(n, Number(today().slice(8)))).padStart(2, '0')}`;
let id = 0;
const T = (type, amount, category_id, note, d, extra = {}) => ({ id: `t${++id}`, type, amount, category_id, note, raw_text: note, occurred_on: d, source: 'manual', paid_from_goal: false, goal_id: null, created_at: new Date().toISOString(), ...extra });
let transactions = [
  T('income', 12450.5, 'sal', 'Salariu', day(1), { source: 'recurring' }),
  T('expense', 1500, 'chirie', 'Chirie', day(1), { source: 'recurring' }),
  T('expense', 45, 'caf', 'Cafea', day(1)),
  T('expense', 186.4, 'sup', 'Lidl', day(1)),
  T('expense', 32, 'taxi', 'Bolt', day(1)),
  T('expense', 12, 'pat', 'Covrigi', day(1)),
  T('expense', 48, 'rest', 'KFC', day(1)),
  T('expense', 22, 'caf', 'Cafea', day(1)),
  T('expense', 80, null, 'Piese bicicletă pentru tura de weekend din Văcărești', day(1)),
  T('expense', 2349.99, 'hob', 'Interfață audio Universal Audio Volt 476P cu preamp', day(1)),
  T('expense', 59, 'str', 'Netflix Premium 4K Ultra HD familie', day(1), { source: 'recurring' }),
  T('expense', 600, 'eco', 'Pentru: Interfață audio', day(1), { goal_id: 'g1' })
];
const summaries = [-5, -4, -3, -2, -1].map((k, i) => ({ month: addMonths(m0, k), income: [5200, 5200, 6000, 5200, 5200][i], expenses: [4100, 4450, 3900, 4300, 4200][i], savings: [300, 400, 500, 400, 600][i] }));
let goals = [
  { id: 'g1', name: 'Interfață audio', target_amount: 2000, saved: 1100, deadline: addMonths(m0, 3), priority: 3, status: 'active' },
  { id: 'g2', name: 'Cadou aniversare pentru mama — ceas', target_amount: 400, saved: 300, deadline: addMonths(m0, 1), priority: 3, status: 'active' },
  { id: 'g3', name: 'Laptop nou MacBook Pro 16 inch', target_amount: 15000, saved: 600, deadline: addMonths(m0, 2), priority: 3, status: 'active' },
  { id: 'g4', name: 'Vacanță', target_amount: 3000, saved: 0, deadline: null, priority: 3, status: 'active' }
];
let recurring = [
  { id: 'r1', name: 'Salariu', type: 'income', amount: 12450.5, category_id: 'sal', day_of_month: 1, active: true },
  { id: 'r2', name: 'Chirie apartament Drumul Taberei', type: 'expense', amount: 1500, category_id: 'chirie', day_of_month: 1, active: true },
  { id: 'r3', name: 'Abonament sală World Class Herăstrău premium', type: 'expense', amount: 389, category_id: 'hob', day_of_month: 31, active: false },
  { id: 'r4', name: 'Netflix', type: 'expense', amount: 59, category_id: 'str', day_of_month: 15, active: true }
];
const rules = [];
// luni trecute (pentru rezumatul săptămânii, abonamente, „ce-ar fi dacă”)
const dAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
let history = [];
for (let k = 1; k <= 75; k += 1) {
  if (k % 3 === 0) history.push(T('expense', 18 + (k % 4) * 6, 'alcm', k % 2 ? 'Bere Neumarkt' : 'Vin', dAgo(k)));
  if (k % 5 === 0) history.push(T('expense', 70 + (k % 3) * 25, 'alcb', 'Bar', dAgo(k)));
  if (k % 2 === 0) history.push(T('expense', 14 + (k % 5), 'caf', 'Cafea', dAgo(k)));
  if (k % 4 === 1) history.push(T('expense', 120 + (k % 7) * 15, 'sup', 'Lidl', dAgo(k)));
  if (k % 6 === 2) history.push(T('expense', 45 + (k % 3) * 10, 'rest', 'Mâncat în oraș', dAgo(k)));
}
for (const k of [1, 2]) history.push(T('expense', 55, 'str', 'Netflix', addMonths(m0, -k).slice(0, 8) + '15', { source: 'recurring', recurring_rule_id: 'r4' }));
history = history.filter((t) => t.occurred_on < m0);
{ const a = T('expense', 600, 'eco', 'Comun: Canapea nouă', dAgo(20)); const b2 = T('expense', 900, 'eco', 'Comun: Canapea nouă', dAgo(12)); const c = T('expense', 250, 'eco', 'Comun: Aspirator robot', dAgo(5)); history.push(a, b2, c); setTimeout(() => hContrib.push({ tx: a.id, goal: 'hg1', user: 'mock' }, { tx: b2.id, goal: 'hg1', user: 'bro' }, { tx: c.id, goal: 'hg2', user: 'bro' }), 0); }
let hGoals = [
  { id: 'hg1', household_id: 'h1', name: 'Canapea nouă', target_amount: 3500, deadline: addMonths(m0, 4), status: 'active', created_by: 'bro', created_at: new Date().toISOString() },
  { id: 'hg2', household_id: 'h1', name: 'Aspirator robot', target_amount: 1200, deadline: null, status: 'active', created_by: 'mock', created_at: new Date().toISOString() }
];
const hContrib = [];
let ingest = null;
let budgetRows = [{ category_id: 'man', amount: 1200, locked: true }, { category_id: 'dis', amount: 500, locked: true }, { category_id: 'tr', amount: 300, locked: true }];
let challengeRows = [];
let hChallenge = null;
let reactionRows = [];
let settingsRow = { opening_balance: 2400, savings_opening: 3000, opening_date: m0 };
let moves = [{ id: 'sv1', amount: 500, note: 'Din salariu', occurred_on: m0, created_at: new Date().toISOString() }, { id: 'sv2', amount: 300, note: 'Rămași din noiembrie', occurred_on: addMonths(m0, -1).slice(0, 8) + '28', created_at: new Date().toISOString() }];
let favs = [{ household_id: 'h1', key: 'lapte', text: 'Lapte', uses: 6 }, { household_id: 'h1', key: 'oua', text: 'Ouă', uses: 4 }, { household_id: 'h1', key: 'paine', text: 'Pâine', uses: 4 }, { household_id: 'h1', key: 'detergent vase', text: 'Detergent vase', uses: 2 }, { household_id: 'h1', key: 'hartie igienica', text: 'Hârtie igienică', uses: 2 }];
let shopping = [
  { id: 's1', household_id: 'h1', text: 'Lapte', added_by: 'bro', done: false, created_at: new Date().toISOString() },
  { id: 's2', household_id: 'h1', text: 'Detergent vase', added_by: 'mock', done: false, created_at: new Date().toISOString() },
  { id: 's3', household_id: 'h1', text: 'Pâine', added_by: 'bro', done: true, created_at: new Date().toISOString() }
];

const top = (cid) => { let c = categories.find((x) => x.id === cid); while (c?.parent_id) c = categories.find((x) => x.id === c.parent_id); return c; };
const isSav = (cid) => categories.find((c) => c.id === cid)?.is_savings;
// Scenarii de test: ?mock=empty | huge | error | slow (se păstrează în sesiune la navigare)
const CASE = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get('mock');
    if (q) sessionStorage.setItem('mockcase', q);
    return sessionStorage.getItem('mockcase') || 'normal';
  } catch { return 'normal'; }
})();
const DELAY = CASE === 'slow' ? 1500 : 30;
const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), DELAY));

const curSummary = () => {
  const ts = transactions.filter((t) => t.occurred_on.startsWith(m0.slice(0, 7)));
  const income = ts.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const expenses = ts.filter((t) => t.type === 'expense' && !t.paid_from_goal && !isSav(t.category_id)).reduce((a, t) => a + t.amount, 0);
  const goal = ts.filter((t) => t.type === 'expense' && isSav(t.category_id) && !t.paid_from_goal).reduce((a, t) => a + t.amount, 0);
  const moved = moves.filter((x) => x.occurred_on.startsWith(m0.slice(0, 7))).reduce((a, x) => a + x.amount, 0);
  return { month: m0, income, expenses, savings: goal + moved, goal_savings: goal, moved, balance: income - expenses - goal - moved };
};

const baseApi = {
  categories: () => wait(categories),
  rules: () => wait(rules),
  learn: async (keyword, category_id) => { rules.push({ keyword, category_id }); },
  addCategory: async (r) => { const c = { id: `c${Date.now()}`, parent_id: null, user_id: 'mock', ...r }; categories.push(c); return c; },
  transactions: (month) => wait(transactions.filter((t) => t.occurred_on.startsWith(month.slice(0, 7)))),
  recentTransactions: () => wait(transactions),
  transactionsRange: (from, to) => wait([...transactions, ...history].filter((t) => t.occurred_on >= from && t.occurred_on <= to)),
  allTransactions: () => wait([...history, ...transactions]),
  shopping: () => wait(shopping),
  updateHousehold: async (hid, patch) => { household = { ...household, ...patch }; },
  updateMyMember: async (patch) => { household = { ...household, members: household.members.map((m) => (m.user_id === 'mock' ? { ...m, ...patch } : m)) }; },
  regenerateHouseholdCode: async () => { household = { ...household, code: Math.random().toString(36).slice(2, 8).toUpperCase() }; return household.code; },
  shoppingFavorites: () => wait(favs),
  deleteFavorite: async (hid, key) => { favs = favs.filter((f) => f.key !== key); },
  householdGoals: () => wait(hGoals),
  householdGoalTotals: () => wait(hContrib.reduce((acc, c) => { const t = [...transactions, ...history].find((x) => x.id === c.tx); if (!t) return acc; const e = acc.find((a) => a.goal_id === c.goal && a.user_id === c.user); if (e) e.total += t.amount; else acc.push({ goal_id: c.goal, user_id: c.user, total: t.amount }); return acc; }, [])),
  addHouseholdGoal: async (hid, r) => { const g = { id: `hg${Date.now()}`, household_id: hid, status: 'active', created_by: 'mock', created_at: new Date().toISOString(), ...r }; hGoals.push(g); return g; },
  updateHouseholdGoal: async (gid, p) => { hGoals = hGoals.map((g) => (g.id === gid ? { ...g, ...p } : g)); },
  deleteHouseholdGoal: async (gid) => { hGoals = hGoals.filter((g) => g.id !== gid); },
  contributeHouseholdGoal: async (goal, amount) => { const g = hGoals.find((x) => x.id === goal); const t = T('expense', amount, 'eco', `Comun: ${g.name}`, today()); transactions.unshift(t); hContrib.push({ tx: t.id, goal, user: 'mock' }); return t.id; },
  addShopping: async (hid, text) => { const it = { id: `s${Date.now()}${Math.random()}`, household_id: hid, text, added_by: 'mock', done: false, created_at: new Date().toISOString() }; shopping.unshift(it); const k = text.toLowerCase(); const f = favs.find((x) => x.key === k); if (f) f.uses += 1; else favs.push({ household_id: hid, key: k, text, uses: 1 }); return it.id; },
  setShoppingDone: async (sid, done) => { shopping = shopping.map((s) => (s.id === sid ? { ...s, done, done_by: done ? 'mock' : null } : s)); },
  deleteShopping: async (sid) => { shopping = shopping.filter((s) => s.id !== sid); },
  clearShoppingDone: async () => { shopping = shopping.filter((s) => !s.done); },
  addTransaction: async (r) => { const t = T(r.type, r.amount, r.category_id, r.note, r.occurred_on, r); transactions.unshift(t); return t; },
  updateTransaction: async (tid, p) => { transactions = transactions.map((t) => (t.id === tid ? { ...t, ...p } : t)); },
  deleteTransaction: async (tid) => { transactions = transactions.filter((t) => t.id !== tid); },
  summaries: () => wait([...summaries.map((s) => ({ ...s, expenses: s.expenses - s.savings, goal_savings: s.savings, moved: 0, balance: s.income - s.expenses })), curSummary()]),
  categoryTotals: (months) => {
    const out = [];
    for (const month of months) {
      const ts = transactions.filter((t) => t.occurred_on.startsWith(month.slice(0, 7)) && !t.paid_from_goal);
      const acc = new Map();
      for (const t of ts) {
        const c = categories.find((x) => x.id === t.category_id);
        const k = `${t.type}|${top(t.category_id)?.name || 'Necategorizat'}|${c?.parent_id ? c.name : ''}`;
        acc.set(k, (acc.get(k) || 0) + t.amount);
      }
      if (month !== m0) acc.set('income|Salariu|', 4800), acc.set('income|Tips|', 400), acc.set('expense|Mâncare|Cafea', 80), acc.set('expense|Mâncare|Supermarket', 615), acc.set('expense|Distracție|', 420), acc.set('expense|Locuință|Chirie', 1650);
      for (const [k, total] of acc) { const [type, category, sub] = k.split('|'); out.push({ month, type, category, subcategory: sub || null, total }); }
    }
    return wait(out);
  },
  recurring: () => wait(recurring),
  addRecurring: async (r) => { recurring.push({ id: `r${Date.now()}`, active: true, ...r }); },
  updateRecurring: async (rid, p) => { recurring = recurring.map((r) => (r.id === rid ? { ...r, ...p } : r)); },
  deleteRecurring: async (rid) => { recurring = recurring.filter((r) => r.id !== rid); },
  goals: () => wait(goals),
  addGoal: async (g) => { goals.push({ id: `g${Date.now()}`, saved: 0, priority: 3, status: 'active', ...g }); },
  updateGoal: async (gid, p) => { goals = goals.map((g) => (g.id === gid ? { ...g, ...p } : g)); },
  myId: async () => 'mock',
  budgets: () => wait(budgetRows.map((b) => ({ ...b, auto: false, avg3: null, months: 1 }))),
  setBudget: async (category_id, amount, locked = true) => { budgetRows = [...budgetRows.filter((b) => b.category_id !== category_id), { category_id, amount, locked }]; },
  deleteBudget: async (category_id) => { budgetRows = budgetRows.filter((b) => b.category_id !== category_id); },
  challenge: (week) => wait(challengeRows.find((c) => c.week_start === week) || null),
  lastChallenges: () => wait(challengeRows.slice().sort((a, b) => (a.week_start < b.week_start ? 1 : -1)).slice(0, 4)),
  saveChallenge: async (row) => { const c = { id: `ch${Date.now()}`, status: 'active', moved: false, ...row }; challengeRows = [...challengeRows.filter((x) => x.week_start !== row.week_start), c]; return c; },
  updateChallenge: async (cid, p) => { challengeRows = challengeRows.map((c) => (c.id === cid ? { ...c, ...p } : c)); },
  householdChallenge: () => wait(hChallenge),
  saveHouseholdChallenge: async (row) => { hChallenge = { id: 'hc1', ...row }; return hChallenge; },
  reactions: (ids) => wait(reactionRows.filter((r) => ids.includes(r.transaction_id))),
  react: async (transaction_id, emoji) => { reactionRows = reactionRows.filter((r) => !(r.transaction_id === transaction_id && r.user_id === 'mock')); if (emoji) reactionRows.push({ transaction_id, user_id: 'mock', emoji }); },
  savePushSub: async () => {},
  deletePushSub: async () => {},
  saveNotifySettings: async (p) => { settingsRow = { ...settingsRow, ...p }; },
  ingestStatus: () => wait(ingest),
  createIngestToken: async () => { ingest = { created_at: new Date().toISOString(), last_used_at: null }; return 'mh_TEST-cheie-doar-pentru-previzualizare'; },
  revokeIngestToken: async () => { ingest = null; },
  pendingReceipts: () => wait([]),
  pendingReceiptData: async () => null,
  deletePendingReceipt: async () => {},
  findApplePayFor: async (date, total) => transactions.filter((t) => t.source === 'applepay' && Math.abs(t.amount - total) < 0.011),
  balances: async () => {
    const inc = transactions.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0);
    const exp = transactions.filter((t) => t.type === 'expense' && !t.paid_from_goal).reduce((a, t) => a + Number(t.amount), 0);
    const moved = moves.reduce((a, m) => a + m.amount, 0);
    const ob = settingsRow?.opening_balance ?? null;
    return wait({ opening_balance: ob, opening_date: settingsRow?.opening_date || m0, income: inc, expenses: exp, moved, savings: (settingsRow?.savings_opening || 0) + moved, current_balance: (ob || 0) + inc - exp - moved, has_opening: ob != null });
  },
  settings: () => wait(settingsRow),
  saveOpening: async (r) => { settingsRow = { ...r, opening_date: today() }; },
  savingsMoves: () => wait(moves),
  addSavingsMove: async (amount, note) => {
    if (amount > 0) { const b = await baseApi.balances(); if (amount > b.current_balance + 0.005) throw new Error(`Ai doar ${Math.max(0, Math.round(b.current_balance))} lei în sold. Nu poți pune deoparte mai mult.`); } const mv = { id: `sv${Date.now()}`, amount, note, occurred_on: today(), created_at: new Date().toISOString() }; moves.unshift(mv); return mv; },
  deleteSavingsMove: async (id) => { moves = moves.filter((x) => x.id !== id); },
  household: () => wait(household),
  createHousehold: async (name, dn) => { household = { id: 'h1', name, code: 'K7Q2MX', members: [{ user_id: 'mock', display_name: dn }] }; return 'K7Q2MX'; },
  joinHousehold: async () => { household = { id: 'h1', name: 'Acasă', code: 'K7Q2MX', members: [{ user_id: 'bro', display_name: 'Andrei' }, { user_id: 'mock', display_name: 'Mihai' }] }; },
  leaveHousehold: async () => { household = null; },
  sharedTransactionsRange: (from, to, ids) => wait([
    ...transactions.filter((t) => ids.includes(t.category_id) && t.occurred_on >= from && t.occurred_on <= to).map((t) => ({ ...t, user_id: 'mock' })),
    ...[1, 2, 3, 4].flatMap((w) => [{ id: `bw${w}`, user_id: 'bro', type: 'expense', amount: 260, category_id: 'sup', occurred_on: dAgo(w * 7 - 2) }, { id: `mw${w}`, user_id: 'mock', type: 'expense', amount: 190, category_id: 'sup', occurred_on: dAgo(w * 7 - 4) }])
  ]),
  sharedTransactions: (month, ids) => wait([
    ...transactions.filter((t) => ids.includes(t.category_id) && t.occurred_on.startsWith(month.slice(0, 7))).map((t) => ({ ...t, user_id: 'mock' })),
    { id: 'b1', user_id: 'bro', amount: 312.4, category_id: 'sup', note: 'Kaufland: lapte, ouă, pui, legume, paste făinoase integrale', occurred_on: day(1), created_at: new Date(Date.now() - 3600e3 * 5).toISOString() },
    { id: 'b2', user_id: 'bro', amount: 64.9, category_id: 'casa', note: 'Detergent Ariel, saci menaj', occurred_on: day(1), created_at: new Date(Date.now() - 3600e3 * 26).toISOString() }
  ])
};
let household = { id: 'h1', name: 'Acasă — Drumul Taberei', code: 'K7Q2MX', members: [{ user_id: 'mock', display_name: 'Mihai' }, { user_id: 'bro', display_name: 'Andrei' }] };

// ---- scenariul „huge”: sute de tranzacții, nume foarte lungi, sume uriașe ----
if (CASE === 'huge') {
  const LONG = 'Cumpărături de weekend pentru toată familia de la hipermarketul din centrul comercial, inclusiv produse de curățenie, IBAN RO49AAAA1B31007593840000';
  const cats = ['sup', 'caf', 'rest', 'taxi', 'str', 'hob', 'chirie', 'casa', 'ing', 'eco', null];
  transactions = Array.from({ length: 220 }, (_, i) => T(i % 9 === 0 ? 'income' : 'expense', i % 17 === 0 ? 12345678.9 : Math.round((i * 37.31) % 5000 * 100) / 100, i % 9 === 0 ? 'sal' : cats[i % cats.length], i % 5 === 0 ? LONG : `Produs ${i}`, day(1 + (i % 28)), i % 7 === 0 ? { source: 'recurring' } : {}));
  goals = Array.from({ length: 12 }, (_, i) => ({ id: `g${i}`, name: i % 2 ? LONG.slice(0, 80) : `Obiectiv ${i}`, target_amount: 12345678.9 / (i + 1), saved: i * 1000.5, deadline: i % 3 ? addMonths(m0, i) : null, priority: 3, status: 'active' }));
  recurring = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, name: i % 3 ? `Abonament ${i}` : LONG, type: i % 6 ? 'expense' : 'income', amount: i % 4 ? 49.99 * i : 12345678.9, category_id: 'str', day_of_month: (i % 31) + 1, active: i % 5 !== 0 }));
  household = { id: 'h1', name: LONG.slice(0, 60), code: 'K7Q2MX', members: Array.from({ length: 6 }, (_, i) => ({ user_id: i ? `u${i}` : 'mock', display_name: i % 2 ? 'Alexandru-Constantin Popescu-Ionescu' : `Membru ${i}` })) };
}
if (CASE === 'empty') { transactions = []; goals = []; recurring = []; household = null; history = []; shopping = []; hGoals = []; moves = []; settingsRow = null; }
const emptyCase = CASE === 'empty';

export const mockApi = Object.fromEntries(Object.entries(baseApi).map(([k, fn]) => [k, async (...a) => {
  if (CASE === 'error') { await new Promise((r) => setTimeout(r, DELAY)); throw new Error('Failed to fetch (fără internet)'); }
  if (emptyCase && k === 'summaries') return wait([]);
  if (emptyCase && k === 'sharedTransactions') return wait([]);
  if (CASE === 'huge' && k === 'summaries') return wait(Array.from({ length: 6 }, (_, i) => ({ month: addMonths(m0, i - 5), income: 12345678.9, expenses: 9876543.21 * (i % 2 ? 1 : 1.3), savings: 1234567.89, balance: 12345678.9 - 9876543.21 * (i % 2 ? 1 : 1.3) })));
  if (CASE === 'huge' && k === 'sharedTransactions') return wait(transactions.filter((t) => ['sup', 'casa'].includes(t.category_id)).map((t, i) => ({ ...t, user_id: i % 2 ? 'u1' : 'mock' })));
  return fn(...a);
}]));
