// Parsare locală, fără AI: „45 cafea” → { type, amount, categoryId, description }.
// Ordinea de potrivire: cuvintele învățate de la utilizator → cuvinte-cheie default (cele mai lungi primele).

export const normalize = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}+.,\s-]/gu, ' ')
    .replace(/(\p{L})-(?=\p{L})/gu, '$1 ') // „mi-a”, „i-am” → „mi a”, „i am”
    .replace(/\s+/g, ' ')
    .trim();

// 1.500 / 1.500,50 = mii; 12,5 / 12.5 = zecimale
const AMOUNT_RE = /(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/;

export function parseAmount(raw) {
  const m = raw.match(AMOUNT_RE);
  if (!m) return null;
  let s = m[1];
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? { value: n, match: m[1] } : null;
}

function wordMatch(text, kw) {
  if (!kw) return false;
  const padded = ` ${text} `;
  if (padded.includes(` ${kw} `)) return true;
  // „cafele”, „cafeaua” → „cafea”: prefix pe cuvinte de minim 4 litere
  if (!kw.includes(' ') && kw.length >= 4) {
    // forme flexionate: „cafele” ~ „cafea” (aceeași rădăcină, ultima literă diferă)
    const stem = kw.length >= 5 ? kw.slice(0, -1) : kw;
    return text.split(' ').some((w) => w.startsWith(kw) || (w.length >= stem.length + 1 && w.startsWith(stem)));
  }
  return false;
}

/**
 * @param {string} input textul scris de utilizator
 * @param {{categories: Array, rules: Array}} ctx
 *   categories: [{id, name, kind, parent_id, keywords: string[]}]
 *   rules: [{keyword, category_id}] — învățate
 */
export function parseEntry(input, { categories = [], rules = [] } = {}) {
  const raw = (input || '').trim();
  const forcedIncome = raw.startsWith('+');
  const amount = parseAmount(raw);

  let text = raw.replace(/^\+/, '');
  if (amount) text = text.replace(amount.match, ' ');
  let dateHint = null;
  const norm0 = normalize(text);
  if (/(^| )ieri( |$)/.test(norm0)) dateHint = 'ieri';
  const description = text.replace(/\b(lei|ron)\b/gi, ' ').replace(/\bieri\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const norm = normalize(description);

  const byId = new Map(categories.map((c) => [c.id, c]));
  let category = null;
  let matched = null;

  // 1) reguli învățate (cea mai lungă potrivire câștigă)
  const learned = [...rules].sort((a, b) => b.keyword.length - a.keyword.length);
  for (const r of learned) {
    if (wordMatch(norm, normalize(r.keyword)) && byId.has(r.category_id)) {
      category = byId.get(r.category_id);
      matched = r.keyword;
      break;
    }
  }

  // 2) cuvinte-cheie default + numele subcategoriilor/categoriilor
  if (!category && norm) {
    const candidates = [];
    for (const c of categories) {
      const kws = [...(c.keywords || []), c.name];
      for (const k of kws) {
        const nk = normalize(k);
        if (nk && wordMatch(norm, nk)) candidates.push({ c, k: nk });
      }
    }
    if (forcedIncome) {
      const inc = candidates.filter((x) => x.c.kind === 'income');
      candidates.length = 0;
      candidates.push(...inc);
    }
    // cuvânt mai lung = mai specific; la egalitate subcategoria bate categoria
    // la egalitate: fără „+” câștigă cheltuiala (ex. „100 datorie” = Datorii trimise), apoi subcategoria
    const kindRank = (c) => (c.kind === 'expense' ? 1 : 0);
    candidates.sort((a, b) => b.k.length - a.k.length || kindRank(b.c) - kindRank(a.c) || (b.c.parent_id ? 1 : 0) - (a.c.parent_id ? 1 : 0));
    if (candidates[0]) {
      category = candidates[0].c;
      matched = candidates[0].k;
    }
  }

  let type = forcedIncome ? 'income' : 'expense';
  if (!forcedIncome && category?.kind === 'income') type = 'income';
  if (category && category.kind !== (type === 'income' ? 'income' : 'expense')) category = null;

  return {
    type,
    amount: amount ? amount.value : null,
    categoryId: category ? category.id : null,
    category,
    description: description || (category ? category.name : ''),
    matched,
    dateHint
  };
}

// Cuvântul pe care îl învățăm când utilizatorul alege manual categoria
export function learnKeyword(description) {
  const words = normalize(description).split(' ').filter((w) => w.length >= 2 && !/^\d/.test(w));
  return words[0] || null;
}
