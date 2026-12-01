// Toate datele sunt în ora locală (România), ca string 'YYYY-MM-DD'.
const pad = (n) => String(n).padStart(2, '0');

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return toISO(d); };

// O lună e reprezentată ca 'YYYY-MM-01'
export const monthStart = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
export const addMonths = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return monthStart(d);
};
export const monthEnd = (month) => {
  const [y, m] = month.split('-').map(Number);
  return toISO(new Date(y, m, 0));
};

export const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
export const MONTHS_SHORT = ['Ian', 'Feb', 'Mar', 'Apr', 'Mai', 'Iun', 'Iul', 'Aug', 'Sep', 'Oct', 'Noi', 'Dec'];
const DAYS = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const monthLabel = (month) => {
  const [y, m] = month.split('-').map(Number);
  return `${cap(MONTHS[m - 1])} ${y}`;
};
export const monthShort = (month) => MONTHS_SHORT[Number(month.split('-')[1]) - 1];

export const dayLabel = (iso) => {
  if (iso === today()) return 'Azi';
  if (iso === yesterday()) return 'Ieri';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${cap(DAYS[date.getDay()])}, ${d} ${MONTHS[m - 1]}`;
};

// Câte luni întregi sunt de la luna curentă până la luna termenului (minim 1)
export const monthsUntil = (deadlineISO, from = new Date()) => {
  const [y, m] = deadlineISO.split('-').map(Number);
  return Math.max(1, (y - from.getFullYear()) * 12 + (m - 1 - from.getMonth()));
};
