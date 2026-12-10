import { savingsRoomError } from '../lib/savingsRoom.js';
import { useRef, useState } from 'react';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { lei } from '../lib/format.js';
import { monthsUntil, MONTHS } from '../lib/dates.js';
import { Ring } from './Charts.jsx';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';
import { Skeleton } from './Info.jsx';
import { humanError, useFeedback, useUnsavedWarning } from './Feedback.jsx';

const toNum = (s) => Number(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
const monthName = (iso) => { const [y, m] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };

// Obiective pentru casă, strânse împreună. Fiecare contribuție e o cheltuială a celui care pune banii (la Economii / Obiective).
export default function HouseholdGoals({ household, colorOf, meId }) {
  const fb = useFeedback();
  const { refresh } = useData();
  const [v, setV] = useState(0);
  const goals = useLoad(() => Promise.all([api.householdGoals(), api.householdGoalTotals()]), [v]);
  const [adding, setAdding] = useState(false);
  const reload = () => { setV((x) => x + 1); refresh(); };

  const [list, totals] = goals.data || [[], []];
  const active = list.filter((g) => g.status === 'active');
  const done = list.filter((g) => g.status === 'done');
  const savedOf = (id) => totals.filter((t) => t.goal_id === id).reduce((a, t) => a + Number(t.total), 0);
  const byPerson = (id) => household.members.map((m) => ({ ...m, total: Number(totals.find((t) => t.goal_id === id && t.user_id === m.user_id)?.total || 0) }));

  return (
    <section className="stack" aria-labelledby="h-hgoals" style={{ gap: 12 }}>
      <div className="sec-head">
        <h2 id="h-hgoals" className="sec-title"><Icon name="target" /> Obiective comune {goals.data && active.length > 0 && <span className="count">{active.length}</span>}</h2>
        <button type="button" className="btn sm blue" onClick={() => setAdding(true)}><Icon name="plus" size="1rem" /> Obiectiv comun</button>
      </div>
      {!goals.data && !goals.error && <div className="card"><Skeleton lines={3} /></div>}
      {goals.error && <div className="err" role="alert">{humanError(goals.error)}</div>}
      {goals.data && !active.length && (
        <div className="card empty stack" style={{ alignItems: 'center' }}>
          <span>Strângeți împreună pentru ceva de casă (ex. „Canapea nouă, 3.500 lei”). Fiecare pune când poate, iar banii trec din soldul lui la economii.</span>
          <button type="button" className="btn sm blue" onClick={() => setAdding(true)}><Icon name="plus" size="1rem" /> Primul obiectiv comun</button>
        </div>
      )}
      {active.length > 0 && (
        <div className="grid3" style={{ alignItems: 'start' }}>
          {active.map((g) => <HGoalCard key={g.id} g={g} saved={savedOf(g.id)} people={byPerson(g.id)} colorOf={colorOf} meId={meId} onChanged={reload} />)}
        </div>
      )}
      {done.length > 0 && (
        <details className="fold">
          <summary>Atinse · {done.length}</summary>
          {done.map((g) => <div key={g.id} className="subrow"><b className="ellipsis" style={{ flex: '1 1 8rem', minWidth: 0 }}>{g.name}</b><span className="badge ok"><Icon name="check" size="0.85rem" /> {lei(savedOf(g.id))}</span></div>)}
        </details>
      )}
      {adding && <NewHGoal household={household} onClose={() => setAdding(false)} onSaved={(n) => { fb.ok(`„${n}” e acum obiectiv comun. Îl vedeți amândoi.`); reload(); }} />}
    </section>
  );
}

function HGoalCard({ g, saved, people, colorOf, meId, onChanged }) {
  const fb = useFeedback();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const inputRef = useRef(null);
  const target = Number(g.target_amount);
  const left = Math.max(0, target - saved);
  const months = g.deadline ? monthsUntil(g.deadline) : null;
  const perMonth = months && left ? Math.ceil(left / months) : null;
  const n = people.length || 1;
  useUnsavedWarning(Boolean(open && val));

  const put = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const amount = toNum(val);
    if (!(amount > 0)) { setErr('Scrie suma în lei, de ex. 200.'); inputRef.current?.focus(); return; }
    const room = await savingsRoomError(amount);
    if (room) { setErr(room); inputRef.current?.focus(); return; }
    busyRef.current = true; setBusy(true); setErr(null);
    try {
      const tx = await api.contributeHouseholdGoal(g.id, amount);
      setVal(''); setOpen(false); onChanged();
      fb.ok(`Ai pus ${lei(amount)} pentru „${g.name}”. A trecut din soldul tău la economii.`, { ms: 5000, action: tx ? { label: 'Anulează', run: async () => { try { await api.deleteTransaction(tx); onChanged(); } catch (e2) { fb.err(e2); } } } : undefined });
    } catch (e2) { setErr(humanError(e2)); } finally { busyRef.current = false; setBusy(false); }
  };
  const finish = async () => {
    const ok = await fb.confirm({ title: `Gata cu „${g.name}”?`, body: `Îl mutați la „Atinse”. Ați strâns ${lei(saved)} din ${lei(target)}. Banii puși rămân la economiile fiecăruia.`, confirm: 'Da, l-am atins' });
    if (!ok) return;
    try { await api.updateHouseholdGoal(g.id, { status: 'done' }); onChanged(); fb.ok(`Felicitări! „${g.name}” e atins.`); } catch (e) { fb.err(e); }
  };
  const remove = async () => {
    const ok = await fb.confirm({ title: `Ștergi „${g.name}”?`, body: 'Obiectivul dispare pentru toată casa. Banii deja puși rămân la economiile fiecăruia.', confirm: 'Șterge obiectivul', danger: true });
    if (!ok) return;
    try { await api.deleteHouseholdGoal(g.id); onChanged(); fb.ok('Obiectivul a fost șters.'); } catch (e) { fb.err(e); }
  };

  return (
    <div className="card stack" style={{ padding: 22 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
        <Ring value={saved / target} color="#0CA678" size={76} />
        <div style={{ minWidth: 0, flex: '1 1 8rem' }}>
          <b style={{ display: 'block', fontSize: '1.0625rem' }}>{g.name}</b>
          <div className="small muted">{lei(saved)} din {lei(target)}</div>
          {saved >= target ? <span className="badge ok"><Icon name="check" size="0.85rem" /> Strâns tot</span>
            : months != null && perMonth ? <span className="badge">{lei(perMonth)}/lună împreună</span> : null}
        </div>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        {people.map((p) => (
          <div key={p.user_id}>
            <div className="small" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span className="ellipsis"><b>{p.display_name}</b>{p.user_id === meId ? ' (tu)' : ''}</span><span className="nowrap">{lei(p.total)}</span>
            </div>
            <div className="bar" style={{ marginTop: 4 }}><div style={{ width: `${saved ? Math.round((p.total / saved) * 100) : 0}%`, background: colorOf(p.user_id) }} /></div>
          </div>
        ))}
      </div>
      <div className="small muted">
        {g.deadline ? `Până în ${monthName(g.deadline)}` : 'Fără termen'}
        {perMonth && n > 1 ? ` · ~${lei(Math.ceil(perMonth / n))}/lună de fiecare, dacă împărțiți egal` : ''}
      </div>
      {!open ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn sm blue" style={{ flex: '1 1 8rem' }} onClick={() => { setOpen(true); setVal(perMonth && n > 1 ? String(Math.ceil(perMonth / n)) : ''); }}><Icon name="plus" size="1rem" /> Pun bani</button>
          {saved >= target
            ? <button type="button" className="btn sm ghost" style={{ flex: '1 1 8rem' }} onClick={finish}><Icon name="check" size="1rem" /> L-am atins</button>
            : <button type="button" className="iconbtn" aria-label={`Șterge obiectivul ${g.name}`} style={{ background: 'var(--bg)', color: 'var(--danger)' }} onClick={remove}><Icon name="trash" size="1.125rem" /></button>}
        </div>
      ) : (
        <form className="stack fold-in" style={{ gap: 8 }} onSubmit={put} noValidate>
          <label className="lbl">Cât pui acum? (lei)
            <input ref={inputRef} className="input input-big" autoFocus inputMode="decimal" enterKeyHint="done" value={val} aria-invalid={err ? true : undefined} placeholder="200" onChange={(e) => setVal(e.target.value)} />
          </label>
          {err && <div className="field-err" role="alert">{err}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button className="btn sm" style={{ flex: '1 1 8rem' }} disabled={busy} aria-busy={busy}>{busy ? 'Se salvează…' : 'Pune deoparte'}</button>
            <button type="button" className="btn sm ghost" onClick={() => { setOpen(false); setErr(null); setVal(''); }}>Anulează</button>
          </div>
          <div className="small muted">Banii trec din soldul tău curent la economii. Nu apar la cheltuieli.</div>
        </form>
      )}
    </div>
  );
}

function NewHGoal({ household, onClose, onSaved }) {
  const [f, setF] = useState({ name: '', target: '', deadline: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const dirty = Boolean(f.name.trim() || f.target.trim() || f.deadline);
  useUnsavedWarning(dirty);
  const save = async (e, finish) => {
    e.preventDefault();
    const target = toNum(f.target);
    if (!f.name.trim()) { setErr({ f: 'name', t: 'Scrie pentru ce strângeți.' }); document.getElementById('hg-name')?.focus(); return; }
    if (!(target > 0)) { setErr({ f: 'target', t: 'Scrie cât costă, în lei.' }); document.getElementById('hg-target')?.focus(); return; }
    if (busy) return;
    setBusy(true);
    try {
      await api.addHouseholdGoal(household.id, { name: f.name.trim(), target_amount: target, deadline: f.deadline ? `${f.deadline}-01` : null });
      onSaved(f.name.trim()); setF({ name: '', target: '', deadline: '' }); finish();
    } catch (e2) { setErr({ t: humanError(e2) }); } finally { setBusy(false); }
  };
  return (
    <Dialog title="Obiectiv comun nou" onClose={onClose} dirty={dirty}>
      {(close, finish) => (
        <form className="stack" onSubmit={(e) => save(e, finish)} noValidate>
          <label className="lbl">Pentru ce strângeți<input id="hg-name" className="input" data-autofocus placeholder="ex. Canapea nouă, Aspirator robot" value={f.name} aria-invalid={err?.f === 'name' || undefined} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          {err?.f === 'name' && <div className="field-err">{err.t}</div>}
          <label className="lbl">Cât costă (lei)<input id="hg-target" className="input input-big" inputMode="decimal" placeholder="3.500" value={f.target} aria-invalid={err?.f === 'target' || undefined} onChange={(e) => setF({ ...f, target: e.target.value })} /></label>
          {err?.f === 'target' && <div className="field-err">{err.t}</div>}
          <label className="lbl">Până când <span className="opt">(opțional)</span><input className="input" type="month" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></label>
          <div className="small muted">Îl vede toată casa. Cu termen, vă spun cât să puneți pe lună, împreună și fiecare.</div>
          {err && !err.f && <div className="err" role="alert">{err.t}</div>}
          <button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Se salvează…' : 'Adaugă obiectivul comun'}</button>
        </form>
      )}
    </Dialog>
  );
}
