import { supabase } from '../supabase.js';
import { monthEnd } from './dates.js';
import { mockApi } from './mock.js';

// id-ul contului curent: interogările personale se filtrează pe el (colegii de casă pot vedea unele rânduri prin RLS)
const uid = async () => (await supabase.auth.getSession()).data.session?.user.id;

const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

const realApi = {
  categories: async () => must(await supabase.from('categories').select('*').order('name')),
  rules: async () => must(await supabase.from('keyword_rules').select('keyword, category_id')),

  learn: async (keyword, category_id) =>
    must(await supabase.from('keyword_rules').upsert({ keyword, category_id }, { onConflict: 'user_id,keyword' })),

  addCategory: async (row) => must(await supabase.from('categories').insert({ user_id: await uid(), ...row }).select().single()),

  transactions: async (month) =>
    must(
      await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', await uid())
        .gte('occurred_on', month)
        .lte('occurred_on', monthEnd(month))
        .order('occurred_on', { ascending: false })
        .order('created_at', { ascending: false })
    ),
  // tranzacții între două date (inclusiv), pentru rezumatul săptămânii, abonamente, „ce-ar fi dacă”
  transactionsRange: async (from, to) =>
    must(await supabase.from('transactions').select('*').eq('user_id', await uid()).gte('occurred_on', from).lte('occurred_on', to).order('occurred_on', { ascending: false })),
  // toate tranzacțiile, pentru export (în pagini de câte 1000)
  allTransactions: async () => {
    const me = await uid(); const out = [];
    for (let from = 0; ; from += 1000) {
      const page = must(await supabase.from('transactions').select('*').eq('user_id', me).order('occurred_on').order('created_at').range(from, from + 999));
      out.push(...page); if (page.length < 1000) break;
    }
    return out;
  },
  recentTransactions: async (limit = 80) =>
    must(await supabase.from('transactions').select('note, raw_text, amount, type, category_id').eq('user_id', await uid()).order('created_at', { ascending: false }).limit(limit)),
  addTransaction: async (row) => must(await supabase.from('transactions').insert(row).select().single()),
  updateTransaction: async (id, patch) => must(await supabase.from('transactions').update(patch).eq('id', id)),
  deleteTransaction: async (id) => must(await supabase.from('transactions').delete().eq('id', id)),

  summaries: async (fromMonth) =>
    must(await supabase.from('monthly_summary').select('*').eq('user_id', await uid()).gte('month', fromMonth).order('month')),
  categoryTotals: async (months) =>
    must(await supabase.from('monthly_category_totals').select('*').eq('user_id', await uid()).in('month', months)),

  recurring: async () => must(await supabase.from('recurring_rules').select('*').order('day_of_month')),
  addRecurring: async (row) => must(await supabase.from('recurring_rules').insert(row)),
  updateRecurring: async (id, patch) => must(await supabase.from('recurring_rules').update(patch).eq('id', id)),
  deleteRecurring: async (id) => must(await supabase.from('recurring_rules').delete().eq('id', id)),

  goals: async () => must(await supabase.from('goal_progress').select('*').order('deadline', { ascending: true, nullsFirst: false })),
  addGoal: async (row) => must(await supabase.from('goals').insert(row)),
  updateGoal: async (id, patch) => must(await supabase.from('goals').update(patch).eq('id', id)),

  // Sold curent + Economii
  balances: async () => { const r = must(await supabase.rpc('balances')); return Array.isArray(r) ? r[0] : r; },
  settings: async () => must(await supabase.from('user_settings').select('*').eq('user_id', await uid()).maybeSingle()),
  saveOpening: async ({ opening_balance, savings_opening }) => {
    const now = new Date();
    const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return must(await supabase.from('user_settings').upsert({ user_id: await uid(), opening_balance, savings_opening: savings_opening ?? 0, opening_date: d, opening_at: now.toISOString(), updated_at: now.toISOString() }));
  },
  savingsMoves: async () => must(await supabase.from('savings_moves').select('*').eq('user_id', await uid()).order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).limit(300)),
  addSavingsMove: async (amount, note, occurred_on) => must(await supabase.from('savings_moves').insert({ amount, note: note || null, ...(occurred_on ? { occurred_on } : {}) }).select().single()),
  deleteSavingsMove: async (id) => must(await supabase.from('savings_moves').delete().eq('id', id)),

  // Bugete (manuale; după 3 luni se calculează singure)
  budgets: async () => must(await supabase.rpc('effective_budgets')),
  setBudget: async (category_id, amount, locked = true) => must(await supabase.from('budgets').upsert({ user_id: await uid(), category_id, amount, locked, updated_at: new Date().toISOString() })),
  deleteBudget: async (category_id) => must(await supabase.from('budgets').delete().eq('user_id', await uid()).eq('category_id', category_id)),
  // Provocări
  challenge: async (week) => must(await supabase.from('challenges').select('*').eq('user_id', await uid()).eq('week_start', week).maybeSingle()),
  lastChallenges: async () => must(await supabase.from('challenges').select('*').eq('user_id', await uid()).order('week_start', { ascending: false }).limit(4)),
  saveChallenge: async (row) => must(await supabase.from('challenges').upsert({ user_id: await uid(), ...row }, { onConflict: 'user_id,week_start' }).select().single()),
  updateChallenge: async (id, patch) => must(await supabase.from('challenges').update(patch).eq('id', id)),
  householdChallenge: async (week) => must(await supabase.from('household_challenges').select('*').eq('week_start', week).maybeSingle()),
  saveHouseholdChallenge: async (row) => must(await supabase.from('household_challenges').upsert(row, { onConflict: 'household_id,week_start' }).select().single()),
  // Reacții la cheltuielile comune
  reactions: async (ids) => (ids.length ? must(await supabase.from('reactions').select('*').in('transaction_id', ids)) : []),
  react: async (transaction_id, emoji) => {
    const me = await uid();
    if (!emoji) return must(await supabase.from('reactions').delete().eq('transaction_id', transaction_id).eq('user_id', me));
    return must(await supabase.from('reactions').upsert({ transaction_id, user_id: me, emoji }));
  },
  // Notificări
  savePushSub: async (sub) => {
    const j = sub.toJSON();
    must(await supabase.from('push_subs').upsert({ user_id: await uid(), endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' }));
  },
  deletePushSub: async (endpoint) => must(await supabase.from('push_subs').delete().eq('endpoint', endpoint)),
  saveNotifySettings: async (patch) => must(await supabase.from('user_settings').upsert({ user_id: await uid(), ...patch, updated_at: new Date().toISOString() })),

  // Apple Pay + bonuri trimise din Lidl Plus (scurtături iPhone)
  ingestStatus: async () => must(await supabase.from('ingest_tokens').select('created_at, last_used_at').eq('user_id', await uid()).maybeSingle()),
  createIngestToken: async () => must(await supabase.rpc('create_ingest_token')),
  revokeIngestToken: async () => must(await supabase.from('ingest_tokens').delete().eq('user_id', await uid())),
  pendingReceipts: async () => must(await supabase.from('pending_receipts').select('id, name, mime, created_at').eq('user_id', await uid()).order('created_at')),
  pendingReceiptData: async (id) => must(await supabase.from('pending_receipts').select('data, mime, name').eq('id', id).single()),
  deletePendingReceipt: async (id) => must(await supabase.from('pending_receipts').delete().eq('id', id)),
  // plata Apple Pay pe care o înlocuiește bonul (aceeași sumă, aceeași zi ±1)
  findApplePayFor: async (date, total) => {
    const d = new Date(`${date}T00:00:00`); const a = new Date(d); a.setDate(d.getDate() - 1); const b = new Date(d); b.setDate(d.getDate() + 1);
    const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    return must(await supabase.from('transactions').select('id, amount, note, occurred_on').eq('user_id', await uid()).eq('source', 'applepay').eq('type', 'expense').gte('occurred_on', iso(a)).lte('occurred_on', iso(b)).gte('amount', total - 0.011).lte('amount', total + 0.011));
  },

  // Casa comună
  myId: uid,
  household: async () => {
    const h = must(await supabase.from('households').select('*').maybeSingle());
    if (!h) return null;
    const members = must(await supabase.from('household_members').select('user_id, display_name, color, joined_at').eq('household_id', h.id).order('joined_at'));
    return { ...h, members };
  },
  createHousehold: async (name, displayName) => must(await supabase.rpc('create_household', { p_name: name, p_display_name: displayName })),
  joinHousehold: async (code, displayName) => must(await supabase.rpc('join_household', { p_code: code, p_display_name: displayName })),
  leaveHousehold: async () => must(await supabase.rpc('leave_household')),
  updateHousehold: async (id, patch) => must(await supabase.from('households').update(patch).eq('id', id)),
  updateMyMember: async (patch) => must(await supabase.from('household_members').update(patch).eq('user_id', await uid())),
  regenerateHouseholdCode: async () => must(await supabase.rpc('regenerate_household_code')),
  shoppingFavorites: async () => must(await supabase.from('shopping_favorites').select('*').order('uses', { ascending: false }).order('last_used', { ascending: false }).limit(16)),
  deleteFavorite: async (household_id, key) => must(await supabase.from('shopping_favorites').delete().eq('household_id', household_id).eq('key', key)),
  // lista de cumpărături comună (RLS: doar casa ta)
  shopping: async () => must(await supabase.from('shopping_items').select('*').order('done').order('created_at', { ascending: false }).limit(200)),
  addShopping: async (household_id, text) => must(await supabase.rpc('add_shopping_item', { p_text: text })),
  setShoppingDone: async (id, done) => must(await supabase.from('shopping_items').update({ done, done_by: done ? await uid() : null, done_at: done ? new Date().toISOString() : null }).eq('id', id)),
  deleteShopping: async (id) => must(await supabase.from('shopping_items').delete().eq('id', id)),
  clearShoppingDone: async () => must(await supabase.from('shopping_items').delete().eq('done', true)),
  // obiective comune ale casei
  householdGoals: async () => must(await supabase.from('household_goals').select('*').order('status').order('deadline', { ascending: true, nullsFirst: false }).order('created_at')),
  householdGoalTotals: async () => must(await supabase.rpc('household_goal_totals')),
  addHouseholdGoal: async (household_id, row) => must(await supabase.from('household_goals').insert({ household_id, ...row }).select().single()),
  updateHouseholdGoal: async (id, patch) => must(await supabase.from('household_goals').update(patch).eq('id', id)),
  deleteHouseholdGoal: async (id) => must(await supabase.from('household_goals').delete().eq('id', id)),
  contributeHouseholdGoal: async (goal, amount) => must(await supabase.rpc('contribute_household_goal', { p_goal: goal, p_amount: amount })),
  // tranzacțiile din categoriile comune ale tuturor din casă, pe o lună (RLS le filtrează)
  sharedTransactionsRange: async (from, to, categoryIds) =>
    must(await supabase.from('transactions').select('id, user_id, type, amount, category_id, note, occurred_on').eq('type', 'expense').in('category_id', categoryIds).gte('occurred_on', from).lte('occurred_on', to)),
  sharedTransactions: async (month, categoryIds) =>
    must(
      await supabase
        .from('transactions')
        .select('id, user_id, amount, category_id, note, occurred_on, created_at')
        .eq('type', 'expense')
        .in('category_id', categoryIds)
        .gte('occurred_on', month)
        .lte('occurred_on', monthEnd(month))
        .order('occurred_on', { ascending: false })
    )
};

// VITE_MOCK=1 → date false, doar pentru testare locală
export const api = import.meta.env.VITE_MOCK === '1' ? mockApi : realApi;
