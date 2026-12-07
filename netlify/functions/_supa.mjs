// Apel către Supabase din funcțiile Netlify. Cheia publicabilă e publică (e și în aplicație);
// accesul real îl dă cheia personală „k” din link, verificată în baza de date.
const URL_ = (process.env.VITE_SUPABASE_URL || 'https://lzbjtngdbzenzwcnhbks.supabase.co').replace(/\/$/, '');
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_kz84NUJou5vqqWG_YAYTIw_9vbtuisE';

export async function rpc(fn, args) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json', 'Content-Profile': 'money' },
    body: JSON.stringify(args)
  });
  const text = await r.text();
  try { return { status: r.status, data: JSON.parse(text) }; } catch { return { status: r.status, data: { ok: false, error: text.slice(0, 200) } }; }
}

export const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
