// Export: CSV pentru Excel (separator „;”, zecimale cu virgulă, BOM ca să apară diacriticele) + backup complet JSON.
const esc = (v) => { const s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const amount = (n) => String(Math.round(Number(n) * 100) / 100).replace('.', ',');

export function transactionsCsv(txs, byId) {
  const head = ['Data', 'Tip', 'Sumă (lei)', 'Categorie', 'Subcategorie', 'Notă', 'Sursă', 'Din obiectiv'];
  const rows = txs.map((t) => {
    const c = byId.get(t.category_id);
    const p = c?.parent_id ? byId.get(c.parent_id) : null;
    return [t.occurred_on, t.type === 'income' ? 'Venit' : 'Cheltuială', amount(t.amount), p ? p.name : c?.name || 'Necategorizat', p ? c.name : '', t.note || t.raw_text || '', t.source === 'recurring' ? 'recurentă' : 'manual', t.paid_from_goal ? 'da' : ''];
  });
  return '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n');
}

export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
