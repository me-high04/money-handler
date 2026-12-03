import { useId, useRef, useState } from 'react';
import Dialog from './Dialog.jsx';
import CategorySelect from './CategorySelect.jsx';
import { api } from '../lib/api.js';
import { useData } from '../context.jsx';
import { humanError, useFeedback } from './Feedback.jsx';

const toNum = (s) => Number(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
const fmt = (n) => String(Number(n)).replace('.', ',');

// Modifici tot la o tranzacție: tip, sumă, ce a fost, data, categoria
export default function EditTransaction({ t, onClose }) {
  const { refresh, label } = useData();
  const fb = useFeedback();
  const uid = useId();
  const init = { type: t.type, amount: fmt(t.amount), note: t.note || '', date: t.occurred_on, category_id: t.category_id || '' };
  const [f, setF] = useState(init);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(init);

  const save = async (e, finish) => {
    e.preventDefault();
    if (busyRef.current) return;
    const amount = toNum(f.amount);
    if (!(amount > 0)) { setErr({ f: 'amount', t: 'Scrie suma, de ex. 45 sau 12,50.' }); document.getElementById(`${uid}-amount`)?.focus(); return; }
    if (!f.date) { setErr({ f: 'date', t: 'Alege data.' }); document.getElementById(`${uid}-date`)?.focus(); return; }
    busyRef.current = true; setBusy(true); setErr(null);
    try {
      await api.updateTransaction(t.id, { type: f.type, amount, note: f.note.trim() || null, occurred_on: f.date, category_id: f.category_id || null });
      refresh();
      fb.ok(`Salvat: ${f.note.trim() || label(f.category_id || null)}, ${f.type === 'income' ? '+' : '−'}${fmt(amount)} lei.`);
      finish();
    } catch (e2) { setErr({ t: humanError(e2) }); } finally { busyRef.current = false; setBusy(false); }
  };

  return (
    <Dialog title="Modifică tranzacția" onClose={onClose} dirty={dirty}>
      {(close, finish) => (
        <form className="stack" onSubmit={(e) => save(e, finish)} noValidate>
          <div className="seg seg-2" role="group" aria-label="Tip">
            {[['expense', 'Cheltuială'], ['income', 'Venit']].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={f.type === k} className={f.type === k ? 'on' : ''} onClick={() => setF({ ...f, type: k, category_id: k === t.type ? init.category_id : '' })}>{l}</button>
            ))}
          </div>
          <label className="lbl">Sumă (lei)
            <input id={`${uid}-amount`} className="input input-big" data-autofocus inputMode="decimal" enterKeyHint="next" value={f.amount} aria-invalid={err?.f === 'amount' || undefined} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </label>
          {err?.f === 'amount' && <div className="field-err">{err.t}</div>}
          <label className="lbl">Ce a fost <span className="opt">(opțional)</span>
            <input className="input" autoCapitalize="sentences" enterKeyHint="next" placeholder="ex. Cafea cu Andrei" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <label className="lbl" style={{ flex: '1 1 9rem' }}>Data
              <input id={`${uid}-date`} className="input" type="date" value={f.date} aria-invalid={err?.f === 'date' || undefined} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </label>
            <label className="lbl" style={{ flex: '2 1 11rem' }}>Categorie
              <CategorySelect kind={f.type} value={f.category_id} onChange={(v) => setF({ ...f, category_id: v })} />
            </label>
          </div>
          {err?.f === 'date' && <div className="field-err">{err.t}</div>}
          {err && !err.f && <div className="err" role="alert">{err.t}</div>}
          {t.paid_from_goal && <div className="small muted">E plătită din banii strânși pentru un obiectiv; dacă schimbi suma, se schimbă și cât ai strâns.</div>}
          <button className="btn" disabled={busy || !dirty} aria-busy={busy}>{busy ? 'Se salvează…' : 'Salvează modificările'}</button>
        </form>
      )}
    </Dialog>
  );
}
