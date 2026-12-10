import { savingsRoomError } from '../lib/savingsRoom.js';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Dialog from '../components/Dialog.jsx';
import Icon from '../components/Icon.jsx';
import Money from '../components/Money.jsx';
import WhatIf from '../components/WhatIf.jsx';
import SavingsTabs from '../components/SavingsTabs.jsx';
import Info, { Skeleton } from '../components/Info.jsx';
import { useFeedback, humanError, useUnsavedWarning } from '../components/Feedback.jsx';
import { TopBar } from '../components/Layout.jsx';
import { Ring } from '../components/Charts.jsx';
import { goalColor, goalTipText } from '../components/Pieces.jsx';
import { useData } from '../context.jsx';
import { useMonth } from '../lib/useMonth.js';
import { api } from '../lib/api.js';
import { monthStart, today, MONTHS } from '../lib/dates.js';
import { lei, leiR, num } from '../lib/format.js';
import Fit from '../components/Fit.jsx';

const toNum = (s) => Number(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
const monthName = (iso) => { const [y, m] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };

const STATUS = {
  atins: ['ok', 'Strâns tot'],
  nu_incape: ['warn', 'Nu încape la termen'],
  fara_bani: ['warn', 'Fără bani liberi'],
};

function GoalCard({ g, i, p, onChanged }) {
  const { savingsCat } = useData();
  const fb = useFeedback();
  const [mode, setMode] = useState(null); // 'add' | 'buy'
  const [val, setVal] = useState('');
  const [err, setErr] = useState(null);
  const saved = Number(g.saved);
  const v = saved / Number(g.target_amount);
  const warn = p?.status === 'nu_incape' || p?.status === 'fara_bani';
  const st = STATUS[p?.status] || (p ? ['ok', 'În grafic'] : null);
  const inputRef = useRef(null);
  useUnsavedWarning(Boolean(mode && val));

  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const act = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const amount = toNum(val);
    if (!(amount > 0)) { setErr('Scrie suma în lei, de ex. 200.'); inputRef.current?.focus(); return; }
    if (mode === 'buy') {
      const ok = await fb.confirm({ title: `Închizi „${g.name}”?`, body: <>Îl treci ca și cumpărat cu <b>{lei(amount)}</b>. {amount > saved ? <>Din banii strânși se acoperă {lei(saved)}, diferența de {lei(amount - saved)} intră la cheltuieli.</> : 'Banii strânși îl acoperă, nu se mai numără încă o dată la cheltuieli.'} Obiectivul dispare din listă.</>, confirm: 'Da, l-am cumpărat' });
      if (!ok) return;
    }
    if (mode === 'add') { const room = await savingsRoomError(amount); if (room) { setErr(room); inputRef.current?.focus(); return; } }
    busyRef.current = true; setBusy(true);
    try {
      if (mode === 'add') {
        await api.addTransaction({ type: 'expense', amount, category_id: savingsCat?.id || null, goal_id: g.id, note: `Pentru: ${g.name}`, occurred_on: today() });
        fb.ok(`Ai pus ${lei(amount)} pentru „${g.name}”.`);
      } else {
        // Achiziția: partea acoperită din banii strânși nu se mai numără o dată; diferența e cheltuială normală
        const fromGoal = Math.min(amount, saved);
        if (fromGoal > 0) await api.addTransaction({ type: 'expense', amount: fromGoal, category_id: null, goal_id: g.id, paid_from_goal: true, note: g.name, occurred_on: today() });
        if (amount > saved) await api.addTransaction({ type: 'expense', amount: amount - saved, category_id: null, note: `${g.name} (diferență)`, occurred_on: today() });
        await api.updateGoal(g.id, { status: 'bought' });
        fb.ok(`Felicitări! „${g.name}” e bifat.`);
      }
      setMode(null); setVal(''); setErr(null);
      onChanged();
    } catch (e2) { setErr(humanError(e2)); } finally { busyRef.current = false; setBusy(false); }
  };

  return (
    <div className="card stack" style={{ padding: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
        <Ring value={v} color={goalColor(i)} size={80} />
        <div className="fit-box" style={{ minWidth: 0, flex: '1 1 8rem' }}>
          <Fit as="div" wrap size="1.125rem" style={{ fontWeight: 700 }} text={g.name} />
          <div className="small muted">{num(saved)} din {lei(g.target_amount)}</div>
          {st && <span className={`badge ${st[0]}`} style={{ marginTop: 4 }}><Icon name={st[0] === 'warn' ? 'alert' : 'check'} size="0.85rem" /> {st[1]}</span>}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))', gap: 8, fontSize: '0.8125rem' }}>
        <div className="kv"><div className="muted">Termen</div><b>{g.deadline ? monthName(g.deadline) : 'fără termen'}</b></div>
        <div className="kv"><div className="muted">De pus pe lună</div><b>{p?.needed ? lei(p.needed) : p?.allocated ? lei(p.allocated) : '—'}</b></div>
      </div>
      <div className={`tip ${warn ? 'warn' : 'ok'}`}>{goalTipText(g, p)}</div>
      {!mode && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn sm blue" style={{ flex: '1 1 120px' }} onClick={() => { setMode('add'); setVal(p?.needed ? String(p.needed) : ''); }}><Icon name="plus" size="1rem" /> Pune bani</button>
          <button type="button" className="btn sm ghost" style={{ flex: '1 1 120px' }} onClick={() => setMode('buy')}><Icon name="check" size="1rem" /> Am cumpărat</button>
        </div>
      )}
      {mode && (
        <form onSubmit={act} className="stack fold-in" style={{ gap: 8 }} noValidate>
          <label className="lbl">{mode === 'add' ? 'Cât pui deoparte acum? (lei)' : 'Cât a costat până la urmă? (lei)'}
            <input ref={inputRef} className="input input-big" data-autofocus autoFocus inputMode="decimal" enterKeyHint="done" value={val} onChange={(e) => setVal(e.target.value)}
              aria-invalid={err ? true : undefined} placeholder={mode === 'add' ? '200' : String(g.target_amount)} />
          </label>
          {err && <div className="field-err" role="alert">{err}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button className="btn sm" style={{ flex: '1 1 140px' }} disabled={busy} aria-busy={busy}>{busy ? 'Se salvează…' : mode === 'add' ? 'Pune deoparte' : 'Închide obiectivul'}</button>
            <button type="button" className="btn sm ghost" onClick={() => { setMode(null); setErr(null); }}>Anulează</button>
          </div>
          <div className="small muted">{mode === 'add' ? 'Banii trec din soldul curent la economii. Nu apar la cheltuieli.' : 'Ce ai strâns nu se mai numără încă o dată la cheltuieli. Doar diferența, dacă a costat mai mult.'}</div>
        </form>
      )}
    </div>
  );
}

function GoalForm({ form, setForm, onSaved }) {
  const [msg, setMsg] = useState(null);
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);
  const add = async (e) => {
    e.preventDefault();
    const target = toNum(form.target);
    if (!form.name.trim()) { setMsg({ f: 'name', t: 'Scrie pentru ce strângi.' }); document.getElementById('gf-name')?.focus(); return; }
    if (!(target > 0)) { setMsg({ f: 'target', t: 'Scrie cât costă, în lei.' }); document.getElementById('gf-target')?.focus(); return; }
    if (addingRef.current) return;
    addingRef.current = true; setAdding(true);
    try {
      await api.addGoal({ name: form.name.trim(), target_amount: target, deadline: form.deadline ? `${form.deadline}-01` : null });
      onSaved(form.name.trim());
    } catch (err) { setMsg({ t: humanError(err) }); } finally { addingRef.current = false; setAdding(false); }
  };
  return (
    <form className="stack" onSubmit={add} noValidate>
      <label className="lbl">Pentru ce strângi<input id="gf-name" className="input" data-autofocus placeholder="ex. Interfață audio, Vacanță" value={form.name} aria-invalid={msg?.f === 'name' || undefined} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      {msg?.f === 'name' && <div className="field-err">{msg.t}</div>}
      <label className="lbl">Cât costă (lei)<input id="gf-target" className="input input-big" inputMode="decimal" enterKeyHint="next" placeholder="2.000" value={form.target} aria-invalid={msg?.f === 'target' || undefined} onChange={(e) => setForm({ ...form, target: e.target.value })} /></label>
      {msg?.f === 'target' && <div className="field-err">{msg.t}</div>}
      <label className="lbl">Până când <span className="opt">(opțional)</span><input className="input" type="month" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
      <div className="small muted">Cu termen îți spun cât să pui pe lună; fără termen, când îl ai în ritmul de acum.</div>
      {msg && !msg.f && <div className="err" role="alert">{msg.t}</div>}
      <button className="btn" disabled={adding} aria-busy={adding}>{adding ? 'Se salvează…' : 'Adaugă obiectivul'}</button>
    </form>
  );
}

function NewGoalDialog({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', target: '', deadline: '' });
  const dirty = Boolean(form.name.trim() || form.target.trim() || form.deadline);
  useUnsavedWarning(dirty);
  return (
    <Dialog title="Obiectiv nou" onClose={onClose} dirty={dirty}>
      {(close, finish) => <GoalForm form={form} setForm={setForm} onSaved={(n) => { onSaved(n); setForm({ name: '', target: '', deadline: '' }); finish(); }} />}
    </Dialog>
  );
}

export default function Goals() {
  const m = useMonth(monthStart());
  const { refresh } = useData();
  const fb = useFeedback();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  useEffect(() => { if (params.get('nou')) { setAdding(true); params.delete('nou'); setParams(params, { replace: true }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const goals = m.goals || [];
  const allocs = goals.map((g, i) => ({ g, i, a: m.plan?.[g.id]?.allocated || 0 })).filter((x) => x.a > 0);
  const totalAlloc = allocs.reduce((a, x) => a + x.a, 0);

  return (
    <>
      <TopBar title="Economii" hello="Pentru ce strângi și cât să pui pe lună" />
      <SavingsTabs />
      {m.error && <div className="err" role="alert">{m.error}</div>}
      <section className="dark" style={{ gap: 14, minHeight: '10rem' }} aria-labelledby="h-free">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div className="fit-box" style={{ flex: '1 1 14rem', minWidth: 0 }}>
            <div className="eyebrow" id="h-free" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>BANI LIBERI PE LUNĂ <Info term="liberi" /></div>
            {m.free == null && m.goals ? <div style={{ fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.1 }}>—</div>
              : <Money as="div" size="2.5rem" style={{ fontWeight: 700, lineHeight: 1.1 }} value={m.goals ? m.free : null} />}
            <div className="body small">{m.free == null ? 'Am nevoie de cel puțin o lună încheiată ca să calculez.' : 'estimare: media ultimelor 3 luni'}</div>
          </div>
          {allocs.length > 0 && <div className="body small desktop-only" style={{ textAlign: 'right' }}>Așa îi împart între obiective,<br />după termen și prioritate:</div>}
        </div>
        {allocs.length > 0 && (
          <>
            <div className="alloc" style={{ display: 'flex', height: 18, borderRadius: 9, overflow: 'hidden', gap: 3, background: '#2C3360' }}>
              {allocs.map((x) => <div key={x.g.id} style={{ width: `${(x.a / Math.max(m.free, totalAlloc)) * 100}%`, background: goalColor(x.i) }} />)}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '0.875rem' }}>
              {allocs.map((x) => <span key={x.g.id} className="legend"><span className="dot" style={{ background: goalColor(x.i) }} />{x.g.name} {num(x.a)}</span>)}
            </div>
          </>
        )}
        <details className="fold fold-dark">
          <summary>Cum se calculează</summary>
          <div className="small">Iau ultimele 3 luni încheiate: venituri minus cheltuieli, fără banii puși deja deoparte. Media lor e „bani liberi”. Îi împart întâi obiectivelor cu termen apropiat. Dacă un obiectiv nu încape, îți spun luna realistă. Sunt estimări, nu garanții.</div>
        </details>
      </section>

      <div className="sec-head">
        <h2 className="sec-title">Obiectivele tale {goals.length > 0 && <span className="count">{goals.length}</span>}</h2>
        <button type="button" className="btn sm blue" onClick={() => setAdding(true)}><Icon name="plus" size="1rem" /> Obiectiv nou</button>
      </div>
      {!m.goals && <div className="card"><Skeleton lines={4} /></div>}
      {m.goals && goals.length === 0 && (
        <div className="card empty stack" style={{ alignItems: 'center' }}>
          <span>Niciun obiectiv încă. Pune unul (ex. „Interfață audio, 2.000 lei, până în iunie”) și îți spun cât să pui deoparte pe lună.</span>
          <button type="button" className="btn sm blue" onClick={() => setAdding(true)}><Icon name="plus" size="1rem" /> Primul obiectiv</button>
        </div>
      )}
      <section className={`grid3 ${m.goals ? '' : 'reserve'}`} style={{ alignItems: 'start' }}>
        {goals.map((g, i) => <GoalCard key={g.id} g={g} i={i} p={m.plan?.[g.id]} onChanged={refresh} />)}
      </section>
      {goals.length > 0 && <WhatIf goals={goals} free={m.free} />}
      {adding && <NewGoalDialog onClose={() => setAdding(false)} onSaved={(n) => { fb.ok(`Obiectivul „${n}” e adăugat.`); refresh(); }} />}
    </>
  );
}
