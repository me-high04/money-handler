import { celebrate } from './Burst.jsx';
import { useId, useRef, useState } from 'react';
import Dialog from './Dialog.jsx';
import { api } from '../lib/api.js';
import { lei } from '../lib/format.js';
import { useData } from '../context.jsx';
import { humanError, useFeedback } from './Feedback.jsx';
import { savingsRoomError } from '../lib/savingsRoom.js';

export const toNum = (s) => Number(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));

// Pui bani deoparte sau scoți din economii. Sunt transferuri: nu apar la cheltuieli, doar scad / cresc soldul curent.
export default function SavingsDialog({ mode = 'in', savings = 0, available = null, preset, note: presetNote, onClose, onDone }) {
  const fb = useFeedback();
  const { refresh } = useData();
  const uid = useId();
  const [kind, setKind] = useState(mode);
  const [val, setVal] = useState(preset ? String(preset).replace('.', ',') : '');
  const [note, setNote] = useState(presetNote || '');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const dirty = Boolean(val.trim() && !preset) || Boolean(note.trim() && !presetNote);

  const save = async (e, finish) => {
    e.preventDefault();
    if (busyRef.current) return;
    const amount = toNum(val);
    if (!(amount > 0)) { setErr('Scrie suma în lei, de ex. 300.'); document.getElementById(`${uid}-v`)?.focus(); return; }
    if (kind === 'out' && amount > savings + 0.001) { setErr(`Ai doar ${lei(savings)} la economii.`); document.getElementById(`${uid}-v`)?.focus(); return; }
    if (kind === 'in' && available != null && amount > available + 0.005) { setErr(available > 0 ? `Ai doar ${lei(available)} în sold. Nu poți pune deoparte mai mult.` : 'Nu ai bani în sold de pus deoparte.'); document.getElementById(`${uid}-v`)?.focus(); return; }
    busyRef.current = true; setBusy(true); setErr(null);
    try {
      if (kind === 'in') { const room = await savingsRoomError(amount); if (room) { setErr(room); return; } }
      const mv = await api.addSavingsMove(kind === 'in' ? amount : -amount, note.trim());
      refresh(); onDone?.(); finish();
      if (kind === 'in') celebrate({ text: `🐷 +${lei(amount)} la economii`, color: '#7950F2', confetti: true });
      fb.ok(kind === 'in' ? `Ai pus ${lei(amount)} deoparte.` : `Ai scos ${lei(amount)} din economii. S-au întors în soldul curent.`, {
        ms: 5000, action: mv?.id ? { label: 'Anulează', run: async () => { try { await api.deleteSavingsMove(mv.id); refresh(); onDone?.(); } catch (e2) { fb.err(e2); } } } : undefined
      });
    } catch (e2) { setErr(humanError(e2)); } finally { busyRef.current = false; setBusy(false); }
  };

  return (
    <Dialog title={kind === 'in' ? 'Pune deoparte' : 'Scoate din economii'} onClose={onClose} dirty={dirty}>
      {(close, finish) => (
        <form className="stack" onSubmit={(e) => save(e, finish)} noValidate>
          <div className="seg seg-2" role="group" aria-label="Ce faci">
            {[['in', 'Pun deoparte'], ['out', 'Scot']].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setErr(null); }}>{l}</button>
            ))}
          </div>
          <label className="lbl">Suma (lei)
            <input id={`${uid}-v`} className="input input-big" data-autofocus inputMode="decimal" enterKeyHint="next" placeholder="300" value={val} aria-invalid={err ? true : undefined} onChange={(e) => setVal(e.target.value)} />
          </label>
          {err && <div className="field-err" role="alert">{err}</div>}
          <label className="lbl">Notă <span className="opt">(opțional)</span>
            <input className="input" autoCapitalize="sentences" enterKeyHint="done" placeholder={kind === 'in' ? 'ex. Din salariu' : 'ex. Pentru reparația mașinii'} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="small muted">
            {kind === 'in' ? `Banii trec din soldul curent la economii. Nu apar la cheltuieli.${available != null ? ` Poți pune cel mult ${lei(Math.max(0, available))}.` : ''}` : `Banii se întorc în soldul curent. Ai acum ${lei(savings)} la economii.`}
          </div>
          <button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Se salvează…' : kind === 'in' ? 'Pune deoparte' : 'Scoate din economii'}</button>
        </form>
      )}
    </Dialog>
  );
}

// „Cât ai acum în cont?” — o fotografie de pornire pentru soldul curent
export function OpeningDialog({ current, onClose, onDone }) {
  const fb = useFeedback();
  const { refresh } = useData();
  const uid = useId();
  const [bal, setBal] = useState(current?.opening_balance != null ? String(current.opening_balance).replace('.', ',') : '');
  const [sav, setSav] = useState(current?.savings_opening ? String(current.savings_opening).replace('.', ',') : '');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async (e, finish) => {
    e.preventDefault();
    const b = toNum(bal); const s = sav.trim() ? toNum(sav) : 0;
    if (!bal.trim() || Number.isNaN(b)) { setErr({ f: 'b', t: 'Scrie cât ai acum în cont (poate fi și 0).' }); document.getElementById(`${uid}-b`)?.focus(); return; }
    if (Number.isNaN(s) || s < 0) { setErr({ f: 's', t: 'Scrie o sumă sau lasă gol.' }); return; }
    setBusy(true); setErr(null);
    try { await api.saveOpening({ opening_balance: b, savings_opening: s }); refresh(); onDone?.(); finish(); fb.ok('Gata! De acum soldul se ține singur.'); }
    catch (e2) { setErr({ t: humanError(e2) }); } finally { setBusy(false); }
  };
  return (
    <Dialog title="Cât ai acum?" onClose={onClose} dirty={false}>
      {(close, finish) => (
        <form className="stack" onSubmit={(e) => save(e, finish)} noValidate>
          <div className="small muted">O singură dată: uită-te în aplicația băncii și scrie cât ai. De aici, soldul se calculează singur din ce încasezi și cheltui.</div>
          <label className="lbl">În cont, acum (lei)
            <input id={`${uid}-b`} className="input input-big" data-autofocus inputMode="decimal" placeholder="ex. 2.450" value={bal} aria-invalid={err?.f === 'b' || undefined} onChange={(e) => setBal(e.target.value)} />
          </label>
          {err?.f === 'b' && <div className="field-err">{err.t}</div>}
          <label className="lbl">Deja pus deoparte (lei) <span className="opt">(opțional)</span>
            <input className="input" inputMode="decimal" placeholder="ex. 5.000" value={sav} aria-invalid={err?.f === 's' || undefined} onChange={(e) => setSav(e.target.value)} />
          </label>
          {err?.f === 's' && <div className="field-err">{err.t}</div>}
          {err && !err.f && <div className="err" role="alert">{err.t}</div>}
          <button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Se salvează…' : 'Salvează'}</button>
        </form>
      )}
    </Dialog>
  );
}
