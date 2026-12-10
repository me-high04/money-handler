import { useEffect, useState } from 'react';
import Dialog from './Dialog.jsx';
import { useFeedback, humanError } from './Feedback.jsx';

const KINDS = [['problema', 'Ceva nu merge'], ['idee', 'Am o idee'], ['altceva', 'Altceva']];
const LS_LAST = 'mh-fb-last';     // ultima dată când am arătat întrebarea
const LS_FIRST = 'mh-fb-first';   // prima zi în aplicație
const WEEK = 7 * 24 * 3600 * 1000;
const get = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const set = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* nimic */ } };

// Trimite feedback anonim (fără nume, fără cont) prin Netlify Forms → ajunge pe mail.
async function send(tip, mesaj) {
  if (import.meta.env.VITE_MOCK === '1') return;
  const body = new URLSearchParams({ 'form-name': 'feedback', tip, mesaj, pagina: window.location.pathname });
  const r = await fetch('/feedback-form.html', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
  if (!r.ok) throw new Error(`Nu s-a trimis (${r.status}).`);
}

export default function FeedbackDialog({ onClose, weekly = false }) {
  const fb = useFeedback();
  const [kind, setKind] = useState('problema');
  const [text, setText] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e, finish) => {
    e.preventDefault();
    if (text.trim().length < 3) { setErr('Scrie câteva cuvinte.'); return; }
    setBusy(true); setErr(null);
    try { await send(kind, text.trim()); finish(); fb.ok('Mulțumim! Am primit mesajul.'); }
    catch (e2) { setErr(humanError(e2)); } finally { setBusy(false); }
  };
  return (
    <Dialog title={weekly ? 'Cum merge aplicația?' : 'Spune-ne ce crezi'} onClose={onClose} dirty={Boolean(text.trim())}>
      {(close, finish) => (
        <form className="stack" onSubmit={(e) => submit(e, finish)} noValidate>
          <div className="small muted">Anonim: nu trimitem numele, emailul sau datele tale. Doar ce scrii aici.</div>
          <div className="seg" role="group" aria-label="Despre ce e vorba">
            {KINDS.map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}
          </div>
          <label className="lbl">{kind === 'problema' ? 'Ce n-a mers sau ce a fost greu de înțeles?' : kind === 'idee' ? 'Ce ai vrea să facă aplicația?' : 'Spune-ne orice'}
            <textarea className="input" data-autofocus rows={5} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={kind === 'problema' ? 'ex. Nu găsesc unde schimb categoria unei cheltuieli' : 'ex. Aș vrea să văd cât cheltui pe weekend'} />
          </label>
          {err && <div className="field-err" role="alert">{err}</div>}
          <button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Se trimite…' : 'Trimite'}</button>
          {weekly && <button type="button" className="btn ghost sm" onClick={close}>Nu acum</button>}
        </form>
      )}
    </Dialog>
  );
}

// O dată pe săptămână (după prima săptămână de folosire), pe Acasă
export function WeeklyFeedback() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (import.meta.env.VITE_MOCK === '1' && !/[?&]fb=1/.test(window.location.search)) return undefined;
    const now = Date.now();
    const force = /[?&]fb=1/.test(window.location.search);
    if (!force) {
      if (!get(LS_FIRST)) { set(LS_FIRST, now); return undefined; }
      if (now - get(LS_FIRST) < WEEK || now - get(LS_LAST) < WEEK) return undefined;
    }
    // după ecranul de pornire și după ce s-a încărcat pagina
    const t = setTimeout(() => { if (!document.querySelector('.splash, .dialog-backdrop, .tour')) { set(LS_LAST, Date.now()); setOpen(true); } }, 4000);
    return () => clearTimeout(t);
  }, []);
  return open ? <FeedbackDialog weekly onClose={() => setOpen(false)} /> : null;
}
