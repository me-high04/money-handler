const nf = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 });

export const lei = (n) => `${nf.format(Math.round(Number(n || 0) * 100) / 100)} lei`;
export const num = (n) => nf.format(Math.round(Number(n || 0)));
export const signed = (n, type) => `${type === 'income' ? '+' : '−'}${nf.format(Number(n))}`;
export const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);
