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
  C('dis', 'Distracție'), C('hob', 'Hobby', 'expense', 'dis', ['corzi']), C('ies', 'Ieșiri în oraș', 'expense', 'dis', ['bere', 'bar']),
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

const top = (cid) => { let c = categories.find((x) => x.id === cid); while (c?.parent_id) c = categories.find((x) => x.id === c.parent_id); return c; };
const isSav = (cid) => categories.find((c) => c.id === cid)?.is_savings;
const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 30));

const curSummary = () => {
  const ts = transactions.filter((t) => t.occurred_on.startsWith(m0.slice(0, 7)));
  const income = ts.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const expenses = ts.filter((t) => t.type === 'expense' && !t.paid_from_goal).reduce((a, t) => a + t.amount, 0);
  const savings = ts.filter((t) => t.type === 'expense' && isSav(t.category_id)).reduce((a, t) => a + t.amount, 0);
  return { month: m0, income, expenses, savings, balance: income - expenses };
};

export const mockApi = {
  categories: () => wait(categories),
  rules: () => wait(rules),
  learn: async (keyword, category_id) => { rules.push({ keyword, category_id }); },
  addCategory: async (r) => r,
  transactions: (month) => wait(transactions.filter((t) => t.occurred_on.startsWith(month.slice(0, 7)))),
  recentTransactions: () => wait(transactions),
  addTransaction: async (r) => { const t = T(r.type, r.amount, r.category_id, r.note, r.occurred_on, r); transactions.unshift(t); return t; },
  updateTransaction: async (tid, p) => { transactions = transactions.map((t) => (t.id === tid ? { ...t, ...p } : t)); },
  deleteTransaction: async (tid) => { transactions = transactions.filter((t) => t.id !== tid); },
  summaries: () => wait([...summaries.map((s) => ({ ...s, balance: s.income - s.expenses })), curSummary()]),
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
      if (month !== m0) acc.set('expense|Mâncare|Cafea', 80), acc.set('expense|Mâncare|Supermarket', 615), acc.set('expense|Distracție|', 420), acc.set('expense|Locuință|Chirie', 1650);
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
  household: () => wait(household),
  createHousehold: async (name, dn) => { household = { id: 'h1', name, code: 'K7Q2MX', members: [{ user_id: 'mock', display_name: dn }] }; return 'K7Q2MX'; },
  joinHousehold: async () => { household = { id: 'h1', name: 'Acasă', code: 'K7Q2MX', members: [{ user_id: 'bro', display_name: 'Andrei' }, { user_id: 'mock', display_name: 'Mihai' }] }; },
  leaveHousehold: async () => { household = null; },
  sharedTransactions: (month, ids) => wait([
    ...transactions.filter((t) => ids.includes(t.category_id) && t.occurred_on.startsWith(month.slice(0, 7))).map((t) => ({ ...t, user_id: 'mock' })),
    { id: 'b1', user_id: 'bro', amount: 312.4, category_id: 'sup', note: 'Kaufland: lapte, ouă, pui, legume, paste făinoase integrale', occurred_on: day(1) },
    { id: 'b2', user_id: 'bro', amount: 64.9, category_id: 'casa', note: 'Detergent Ariel, saci menaj', occurred_on: day(1) }
  ])
};
let household = { id: 'h1', name: 'Acasă — Drumul Taberei', code: 'K7Q2MX', members: [{ user_id: 'mock', display_name: 'Mihai' }, { user_id: 'bro', display_name: 'Andrei' }] };
