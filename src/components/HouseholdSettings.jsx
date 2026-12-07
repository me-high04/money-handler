import { useId, useMemo, useRef, useState } from 'react';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';
import { useData } from '../context.jsx';
import { api } from '../lib/api.js';
import { PEOPLE_COLORS, personColor, sharedCategoryIds } from '../lib/household.js';
import { humanError, useFeedback } from './Feedback.jsx';

const toNum = (s) => Number(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));

// Setările casei: numele casei, numele tău și culoarea, categoriile comune, bugetul lunar, codul, ieșirea
export default function HouseholdSettings({ household: h, meId, onClose, onChanged }) {
  const { categories } = useData();
  const fb = useFeedback();
  const uid = useId();
  const me = h.members.find((m) => m.user_id === meId) || h.members[0];
  const tops = useMemo(() => categories.filter((c) => c.kind === 'expense' && !c.parent_id && !c.is_savings), [categories]);
  const subsOf = (id) => categories.filter((c) => c.parent_id === id);

  // selecția curentă: din setările casei sau implicită (Supermarket, Casă & curățenie)
  const initialPicked = useMemo(() => {
    if (h.shared_category_ids?.length) return h.shared_category_ids;
    return sharedCategoryIds(categories, h);
  }, [categories, h]);
  const init = { name: h.name, me: me.display_name, color: personColor(h, meId), budget: h.monthly_budget ? String(h.monthly_budget).replace('.', ',') : '', picked: [...initialPicked].sort() };
  const [f, setF] = useState(init);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(init);
  const isPicked = (id) => f.picked.includes(id);

  const toggleTop = (c) => {
    const subIds = subsOf(c.id).map((s) => s.id);
    const on = isPicked(c.id);
    const rest = f.picked.filter((x) => x !== c.id && !subIds.includes(x));
    setF({ ...f, picked: (on ? rest : [...rest, c.id]).sort() });
  };
  const toggleSub = (s, parent) => {
    let p = f.picked;
    if (isPicked(parent.id)) p = [...p.filter((x) => x !== parent.id), ...subsOf(parent.id).map((x) => x.id)]; // desfacem „toată categoria”
    p = p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id];
    setF({ ...f, picked: [...new Set(p)].sort() });
  };

  const save = async (e, finish) => {
    e.preventDefault();
    if (busyRef.current) return;
    if (!f.name.trim()) { setErr({ f: 'name', t: 'Dă un nume casei.' }); document.getElementById(`${uid}-name`)?.focus(); return; }
    if (!f.me.trim()) { setErr({ f: 'me', t: 'Scrie cum vrei să apari.' }); document.getElementById(`${uid}-me`)?.focus(); return; }
    const budget = f.budget.trim() ? toNum(f.budget) : null;
    if (budget != null && !(budget > 0)) { setErr({ f: 'budget', t: 'Scrie o sumă în lei sau lasă gol.' }); document.getElementById(`${uid}-budget`)?.focus(); return; }
    if (!f.picked.length) { setErr({ f: 'cats', t: 'Alege cel puțin o categorie comună.' }); return; }
    busyRef.current = true; setBusy(true); setErr(null);
    try {
      await api.updateHousehold(h.id, { name: f.name.trim().slice(0, 60), monthly_budget: budget, shared_category_ids: f.picked });
      if (f.me.trim() !== me.display_name || f.color !== init.color) await api.updateMyMember({ display_name: f.me.trim().slice(0, 40), color: f.color });
      onChanged(); fb.ok('Setările casei sunt salvate.'); finish();
    } catch (e2) { setErr({ t: humanError(e2) }); } finally { busyRef.current = false; setBusy(false); }
  };

  const newCode = async () => {
    const ok = await fb.confirm({ title: 'Faci un cod nou?', body: `Codul vechi (${h.code}) nu mai merge. Cine e deja în casă rămâne. Dă codul nou doar cui vrei să intre.`, confirm: 'Fă cod nou' });
    if (!ok) return;
    try { const c = await api.regenerateHouseholdCode(); onChanged(); fb.ok(`Codul nou: ${c}`); } catch (e) { fb.err(e); }
  };
  const leave = async (finish) => {
    const ok = await fb.confirm({ title: `Ieși din „${h.name}”?`, body: 'Cheltuielile tale rămân la tine. Doar nu le mai vedeți împreună, iar ecranul Comun se golește. Poți intra din nou cu codul.', confirm: 'Ieși din casă', danger: true });
    if (!ok) return;
    try { await api.leaveHousehold(); finish(); onChanged(); fb.ok('Ai ieșit din casa comună.'); } catch (e) { fb.err(e); }
  };

  return (
    <Dialog title="Setările casei" onClose={onClose} dirty={dirty}>
      {(close, finish) => (
        <form className="stack" onSubmit={(e) => save(e, finish)} noValidate>
          <label className="lbl">Numele casei
            <input id={`${uid}-name`} className="input" data-autofocus value={f.name} maxLength={60} aria-invalid={err?.f === 'name' || undefined} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </label>
          {err?.f === 'name' && <div className="field-err">{err.t}</div>}

          <label className="lbl">Cum apari tu în casă
            <input id={`${uid}-me`} className="input" value={f.me} maxLength={40} aria-invalid={err?.f === 'me' || undefined} onChange={(e) => setF({ ...f, me: e.target.value })} />
          </label>
          {err?.f === 'me' && <div className="field-err">{err.t}</div>}
          <div className="stack" style={{ gap: 6 }}>
            <span className="lbl" id={`${uid}-col`}>Culoarea ta în grafice</span>
            <div className="swatches" role="radiogroup" aria-labelledby={`${uid}-col`}>
              {PEOPLE_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={f.color === c} aria-label={c} className={`swatch ${f.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setF({ ...f, color: c })}>
                  {f.color === c && <Icon name="check" size="1rem" stroke={3} />}
                </button>
              ))}
            </div>
          </div>
          <div className="small muted">Ceilalți: {h.members.filter((m) => m.user_id !== meId).map((m) => m.display_name).join(', ') || 'încă nimeni, dă-le codul de mai jos'}. Fiecare își schimbă singur numele.</div>

          <fieldset className="catpick" aria-invalid={err?.f === 'cats' || undefined}>
            <legend className="lbl">Ce cheltuieli sunt comune</legend>
            <div className="small muted">Doar acestea apar în Comun. Restul rămâne personal.</div>
            {tops.map((c) => {
              const subs = subsOf(c.id);
              const anySub = subs.some((s) => isPicked(s.id));
              return (
                <div key={c.id} className="catpick-group">
                  <label className="check"><input type="checkbox" checked={isPicked(c.id)} ref={(el) => { if (el) el.indeterminate = !isPicked(c.id) && anySub; }} onChange={() => toggleTop(c)} /> <b>{c.name}</b>{subs.length > 0 && <span className="small muted"> · toată categoria</span>}</label>
                  {subs.length > 0 && (
                    <div className="catpick-subs">
                      {subs.map((s) => (
                        <label key={s.id} className="check"><input type="checkbox" checked={isPicked(c.id) || isPicked(s.id)} onChange={() => toggleSub(s, c)} /> {s.name}</label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </fieldset>
          {err?.f === 'cats' && <div className="field-err">{err.t}</div>}

          <label className="lbl">Buget lunar pe casă (lei) <span className="opt">(opțional)</span>
            <input id={`${uid}-budget`} className="input" inputMode="decimal" placeholder="ex. 1.500" value={f.budget} aria-invalid={err?.f === 'budget' || undefined} onChange={(e) => setF({ ...f, budget: e.target.value })} />
          </label>
          {err?.f === 'budget' && <div className="field-err">{err.t}</div>}
          <div className="small muted">Pentru toate cheltuielile comune, împreună. Primiți avertisment la 80%.</div>

          {err && !err.f && <div className="err" role="alert">{err.t}</div>}
          <button className="btn" disabled={busy || !dirty} aria-busy={busy}>{busy ? 'Se salvează…' : 'Salvează setările'}</button>

          <div className="setrow" style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <span style={{ flex: '1 1 10rem', minWidth: 0 }}>
              <b style={{ display: 'block' }}>Cod de invitație: <span style={{ letterSpacing: '0.15em' }}>{h.code}</span></b>
              <span className="small muted">Îl dai celui cu care stai. Fă unul nou dacă nu vrei să mai intre nimeni cu cel vechi.</span>
            </span>
            <button type="button" className="btn sm ghost" onClick={newCode}>Fă cod nou</button>
          </div>
          <button type="button" className="btn sm danger-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => leave(finish)}>Ieși din casă</button>
        </form>
      )}
    </Dialog>
  );
}
