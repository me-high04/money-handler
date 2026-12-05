// Citirea unui bon fiscal digital (PDF sau text), fără AI.
// Bonurile fiscale românești au o formă standard: produs + preț pe rând, cantități „2 x 4,49”,
// reduceri cu minus, apoi TOTAL. Parserul de mai jos e tolerant la variațiile dintre magazine.
import { normalize } from './parser.js';

const MONEY = '-?\\d{1,5}(?:[.,]\\d{3})*[.,]\\d{2}';
const toNum = (s) => {
  let v = String(s).trim();
  // 1.234,56 sau 1,234.56 → 1234.56
  if (/[.,]\d{3}[.,]\d{2}$/.test(v)) v = v.replace(/[.,](?=\d{3}[.,])/g, '');
  return Number(v.replace(',', '.'));
};

// Rânduri care nu sunt produse
const SKIP = [
  /^sub\s*total/i, /^total/i, /\btva\b/i, /^card\b/i, /numerar/i, /^rest\b/i, /bon\s*fiscal/i, /\bc\.?\s*i\.?\s*f\b/i,
  /cod\s*fiscal/i, /^nr\.?\s/i, /^data\b/i, /^ora\b/i, /^casa\b/i, /casier/i, /^id\s*unic/i, /^z\s*:/i, /^bf\b/i,
  /^plata/i, /^achitat/i, /^tranzac/i, /^aut/i, /^mastercard|^visa|^maestro/i, /^puncte/i,
  /^str\.|^strada|^sos\.|^bd\.|^bulevardul|^jud\.|^municipiul|^sector/i, /^reg\.?\s*com/i, /^j\d{2}\//i
];
const DISCOUNT = /(discount|reducere|redus|reducer|promo|cupon|voucher|lidl\s*plus|card client|economi|avantaj|oferta|rabat|bonus)/i;

const STORES = [
  ['lidl', 'Lidl'], ['kaufland', 'Kaufland'], ['mega image', 'Mega Image'], ['carrefour', 'Carrefour'], ['profi', 'Profi'],
  ['penny', 'Penny'], ['auchan', 'Auchan'], ['cora', 'Cora'], ['selgros', 'Selgros'], ['metro', 'Metro'], ['dm drogerie', 'dm'],
  ['la doi pasi', 'La doi pași'], ['annabella', 'Annabella'], ['freshful', 'Freshful'], ['sezamo', 'Sezamo'], ['emag', 'eMAG'],
  ['catena', 'Catena'], ['mega', 'Mega Image'], ['dona', 'Dona'], ['sensiblu', 'Sensiblu'], ['help net', 'Help Net'], ['dedeman', 'Dedeman'], ['ikea', 'IKEA']
];

/** Rândurile de text dintr-un PDF, reconstruite după poziția pe pagină. */
export async function extractPdfLines(file) {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { items } = await page.getTextContent();
    // grupează bucățile de text cu același y (toleranță 2pt), apoi le ordonează pe x
    const rows = [];
    for (const it of items) {
      if (!it.str.trim()) continue;
      const y = it.transform[5], x = it.transform[4];
      let row = rows.find((r) => Math.abs(r.y - y) < 2.5);
      if (!row) rows.push((row = { y, parts: [] }));
      row.parts.push({ x, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) lines.push(r.parts.sort((a, b) => a.x - b.x).map((q) => q.s).join(' ').replace(/\s+/g, ' ').trim());
  }
  return lines;
}

/** Rândurile de text dintr-o imagine (PNG/JPG din Lidl Plus etc.), cu OCR local în browser. */
export async function extractImageLines(file, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const base = `${window.location.origin}/ocr`;
  const worker = await createWorker('ron', 1, {
    workerPath: `${base}/worker.min.js`,
    corePath: base,
    langPath: base,
    logger: (m) => m.status === 'recognizing text' && onProgress?.(Math.round(m.progress * 100))
  });
  try {
    const img = await prepareImage(file);
    const { data } = await worker.recognize(img);
    const lines = data.text.split('\n').map((l) => l.trim()).filter(Boolean);
    globalThis.__receiptOcr = lines; // pentru depanare (ultimul bon citit)
    return lines;
  } finally {
    await worker.terminate();
  }
}

// Pregătirea imaginii pentru OCR:
// - folosim doar canalul roșu: textul negru/albastru rămâne închis, iar ștampilele roșii/roz („COPY”) dispar
// - imaginile mici (bonuri trimise ca poză mică, ~400 px) le mărim de 2× și le facem alb-negru curat
async function prepareImage(file) {
  const bmp = await createImageBitmap(file);
  const small = bmp.width < 700;
  const scale = small ? 2 : 1;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let v = d[i]; // canalul roșu
    if (small) v = v > 150 ? 255 : 0;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * @param {string[]} lines
 * @returns {{store: string|null, date: string|null, total: number|null, items: {name: string, qty: number, price: number}[]}}
 */
export function parseReceipt(lines) {
  const clean = lines
    .map((l) => l.replace(/\s+/g, ' ').trim()
      // OCR: „8, 98” → „8,98”; „O” în loc de 0 în prețuri
      .replace(/(\d)\s*([.,])\s+(\d{2})\b/g, '$1$2$3')
      .replace(/(\d[.,]\d)[Oo]\b/g, '$10')
      .replace(/\b[Oo]([.,]\d{2})\b/g, '0$1')
      // minus scris altfel: „–1,00”, „— 1,00”, „1,00-” (minus după sumă), „- 1,00”
      .replace(/[\u2010-\u2015\u2212~]/g, '-')
      .replace(/-\s+(\d)/g, '-$1')
      .replace(/(\d[.,]\d{2})-(?=\s|$|\s*[A-Ea-e]\b)/g, '-$1'))
    .filter(Boolean);
  const all = normalize(clean.join(' '));

  const store = STORES.find(([k]) => all.includes(k))?.[1] || null;

  let date = null;
  for (const l of clean) {
    const m = l.match(/\b(\d{2})[./-](\d{2})[./-](\d{4})\b/) || l.match(/\b(\d{4})[./-](\d{2})[./-](\d{2})\b/);
    if (m) {
      date = m[1].length === 4 ? `${m[1]}-${m[2]}-${m[3]}` : `${m[3]}-${m[2]}-${m[1]}`;
      break;
    }
  }
  if (!date) {
    for (const l of clean) {
      const m = l.match(/\bdata\b\D{0,3}(\d{2})[./-](\d{2})[./-](\d{2})\b/i) || l.match(/\b(\d{2})[./-](\d{2})[./-](\d{2})\b(?=\s+(?:ora|\d{2}:\d{2}))/i);
      if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) { date = `20${m[3]}-${m[2]}-${m[1]}`; break; }
    }
  }

  // Totalul: OCR-ul poate citi greșit cifrele mari de la TOTAL, așa că îl verificăm cu Subtotal și CARD/NUMERAR
  const votes = [];
  for (const l of clean) {
    if (/total\s*tva/i.test(l)) continue;
    const m = l.match(new RegExp(`^\\s*(sub\\s*total|total|card|numerar|plata)\\b[^\\d-]*(${MONEY})\\s*$`, 'i'));
    if (m) votes.push({ kind: m[1].toLowerCase().replace(/\s/g, ''), v: toNum(m[2]) });
  }
  const count = (v) => votes.filter((x) => Math.abs(x.v - v) < 0.005).length;
  const totalLine = votes.find((x) => x.kind === 'total');
  let total = totalLine ? totalLine.v : votes[0]?.v ?? null;
  const best = [...votes].sort((a, b) => count(b.v) - count(a.v))[0];
  if (best && count(best.v) >= 2 && (!totalLine || count(totalLine.v) < 2)) total = best.v;

  const items = [];
  let pendingName = null; // nume fără preț pe același rând (prețul vine pe rândul următor)
  let pendingQty = null; // „2.000 BUC x 4,49” deasupra numelui
  const qtyRe = new RegExp(`^(\\d+(?:[.,]\\d{1,3})?)\\s*(?:buc|bc|kg|g|l|ml|pcs)?\\.?\\s*[x*×%]\\s*(${MONEY})(?:\\s*=?\\s*(${MONEY}))?\\s*[A-Ea-e]?$`, 'i');
  const itemRe = new RegExp(`^(.*?\\p{L}.*?)\\s+(${MONEY})\\s*(?:[A-Ea-e]|lei)?$`, 'u');

  for (let i = 0; i < clean.length; i++) {
    const l = clean[i];
    if (/^\s*total\b/i.test(l) && !/total\s*tva/i.test(l)) break; // după TOTAL nu mai sunt produse

    const q = l.match(qtyRe);
    if (q) {
      const qty = toNum(q[1]);
      const lineTotal = q[3] ? toNum(q[3]) : Math.round(qty * toNum(q[2]) * 100) / 100;
      const last = items[items.length - 1];
      const next = clean[i + 1]?.match(itemRe);
      const nextIsThisItem = next && Math.abs(toNum(next[2]) - lineTotal) < 0.011;
      // „sigur” = prețul e confirmat de cantitate × preț unitar (nu-l atinge corecția automată)
      const sure = !!q[3] && Math.abs(Math.round(qty * toNum(q[2]) * 100) / 100 - lineTotal) < 0.011;
      // rândul următor e un produs cu preț (formatul Lidl: cantitatea deasupra produsului) → cantitatea e a lui;
      // un „nume” rămas deasupra (ex. antetul coloanei „Lei”) nu e produs
      const nextIsItem = !!next && !DISCOUNT.test(next[1]) && !SKIP.some((r) => r.test(clean[i + 1]));
      if (pendingName && !nextIsThisItem && !nextIsItem && !HEADER.test(pendingName)) { items.push({ name: pendingName, qty, price: lineTotal, sure }); pendingName = null; }
      else if (!nextIsThisItem && last && last.qty === 1 && Math.abs(last.price - lineTotal) < 0.011) { last.qty = qty; last.sure = true; } // cantitatea vine sub produs
      else { pendingQty = { qty, lineTotal, unit: toNum(q[2]), kg: /kg|g\b|l\b|ml/i.test(l) }; pendingName = null; }
      continue;
    }
    if (SKIP.some((r) => r.test(l))) { pendingName = null; continue; }
    // cod de bare (EAN) sub produs: doar cifre (OCR mai pune 1–2 litere greșite)
    if (/^[0-9a-z]{8,14}$/i.test(l.replace(/\s/g, '')) && (l.match(/\d/g) || []).length >= 7) continue;
    // „4 X 2,59 10,36” citit strâmb de OCR („4% 2,53 10,36”): rând fără litere, cu mai multe sume → totalul e ultima sumă
    if (pendingName && !/\p{L}{2,}/u.test(l)) {
      const sums = l.match(new RegExp(MONEY, 'g'));
      if (sums && sums.length >= 2) {
        const q0 = l.match(/^\s*(\d+(?:[.,]\d{1,3})?)/);
        items.push({ name: pendingName, qty: q0 ? toNum(q0[1]) : 1, price: toNum(sums[sums.length - 1]) });
        pendingName = null;
        continue;
      }
    }

    // rând doar cu o sumă: reducere (negativă sau după un rând „Reducere…”) sau prețul produsului de deasupra
    const lone = l.match(new RegExp(`^(${MONEY})\\s*(?:[A-Ea-e]|lei)?$`));
    if (lone) {
      const v = toNum(lone[1]);
      const last = items[items.length - 1];
      if ((v < 0 || (pendingName && DISCOUNT.test(pendingName))) && last) discount(last, Math.abs(v));
      else if (pendingName && v > 0) items.push({ name: pendingName, qty: pendingQty?.qty || 1, price: v });
      pendingName = null; pendingQty = null;
      continue;
    }

    const m = l.match(itemRe);
    if (m) {
      const name = m[1].replace(/\s+\d+[.,]?\d*\s*(x|buc)?\s*$/i, '').trim();
      const price = toNum(m[2]);
      if (price < 0 || DISCOUNT.test(name)) {
        // reducere → se scade din produsul de deasupra
        const last = items[items.length - 1];
        if (last) discount(last, Math.abs(price));
        pendingName = null;
        continue;
      }
      const confirmed = !!pendingQty && Math.abs(pendingQty.lineTotal - price) <= 0.01;
      if (pendingQty && !confirmed) {
        // cantitate × preț unitar ≠ prețul tipărit: de obicei OCR a citit greșit cantitatea („2,000” → „2,800”).
        // Păstrăm prețul tipărit și refacem cantitatea; varianta calculată rămâne de rezervă, verificată cu totalul.
        const q2 = pendingQty.unit ? price / pendingQty.unit : pendingQty.qty;
        const qty = Math.abs(q2 - Math.round(q2)) < 0.02 ? Math.round(q2) : Math.round(q2 * 1000) / 1000;
        items.push({ name, qty: qty || pendingQty.qty, price, alt: pendingQty.lineTotal, sure: false });
      } else {
        items.push({ name, qty: pendingQty?.qty || 1, price, sure: confirmed });
      }
      pendingQty = null;
      pendingName = null;
      continue;
    }
    // rând doar cu text: poate fi numele unui produs cu prețul pe rândul următor
    if (/\p{L}{3,}/u.test(l) && l.length < 60) pendingName = l;
  }

  const out = items.filter((it) => it.price > 0);
  useAltIfItFixesTotal(out, total);
  autocorrect(out, total);
  return { store, date, total, items: out.map(({ sure, alt, ...it }) => it) };
}

// reducerea se scade din produsul de deasupra (și din varianta lui de rezervă)
function discount(it, v) {
  it.price = Math.round((it.price - v) * 100) / 100;
  if (it.alt != null) it.alt = Math.round((it.alt - v) * 100) / 100;
}

// Dacă totalul nu iese, iar folosirea cantitate × preț unitar la UN SINGUR produs îl face exact, o folosim pe aceea
function useAltIfItFixesTotal(items, total) {
  if (total == null) return;
  const sum = items.reduce((a, i) => a + i.price, 0);
  if (Math.abs(sum - total) < 0.005) return;
  const hits = items.filter((it) => it.alt != null && Math.abs(sum - it.price + it.alt - total) < 0.005);
  if (hits.length === 1) { const it = hits[0]; it.price = it.alt; it.sure = true; }
}

// OCR confundă uneori cifre (1↔7, 5↔6, 3↔8…). Dacă suma produselor nu bate cu totalul și o SINGURĂ
// cifră schimbată la un SINGUR produs face suma exactă, corectăm automat și marcăm produsul.
const CONFUSED = { 0: '869', 1: '74', 2: '7', 3: '85', 4: '1', 5: '63', 6: '58', 7: '12', 8: '3609', 9: '80' };
function autocorrect(items, total) {
  if (total == null || !items.length) return;
  const sum = items.reduce((a, i) => a + i.price, 0);
  const diff = Math.round((total - sum) * 100);
  if (diff === 0) return;
  const fixes = [];
  items.forEach((it, idx) => {
    if (it.sure) return;
    const cents = String(Math.round(it.price * 100));
    for (let k = 0; k < cents.length; k++) {
      for (const alt of CONFUSED[cents[k]] || '') {
        const v = Number(cents.slice(0, k) + alt + cents.slice(k + 1));
        if (v - Number(cents) === diff) fixes.push({ idx, v });
      }
    }
  });
  if (fixes.length === 1) {
    items[fixes[0].idx].price = fixes[0].v / 100;
    items[fixes[0].idx].corrected = true;
  }
}

// ---------- Categorisirea produselor ----------
// Dicționar de produse → subcategorie. Ce nu se potrivește rămâne la Supermarket.
// Alcool: înainte de restul (ex. „lichior de cafea” e alcool, nu cafea). Se pune la Alcool › La magazin.
const ALCOHOL = ['bere', 'beri', 'vin', 'vinuri', 'rom', 'vodka', 'votca', 'whisky', 'whiskey', 'gin', 'tequila', 'brandy', 'coniac', 'palinca', 'tuica', 'horinca', 'lichior', 'sampanie', 'prosecco', 'spumant', 'cidru', 'vermut', 'sangria', 'neumarkt', 'ciucas', 'ursus', 'timisoreana', 'bergenbier', 'silva', 'stella artois', 'heineken', 'tuborg', 'peroni', 'corona', 'carlsberg', 'skol', 'becks', 'staropramen', 'pilsner', 'leffe', 'grimbergen', 'jagermeister', 'jack daniel', 'johnnie walker', 'jameson', 'ballantine', 'bacardi', 'captain morgan', 'havana club', 'kraken', 'absolut', 'finlandia', 'smirnoff', 'stalinskaya', 'metaxa', 'alexandrion', 'martini', 'aperol', 'baileys', 'campari', 'jidvei', 'cotnari', 'murfatlar', 'recas', 'cramele', 'bax'];
// …dar nu „bere fără alcool”, „oțet de vin”, „esență de rom”, „ciocolată cu rom”
const NOT_ALCOHOL = ['fara alcool', 'zero alcool', 'alcohol free', 'alcoolfree', 'otet', 'esenta', 'aroma', 'ciocolata', 'praline', 'bomboane', 'savarina', 'baba', 'prajitura', 'tort', 'carnati', 'carnat', 'carnaciori', 'crenvursti', 'mici', 'mustar', 'paine', 'sos', 'marinata', 'marinada', 'drojdie', 'aluat', 'friptura', 'cascaval', 'branza', 'chipsuri', 'covrigei'];
// „cârnați de bere”, „pui la bere”, „sos cu vin”: băutura e doar ingredient sau pereche → mâncare
const AS_INGREDIENT = /\b(de|cu|la|in|pt|pentru)\s+(bere|vin|rom|whisky|coniac|lichior)\b/;

// antete de coloană care nu sunt produse
const HEADER = /^(lei|ron|pret|preț|valoare|cant\.?|cantitate|denumire|descriere|produs|articol)$/i;

const PRODUCTS = {
  'Îngrijire': ['sampon', 'gel de dus', 'gel dus', 'sapun', 'pasta de dinti', 'pasta dinti', 'periuta', 'apa de gura', 'deodorant', 'antiperspirant', 'crema', 'lotiune', 'balsam de par', 'balsam par', 'masca par', 'lame', 'aparat de ras', 'aparat ras', 'spuma de ras', 'spuma ras', 'gel de ras', 'servetele umede', 'absorbante', 'tampoane', 'dischete', 'betisoare', 'parfum', 'fond de ten', 'rimel', 'ruj', 'oja', 'nivea', 'dove', 'colgate', 'gillette', 'garnier', 'rexona', 'head shoulders', 'palmolive', 'elmex', 'sensodyne', 'axe', 'old spice', 'cien', 'balea'],
  'Casă & curățenie': ['detergent', 'balsam rufe', 'balsam de rufe', 'ariel', 'persil', 'lenor', 'perwoll', 'fairy', 'domestos', 'cif', 'clor', 'bref', 'solutie', 'spray curatat', 'bureti', 'burete', 'laveta', 'lavete', 'saci menaj', 'saci gunoi', 'saci de gunoi', 'hartie igienica', 'prosoape hartie', 'prosop hartie', 'prosop bucatarie', 'prosoape bucatarie', 'prosop bucat', 'prosop', 'sacosa', 'sacose', 'servetele', 'folie', 'hartie de copt', 'pungi', 'punga', 'bec', 'becuri', 'baterii', 'lumanari', 'odorizant', 'mr proper', 'vanish', 'calgon', 'finish', 'tablete vase', 'sare vase', 'w5', 'formil'],
  'Țigări & tutun': ['tigari', 'tigara', 'tutun', 'iqos', 'heets', 'terea', 'vuse', 'vape', 'foite', 'filtre tigari', 'marlboro', 'camel', 'kent', 'winston', 'lucky strike', 'pall mall', 'chesterfield', 'davidoff', 'dunhill', 'viceroy', 'rothmans', 'vogue', 'sobranie', 'parliament', 'sticks'],
  'Animale': ['pisici', 'pisica', 'caini', 'caine', 'catei', 'hrana uscata', 'hrana umeda', 'nisip', 'whiskas', 'felix', 'pedigree', 'friskies', 'purina', 'gourmet', 'sheba', 'perfect fit'],
  'Farmacie': ['vitamine', 'vitamina', 'paracetamol', 'nurofen', 'ibuprofen', 'plasturi', 'magneziu', 'algocalmin', 'strepsils', 'colebil'],
  'Patiserie': ['croissant', 'covrig', 'covrigi', 'placinta', 'merdenea', 'gogoasa', 'strudel', 'pateu cu', 'saratele', 'corn cu', 'cornulet'],
  'Cafea': ['cafea', 'espresso', 'capsule', 'nescafe', 'jacobs', 'lavazza', 'doncafe', 'tchibo', 'illy']
};

/**
 * Alege categoria unui produs de pe bon: reguli învățate → dicționar → Supermarket.
 * @returns {string|null} id-ul categoriei
 */
export function categorizeItem(name, { categories = [], rules = [] } = {}) {
  const n = normalize(name).replace(/\d+([.,]\d+)?\s*(%|g|kg|l|ml|buc)?/g, ' ').replace(/\s+/g, ' ').trim();
  const padded = ` ${n} `;
  const has = (kw) => padded.includes(` ${kw} `) || (kw.length >= 4 && !kw.includes(' ') && n.split(' ').some((w) => w.startsWith(kw)));

  const learned = [...rules].sort((a, b) => b.keyword.length - a.keyword.length).find((r) => has(normalize(r.keyword)));
  if (learned && categories.some((c) => c.id === learned.category_id)) return learned.category_id;

  const byName = (nm) => categories.find((c) => c.name === nm && c.kind === 'expense')?.id;
  if (ALCOHOL.some((k) => has(k)) && !NOT_ALCOHOL.some((k) => has(k)) && !/\b0[.,]0\b/.test(normalize(name)) && !AS_INGREDIENT.test(normalize(name))) {
    const id = byName('La magazin') || byName('Alcool');
    if (id) return id;
  }
  for (const [cat, kws] of Object.entries(PRODUCTS)) {
    if (kws.some((k) => has(k))) {
      const id = byName(cat);
      if (id) return id;
    }
  }
  return byName('Supermarket') || null;
}

/** Cheia pe care o învățăm când corectezi categoria unui produs: numele fără cantități. */
export function productKey(name) {
  const k = normalize(name).replace(/\d+([.,]\d+)?\s*(%|g|kg|l|ml|buc)?/g, ' ').replace(/\s+/g, ' ').trim();
  return k.split(' ').slice(0, 3).join(' ') || null;
}

/**
 * Ce produse din lista de cumpărături se găsesc pe bon.
 * Un element e „cumpărat” dacă fiecare cuvânt al lui (≥ 3 litere) apare la începutul unui cuvânt
 * dintr-un produs de pe bon (primele 5 litere, ca „lapte” ~ „LAPTE ZUZU”, „roșii” ~ „ROSII CHERRY”).
 */
export function matchShopping(items, productNames) {
  const prods = productNames.map((n) => normalize(n).split(/[^a-z0-9]+/).filter(Boolean));
  return items.filter((it) => {
    const words = normalize(it.text).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    if (!words.length) return false;
    return prods.some((pw) => words.every((w) => pw.some((p) => p.startsWith(w.slice(0, 5)) || w.startsWith(p.slice(0, 5)) && p.length >= 4)));
  });
}
