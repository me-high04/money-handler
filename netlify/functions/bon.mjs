import { rpc, json } from './_supa.mjs';

// POST /api/bon?k=CHEIA — bonul (PDF/poză) trimis direct ca fișier din scurtătura „Money Handler”.
export default async (req) => {
  const url = new URL(req.url);
  const k = url.searchParams.get('k');
  if (!k) return json({ ok: false, error: 'Lipsește cheia din link.' }, 400);
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length) return json({ ok: false, error: 'Fișier gol' }, 400);
  if (buf.length > 5 * 1024 * 1024) return json({ ok: false, error: 'Bonul e prea mare (max 5 MB).' }, 413);
  let data = buf.toString('base64');
  // dacă scurtătura a trimis deja base64 (varianta veche), îl lăsăm așa
  const asText = buf.toString('latin1').trim();
  if (/^[A-Za-z0-9+/=\s]+$/.test(asText) && asText.length > 100) data = asText.replace(/\s+/g, '');
  const ct = (req.headers.get('content-type') || '').split(';')[0];
  const name = url.searchParams.get('name') || (ct === 'application/pdf' ? 'bon.pdf' : ct.startsWith('image/') ? `bon.${ct.split('/')[1]}` : 'bon');
  const { status, data: res } = await rpc('submit_receipt', { p_token: k, p_data: data, p_name: name });
  return json(res, status >= 400 ? status : res?.ok === false ? 400 : 200);
};

export const config = { path: '/api/bon' };
