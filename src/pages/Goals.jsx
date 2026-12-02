import { useRef, useState } from 'react';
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

function GoalCard({ g, i, p, onChanged }) {
  const { savingsCat } = useData();
  const [mode, setMode] = useState(null); // 'add' | 'buy'
  const [val, setVal] = useState('');
  const [err, setErr] = useState(null);
  const saved = Number(g.saved);
  const v = saved / Number(g.target_amount);
  const warn = p?.status === 'nu_incape' || p?.status === 'fara_bani';

  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const act = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const amount = toNum(val);
    if (!(amount > 0)) { setErr('Scrie o sumă.'); return; }
    busyRef.current = true; setBusy(true);
    try {
      if (mode === 'add') {
        await api.addTransaction({ type: 'expense', amount, category_id: savingsCat?.id || null, goal_id: g.id, note: `Pentru: ${g.name}`, occurred_on: today() });
      } else {
        // Achiziția: partea acoperită din banii strânși nu se mai numără o dată; diferența e cheltuială normală
        const fromGoal = Math.min(amount, saved);
        if (fromGoal > 0) await api.addTransaction({ type: 'expense', amount: fromGoal, category_id: null, goal_id: g.id, paid_from_goal: true, note: g.name, occurred_on: today() });
        if (amount > saved) await api.addTransaction({ type: 'expense', amount: amount - saved, category_id: null, note: `${g.name} (diferență)`, occurred_on: today() });
        await api.updateGoal(g.id, { status: 'bought' });
      }
      setMode(null); setVal(''); setErr(null);
      onChanged();
    } catch (e2) { setErr(e2.message); } finally { busyRef.current = false; setBusy(false); }
  };

  return (
    <div className="card stack" style={{ padding: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
        <Ring value={v} color={goalColor(i)} size={80} />
        <div className="fit-box" style={{ minWidth: 0, flex: '1 1 8rem' }}>
          <Fit as="div" wrap size="1.125rem" style={{ fontWeight: 700 }} text={g.name} />
          <div className="small muted">{num(saved)} din {lei(g.target_amount)}</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))', gap: 8, fontSize: '0.8125rem' }}>
        <div style={{ background: 'var(--bg)', borderRadius: 12, padding: '8px 12px' }}><div className="muted">Termen</div><b>{g.deadline ? monthName(g.deadline) : 'fără'}</b></div>
        <div style={{ background: 'var(--bg)', borderRadius: 12, padding: '8px 12px' }}><div className="muted">Pe lună</div><b>{p?.needed ? lei(p.needed) : p?.allocated ? lei(p.allocated) : '—'}</b></div>
      </div>
      <div className={`tip ${warn ? 'warn' : 'ok'}`}>{goalTipText(g, p)}</div>
      {!mode && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn sm blue" style={{ flex: '1 1 120px' }} onClick={() => setMode('add')}>Pune bani</button>
          <button type="button" className="btn sm ghost" style={{ flex: '1 1 120px' }} onClick={() => setMode('buy')}>Am cumpărat</button>
        </div>
      )}
      {mode && (
        <form onSubmit={act} className="stack" style={{ gap: 8 }}>
          <label className="lbl">{mode === 'add' ? 'Cât pui deoparte acum?' : 'Cât a costat până la urmă?'}
            <input className="input" data-autofocus autoFocus inputMode="decimal" enterKeyHint="done" value={val} onChange={(e) => setVal(e.target.value)}
              placeholder={mode === 'add' ? (p?.needed ? String(p.needed) : '200') : String(g.target_amount)} />
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button className="btn sm" style={{ flex: '1 1 140px' }} disabled={busy} aria-busy={busy}>{busy ? 'Se salvează…' : mode === 'add' ? 'Pune' : 'Închide obiectivul'}</button>
            <button type="button" className="btn sm ghost" onClick={() => { setMode(null); setErr(null); }}>Anulează</button>
          </div>
          {mode === 'buy' && <div className="small muted">Ce ai strâns nu se mai numără încă o dată la cheltuieli. Doar diferența, dacă a costat mai mult.</div>}
          {err && <div className="err" role="alert">{err}</div>}
        </form>
      )}
    </div>
  );
}

export default function Goals() {
  const m = useMonth(monthStart());
  const { refresh } = useData();
  const [form, setForm] = useState({ name: '', target: '', deadline: '' });
  const [msg, setMsg] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);

  const goals = m.goals || [];
  const allocs = goals.map((g, i) => ({ g, i, a: m.plan?.[g.id]?.allocated || 0 })).filter((x) => x.a > 0);
  const totalAlloc = allocs.reduce((a, x) => a + x.a, 0);

  const add = async (e) => {
    e.preventDefault();
    const target = toNum(form.target);
    if (!form.name.trim() || !(target > 0)) { setMsg('Scrie numele și suma.'); return; }
    if (addingRef.current) return;
    addingRef.current = true; setAdding(true);
    try {
      await api.addGoal({ name: form.name.trim(), target_amount: target, deadline: form.deadline ? `${form.deadline}-01` : null });
      setForm({ name: '', target: '', deadline: '' }); setMsg(null); setShowForm(false);
      refresh();
    } catch (err) { setMsg(err.message); } finally { addingRef.current = false; setAdding(false); }
  };

  return (
    <>
      <TopBar title="Obiective" />
      {m.error && <div className="err" role="alert">{m.error}</div>}
      <section className="dark" style={{ gap: 14, minHeight: '10rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div className="fit-box" style={{ flex: '1 1 14rem', minWidth: 0 }}>
            <div className="eyebrow">BANI LIBERI PE LUNĂ</div>
            <Fit as="div" size="2.5rem" style={{ fontWeight: 700, lineHeight: 1.1 }} text={m.free == null ? '—' : leiR(m.free)} />
            <div className="body small">{m.free == null ? 'Am nevoie de cel puțin o lună încheiată de date ca să calculez.' : 'media ultimelor 3 luni: venituri − cheltuieli (fără economii)'}</div>
          </div>
          {allocs.length > 0 && <div className="body small desktop-only" style={{ textAlign: 'right' }}>Așa îi împart între obiective,<br />după termen și prioritate:</div>}
        </div>
        {allocs.length > 0 && (
          <>
            <div style={{ display: 'flex', height: 18, borderRadius: 9, overflow: 'hidden', gap: 3, background: '#2C3360' }}>
              {allocs.map((x) => <div key={x.g.id} style={{ width: `${(x.a / Math.max(m.free, totalAlloc)) * 100}%`, background: goalColor(x.i) }} />)}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: '0.875rem' }}>
              {allocs.map((x) => <span key={x.g.id} className="legend"><span className="dot" style={{ background: goalColor(x.i) }} />{x.g.name} {num(x.a)}</span>)}
            </div>
          </>
        )}
      </section>

      {m.goals && goals.length === 0 && <div className="card empty">Niciun obiectiv încă. Pentru ce strângi?</div>}
      <section className={`grid3 ${m.goals ? '' : 'reserve'}`} style={{ alignItems: 'start' }}>
        {goals.map((g, i) => <GoalCard key={g.id} g={g} i={i} p={m.plan?.[g.id]} onChanged={refresh} />)}
      </section>

      <button type="button" className="dashed mobile-only" onClick={() => setShowForm(!showForm)}>+ Obiectiv nou</button>
      <form className={`card ${showForm ? '' : 'desktop-only'}`} onSubmit={add}
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12, padding: '20px 24px' }}>
        <label className="lbl" style={{ flex: '2 1 220px' }}>Obiectiv nou<input className="input" placeholder="ex. Interfață audio" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="lbl" style={{ flex: '1 1 120px' }}>Cât costă (lei)<input className="input" inputMode="decimal" enterKeyHint="next" placeholder="2.000" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></label>
        <label className="lbl" style={{ flex: '1 1 150px' }}>Până când (opțional)<input className="input" type="month" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
        <button className="btn" disabled={adding} aria-busy={adding}>{adding ? 'Se salvează…' : 'Adaugă'}</button>
        {msg && <div className="err" role="alert" style={{ flexBasis: '100%' }}>{msg}</div>}
      </form>
    </>
  );
}
