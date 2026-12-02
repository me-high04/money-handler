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

  addCategory: async (row) => must(await supabase.from('categories').insert(row).select().single()),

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

  // Casa comună
  myId: uid,
  household: async () => {
    const h = must(await supabase.from('households').select('*').maybeSingle());
    if (!h) return null;
    const members = must(await supabase.from('household_members').select('user_id, display_name, joined_at').eq('household_id', h.id).order('joined_at'));
    return { ...h, members };
  },
  createHousehold: async (name, displayName) => must(await supabase.rpc('create_household', { p_name: name, p_display_name: displayName })),
  joinHousehold: async (code, displayName) => must(await supabase.rpc('join_household', { p_code: code, p_display_name: displayName })),
  leaveHousehold: async () => must(await supabase.rpc('leave_household')),
  // tranzacțiile din categoriile comune ale tuturor din casă, pe o lună (RLS le filtrează)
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
