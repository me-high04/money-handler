import { useState } from 'react';
import { api } from '../lib/api.js';
import { useLoad } from '../context.jsx';
import { useFeedback } from './Feedback.jsx';
import Icon from './Icon.jsx';

const ORIGIN = typeof window !== 'undefined' ? window.location.origin : '';
const LS = 'mh-ingest-key';
const readKey = () => { try { return localStorage.getItem(LS); } catch { return null; } };
const saveKey = (k) => { try { k ? localStorage.setItem(LS, k) : localStorage.removeItem(LS); } catch { /* nimic */ } };

function Copy({ label, value }) {
  const fb = useFeedback();
  const copy = async () => { try { await navigator.clipboard.writeText(value); fb.ok(`Am copiat ${label.toLowerCase()}.`); } catch { fb.info('Nu pot copia automat. Ține apăsat pe text și copiază-l.'); } };
  return (
    <div className="copyrow">
      <span className="small muted" style={{ display: 'block' }}>{label}</span>
      <button type="button" className="copybtn" onClick={copy} aria-label={`Copiază ${label}`}>
        <code>{value}</code>
        <Icon name="copy" size="1rem" />
      </button>
    </div>
  );
}

const ago = (iso) => { if (!iso) return 'încă n-a primit nimic'; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'a primit ceva chiar acum' : m < 60 ? `ultima dată acum ${m} min` : m < 1440 ? `ultima dată acum ${Math.round(m / 60)} h` : `ultima dată acum ${Math.round(m / 1440)} zile`; };

// Setări → plăți Apple Pay intrate singure + bonuri trimise din Lidl Plus (scurtături iPhone)
export default function IngestSetup() {
  const fb = useFeedback();
  const [v, setV] = useState(0);
  const st = useLoad(() => api.ingestStatus(), [v]);
  const [key, setKey] = useState(readKey);
  const [busy, setBusy] = useState(false);
  const active = !!st.data;
  const shownKey = active ? key : null;
  const pay = shownKey && `${ORIGIN}/api/plata?k=${shownKey}`;
  const bon = shownKey && `${ORIGIN}/api/bon?k=${shownKey}`;

  const make = async () => {
    if (active) {
      const ok = await fb.confirm({ title: 'Faci linkuri noi?', body: 'Linkurile vechi nu mai merg. Va trebui să le înlocuiești în scurtăturile de pe iPhone.', confirm: 'Fă linkuri noi' });
      if (!ok) return;
    }
    setBusy(true);
    try { const k = await api.createIngestToken(); saveKey(k); setKey(k); setV((x) => x + 1); } catch (e) { fb.err(e); } finally { setBusy(false); }
  };
  const revoke = async () => {
    const ok = await fb.confirm({ title: 'Oprești plățile automate?', body: 'Scurtăturile de pe iPhone nu mai pot trimite nimic. Ce s-a trimis deja rămâne.', confirm: 'Oprește', danger: true });
    if (!ok) return;
    try { await api.revokeIngestToken(); saveKey(null); setKey(null); setV((x) => x + 1); fb.ok('Oprit.'); } catch (e) { fb.err(e); }
  };

  return (
    <section className="card stack" aria-labelledby="h-ing">
      <h2 id="h-ing" className="sec-title"><Icon name="share" /> Automat de pe iPhone</h2>
      <div className="small muted">Plățile cu Apple Pay intră singure, pe categorii (ce nu recunosc ajunge la „De verificat”). Bonurile din Lidl Plus le trimiți cu Distribuie.</div>
      <div className="setrow">
        <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
          <b style={{ display: 'block' }}>{active ? 'Pornit' : 'Pasul 1: fă-ți linkurile personale'}</b>
          <span className="small muted">{active ? ago(st.data.last_used_at) : 'Sunt doar ale tale. Nu le da nimănui.'}</span>
        </span>
        <button type="button" className="btn sm blue" disabled={busy} aria-busy={busy} onClick={make}>{active ? 'Linkuri noi' : 'Fă linkurile'}</button>
      </div>
      {active && !shownKey && <div className="tip warn">Linkurile s-au făcut pe alt dispozitiv. Ca să le vezi aici, apasă „Linkuri noi” (apoi pune-le din nou în scurtături).</div>}
      {shownKey && (
        <>
          <details className="fold" open>
            <summary>Plăți Apple Pay · o dată, 2 minute</summary>
            <ol className="steps">
              <li>Copiază linkul: <Copy label="Linkul pentru plăți" value={pay} /></li>
              <li>În <b>Shortcuts</b> → <b>Automation</b> → <b>+</b> → <b>Transaction</b> (pe unele iPhone-uri: <b>Wallet</b>, „When any card is tapped”). Lasă toate cardurile, alege <b>Run Immediately</b> → <b>Next</b> → <b>New Blank Automation</b>.</li>
              <li><b>Add Action</b> → <b>Get Contents of URL</b> → lipește linkul. Apasă <b>&gt;</b>: <b>Method</b> = POST, <b>Request Body</b> = JSON.</li>
              <li><b>Add new field → Text</b> de două ori: <code>merchant</code> = Shortcut Input → <b>Merchant</b>; <code>amount</code> = Shortcut Input → <b>Amount</b>. (Dacă vezi doar Text, File Size…: apasă pe bulă → <b>Type</b> → <b>Transaction</b>.)</li>
              <li><b>Done</b>. Plătește ceva cu telefonul și uită-te în Istoric.</li>
            </ol>
          </details>
          <details className="fold">
            <summary>Bonuri din Lidl Plus · o dată, 1 minut</summary>
            <ol className="steps">
              <li>Copiază linkul: <Copy label="Linkul pentru bonuri" value={bon} /></li>
              <li>În <b>Shortcuts</b> → <b>+</b>, numește scurtătura <b>Money Handler</b>. Apasă <b>(i)</b> și pornește <b>Show in Share Sheet</b>.</li>
              <li><b>Get Contents of URL</b> → lipește linkul. <b>Method</b> = POST, <b>Request Body</b> = <b>File</b> → alege <b>Shortcut Input</b>.</li>
              <li><b>Open URLs</b> cu: <Copy label="Linkul care deschide aplicația" value={`${ORIGIN}/bon?pending=1`} /></li>
              <li>Folosire: Lidl Plus → bonul → <b>Distribuie</b> → <b>Money Handler</b>. Dacă plata a intrat deja prin Apple Pay, bonul o înlocuiește.</li>
            </ol>
          </details>
        </>
      )}
      {active && <button type="button" className="btn sm danger-ghost" style={{ alignSelf: 'flex-start' }} onClick={revoke}>Oprește plățile automate</button>}
    </section>
  );
}
