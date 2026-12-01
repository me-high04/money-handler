const nf2 = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });

// Sume exacte (liste de tranzacții): 45 lei, 186,40 lei
export const lei = (n) => {
  const v = Math.round(Number(n || 0) * 100) / 100;
  return `${Number.isInteger(v) ? nf0.format(v) : nf2.format(v)} lei`;
};
// Sume rotunjite (carduri de sumar, unde contează să încapă): 12.451 lei
export const leiR = (n) => `${nf0.format(Math.round(Number(n || 0)))} lei`;
export const num = (n) => nf0.format(Math.round(Number(n || 0)));
export const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);
