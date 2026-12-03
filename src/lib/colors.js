// Culori fixe pe categorie (din designul V4C). ring = culoarea din grafic, bg/fg = iconița.
const MAP = {
  'Locuință': { ring: '#3B5BDB', bg: '#DBE4FF', fg: '#2F44A8' },
  'Mâncare': { ring: '#F08C00', bg: '#FFE8CC', fg: '#8A3B00' },
  'Economii / Obiective': { ring: '#7950F2', bg: '#E5DBFF', fg: '#5F3DC4' },
  'Transport': { ring: '#37B24D', bg: '#D3F9D8', fg: '#1F6E30' },
  'Distracție': { ring: '#E64980', bg: '#FFDEEB', fg: '#A61E4D' },
  'Abonamente': { ring: '#15AABF', bg: '#E3FAFC', fg: '#0B5A68' },
  'Sănătate': { ring: '#FA5252', bg: '#FFE3E3', fg: '#A51111' },
  'Personal': { ring: '#BE4BDB', bg: '#F3D9FA', fg: '#862E9C' },
  'Cadouri': { ring: '#FAB005', bg: '#FFF3BF', fg: '#7A5A00' },
  'Animale': { ring: '#A9744F', bg: '#F3E6DA', fg: '#6B4226' },
  'Datorii trimise': { ring: '#5C677D', bg: '#E9ECF2', fg: '#3B4558' },
  'Țigări & tutun': { ring: '#8D6E63', bg: '#EFE5E1', fg: '#5D4037' },
  'Alcool': { ring: '#9C36B5', bg: '#F8F0FC', fg: '#7A2491' },
  'Donații': { ring: '#0CA678', bg: '#C3FAE8', fg: '#087F5B' },
  'Altele': { ring: '#868E96', bg: '#E9ECEF', fg: '#495057' }
};
// subcategoriile își iau culoarea de la categoria-părinte (prin top()), deci nu le listăm aici
const INCOME = { ring: '#2F9E44', bg: '#EBFBEE', fg: '#1F6E30' };
const FALLBACK = ['#4C6EF5', '#F76707', '#12B886', '#AE3EC9', '#FD7E14', '#1098AD'];

export function catColors(name, kind) {
  if (kind === 'income') return INCOME;
  if (MAP[name]) return MAP[name];
  let h = 0;
  for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const ring = FALLBACK[h % FALLBACK.length];
  return { ring, bg: '#F1F3F5', fg: '#343A40' };
}
