import { supabase } from '../supabase.js';
import { monthEnd } from './dates.js';
import { mockApi } from './mock.js';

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
        .gte('occurred_on', month)
        .lte('occurred_on', monthEnd(month))
        .order('occurred_on', { ascending: false })
        .order('created_at', { ascending: false })
    ),
  recentTransactions: async (limit = 80) =>
    must(await supabase.from('transactions').select('note, raw_text, amount, type, category_id').order('created_at', { ascending: false }).limit(limit)),
  addTransaction: async (row) => must(await supabase.from('transactions').insert(row).select().single()),
  updateTransaction: async (id, patch) => must(await supabase.from('transactions').update(patch).eq('id', id)),
  deleteTransaction: async (id) => must(await supabase.from('transactions').delete().eq('id', id)),

  summaries: async (fromMonth) =>
    must(await supabase.from('monthly_summary').select('*').gte('month', fromMonth).order('month')),
  categoryTotals: async (months) =>
    must(await supabase.from('monthly_category_totals').select('*').in('month', months)),

  recurring: async () => must(await supabase.from('recurring_rules').select('*').order('day_of_month')),
  addRecurring: async (row) => must(await supabase.from('recurring_rules').insert(row)),
  updateRecurring: async (id, patch) => must(await supabase.from('recurring_rules').update(patch).eq('id', id)),
  deleteRecurring: async (id) => must(await supabase.from('recurring_rules').delete().eq('id', id)),

  goals: async () => must(await supabase.from('goal_progress').select('*').order('deadline', { ascending: true, nullsFirst: false })),
  addGoal: async (row) => must(await supabase.from('goals').insert(row)),
  updateGoal: async (id, patch) => must(await supabase.from('goals').update(patch).eq('id', id))
};

// VITE_MOCK=1 → date false, doar pentru testare locală
export const api = import.meta.env.VITE_MOCK === '1' ? mockApi : realApi;
