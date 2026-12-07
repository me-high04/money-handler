import { rpc, json } from './_supa.mjs';

// POST /api/plata?k=CHEIA  — trimis de automatizarea Wallet din Scurtături.
// Corpul poate fi JSON ({ merchant, amount, card } sau p_merchant/p_amount), formular sau text simplu.
const pick = (o, ...names) => { for (const n of names) for (const k of Object.keys(o || {})) if (k.toLowerCase() === n) return o[k]; return undefined; };

export default async (req) => {
  const url = new URL(req.url);
  const k = url.searchParams.get('k');
  if (!k) return json({ ok: false, error: 'Lipsește cheia din link. Copiază din nou linkul din Setări.' }, 400);
  let body = {};
  const raw = req.method === 'POST' ? await req.text() : '';
  try { body = JSON.parse(raw); } catch {
    const f = new URLSearchParams(raw);
    body = f.size ? Object.fromEntries(f) : { text: raw };
  }
  const q = Object.fromEntries(url.searchParams);
  let merchant = pick(body, 'merchant', 'p_merchant', 'comerciant') ?? pick(q, 'merchant', 'm');
  let amount = pick(body, 'amount', 'p_amount', 'suma', 'sumă') ?? pick(q, 'amount', 'a');
  const card = pick(body, 'card', 'p_card') ?? pick(q, 'card');
  // text simplu „Lidl 23,45 lei” — suma = ultimul număr, comerciantul = restul
  if (amount == null && typeof body.text === 'string' && body.text.trim()) {
    const t = body.text.trim();
    const m = t.match(/-?\d+(?:[.,]\d{1,2})?(?!.*\d)/);
    if (m) { amount = m[0]; merchant ??= t.replace(m[0], '').replace(/\b(lei|ron)\b/gi, '').trim(); }
  }
  const { status, data } = await rpc('ingest_payment', { p_token: k, p_merchant: merchant == null ? null : String(merchant), p_amount: amount == null ? null : String(amount), p_card: card == null ? null : String(card) });
  return json(data, status >= 400 ? status : data?.ok === false ? 400 : 200);
};

export const config = { path: '/api/plata' };
