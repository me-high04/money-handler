import { useState } from 'react';
import { api } from '../lib/api.js';
import { useLoad } from '../context.jsx';
import { useFeedback } from './Feedback.jsx';
import Icon from './Icon.jsx';

const BASE = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const PAY_URL = `${BASE}/rest/v1/rpc/ingest_payment`;
const BON_URL = `${BASE}/rest/v1/rpc/submit_receipt`;
const APP_BON = `${typeof window !== 'undefined' ? window.location.origin : ''}/bon?pending=1`;

function Copy({ label, value, secret }) {
  const fb = useFeedback();
  const copy = async () => { try { await navigator.clipboard.writeText(value); fb.ok(`Am copiat ${label.toLowerCase()}.`); } catch { fb.info('Nu pot copia automat. Ține apăsat pe text și copiază-l.'); } };
  return (
    <div className="copyrow">
      <span className="small muted" style={{ display: 'block' }}>{label}</span>
      <button type="button" className="copybtn" onClick={copy} aria-label={`Copiază ${label}`}>
        <code className={secret ? 'secret' : ''}>{value}</code>
        <Icon name="copy" size="1rem" />
      </button>
    </div>
  );
}

const ago = (iso) => { if (!iso) return 'încă nefolosită'; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 60 ? `folosită acum ${m} min` : m < 1440 ? `folosită acum ${Math.round(m / 60)} h` : `folosită acum ${Math.round(m / 1440)} zile`; };

// Setări → plăți Apple Pay intrate singure + bonuri trimise din Lidl Plus (scurtături iPhone)
export default function IngestSetup() {
  const fb = useFeedback();
  const [v, setV] = useState(0);
  const st = useLoad(() => api.ingestStatus(), [v]);
  const [token, setToken] = useState(null);
  const [busy, setBusy] = useState(false);

  const make = async () => {
    if (st.data) {
      const ok = await fb.confirm({ title: 'Faci o cheie nouă?', body: 'Cheia veche nu mai merge. Va trebui să o înlocuiești în ambele scurtături de pe iPhone.', confirm: 'Fă cheie nouă' });
      if (!ok) return;
    }
    setBusy(true);
    try { setToken(await api.createIngestToken()); setV((x) => x + 1); } catch (e) { fb.err(e); } finally { setBusy(false); }
  };
  const revoke = async () => {
    const ok = await fb.confirm({ title: 'Oprești plățile automate?', body: 'Scurtăturile de pe iPhone nu mai pot trimite nimic. Ce s-a trimis deja rămâne.', confirm: 'Oprește', danger: true });
    if (!ok) return;
    try { await api.revokeIngestToken(); setToken(null); setV((x) => x + 1); fb.ok('Oprit.'); } catch (e) { fb.err(e); }
  };

  return (
    <section className="card stack" aria-labelledby="h-ing">
      <h2 id="h-ing" className="sec-title"><Icon name="share" /> Automat de pe iPhone</h2>
      <div className="small muted">Plățile cu Apple Pay intră singure în aplicație, pe categorii. Ce nu recunosc apare la „De verificat”. Bonurile din Lidl Plus le trimiți cu Distribuie.</div>
      <div className="setrow">
        <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
          <b style={{ display: 'block' }}>{st.data ? 'Cheia ta e activă' : 'Pasul 1: fă-ți cheia personală'}</b>
          <span className="small muted">{st.data ? ago(st.data.last_used_at) : 'Cu ea, scurtăturile trimit doar în contul tău. N-o da nimănui.'}</span>
        </span>
        <button type="button" className="btn sm blue" disabled={busy} aria-busy={busy} onClick={make}>{st.data ? 'Cheie nouă' : 'Fă cheia'}</button>
      </div>
      {token && (
        <div className="tip warn"><b>Copiaz-o acum:</b> din motive de siguranță n-o mai arăt după ce închizi pagina.</div>
      )}
      {(token || st.data) && (
        <>
          {token && <Copy label="Cheia ta (p_token)" value={token} secret />}
          <details className="fold" open={!!token}>
            <summary>Plăți Apple Pay · 5 pași în Scurtături</summary>
            <ol className="steps">
              <li>Deschide <b>Scurtături</b> → <b>Automatizare</b> → <b>+</b> → <b>Tranzacție</b>. Bifează cardurile tale din Wallet, alege <b>Rulează imediat</b>, apoi <b>Înainte</b> → <b>Automatizare goală nouă</b>.</li>
              <li>Adaugă acțiunea <b>Obține conținutul URL-ului</b> și pune adresa: <Copy label="URL plăți" value={PAY_URL} /></li>
              <li>Apasă pe săgeata acțiunii: <b>Metodă</b> = POST. La <b>Antete</b> adaugă două: <Copy label="apikey" value={KEY} /> și <code>Content-Profile</code> = <code>money</code>.</li>
              <li>La <b>Corp solicitare</b> alege <b>JSON</b> și adaugă câmpuri text: <code>p_token</code> = cheia ta; <code>p_merchant</code> = Intrare scurtătură → <b>Comerciant</b>; <code>p_amount</code> = Intrare scurtătură → <b>Sumă</b>; <code>p_card</code> = Intrare scurtătură → <b>Card</b> (opțional).</li>
              <li>Gata. Plătește ceva cu telefonul: în câteva secunde apare în Istoric, cu eticheta „Apple Pay”.</li>
            </ol>
          </details>
          <details className="fold">
            <summary>Bonuri din Lidl Plus · scurtătura „Money Handler”</summary>
            <ol className="steps">
              <li>În <b>Scurtături</b> → <b>+</b> fă o scurtătură nouă și numește-o <b>Money Handler</b>. La setările ei (i) pornește <b>Arată în foaia de partajare</b>, pentru <b>Imagini</b> și <b>PDF-uri</b>.</li>
              <li>Adaugă <b>Codifică Base64</b> (intrare: Intrare scurtătură; Linii noi: Niciuna).</li>
              <li>Adaugă <b>Obține conținutul URL-ului</b> cu: <Copy label="URL bonuri" value={BON_URL} /> Metodă POST, aceleași două antete, corp JSON: <code>p_token</code> = cheia ta, <code>p_data</code> = <b>Text codificat Base64</b>.</li>
              <li>La final adaugă <b>Deschide URL-urile</b>: <Copy label="Deschide aplicația" value={APP_BON} /></li>
              <li>Folosire: în Lidl Plus deschizi bonul → <b>Distribuie</b> → <b>Money Handler</b>. Se deschide aplicația cu bonul deja citit. Dacă plata a intrat prin Apple Pay, bonul o înlocuiește (fără dublură).</li>
            </ol>
          </details>
          {st.data && <button type="button" className="btn sm danger-ghost" style={{ alignSelf: 'flex-start' }} onClick={revoke}>Oprește plățile automate</button>}
        </>
      )}
    </section>
  );
}
