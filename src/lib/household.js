// Categoriile comune ale casei: alese din setări (o categorie principală = cu toate subcategoriile ei),
// altfel cele implicite (Supermarket, Casă & curățenie).
export function sharedCategoryIds(categories, household) {
  const exp = categories.filter((c) => c.kind === 'expense');
  const picked = household?.shared_category_ids;
  if (!picked || !picked.length) return exp.filter((c) => c.is_shared).map((c) => c.id);
  const set = new Set(picked);
  return exp.filter((c) => set.has(c.id) || (c.parent_id && set.has(c.parent_id))).map((c) => c.id);
}

// Culori pentru oameni (când nu și-au ales una)
export const PEOPLE_COLORS = ['#3B5BDB', '#E64980', '#0CA678', '#F08C00', '#7950F2', '#15AABF', '#C2410C', '#5C677D'];
export const personColor = (h, id) => {
  const i = Math.max(0, h.members.findIndex((m) => m.user_id === id));
  return h.members[i]?.color || PEOPLE_COLORS[i % PEOPLE_COLORS.length];
};
