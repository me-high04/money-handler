import { useMemo, useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import MonthSwitch from '../components/MonthSwitch.jsx';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { monthStart, addMonths, dayLabel } from '../lib/dates.js';
import { lei, leiR, pct } from '../lib/format.js';
import { catColors } from '../lib/colors.js';
import Fit from '../components/Fit.jsx';
import ShoppingList from '../components/ShoppingList.jsx';
import HouseholdGoals from '../components/HouseholdGoals.jsx';
import Money from '../components/Money.jsx';
import Icon from '../components/Icon.jsx';
import Info, { Skeleton } from '../components/Info.jsx';
import { useFeedback, humanError } from '../components/Feedback.jsx';

const PEOPLE = ['#3B5BDB', '#E8590C', '#0CA678', '#AE3EC9', '#1098AD', '#F59F00'];

function Setup({ email, onDone }) {
  const [mode, setMode] = useState(null);
  const [name, setName] = useState('Acasă');
  const [me, setMe] = useState(() => { const n = email.split('@')[0].split(/[._-]/)[0]; return n.charAt(0).toUpperCase() + n.slice(1); });
  const [code, setCode] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const go = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      if (mode === 'create') await api.createHousehold(name.trim() || 'Acasă', me.trim() || 'Eu');
      else await api.joinHousehold(code.trim(), me.trim() || 'Eu');
      onDone();
    } catch (e2) { setErr(humanError(e2)); } finally { setBusy(false); }
  };

  return (
    <>
      <section className="card stack">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Cheltuieli comune pentru casă <Info term="comun" /></h2>
        <div className="muted" style={{ fontSize: '0.9375rem', lineHeight: 1.5 }}>
          Dacă stai cu cineva, vedeți împreună cât ați cheltuit pe <b style={{ color: 'var(--ink)' }}>Supermarket</b> și <b style={{ color: 'var(--ink)' }}>Casă & curățenie</b>.
          Fiecare își trece cheltuielile în contul lui, ca până acum. Restul (cafea, ieșiri, abonamente) rămâne personal și nu‑l vede nimeni.
        </div>
        {!mode && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn blue" style={{ flex: '1 1 200px' }} onClick={() => setMode('create')}>Fac eu casa comună</button>
            <button type="button" className="btn ghost" style={{ flex: '1 1 200px' }} onClick={() => setMode('join')}>Am primit un cod</button>
          </div>
        )}
      </section>
      {mode && (
        <form className="card stack" onSubmit={go}>
          {mode === 'create'
            ? <label className="lbl">Numele casei<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
            : <label className="lbl">Codul primit<input className="input" value={code} placeholder="ex. K7Q2MX" maxLength={6} autoCapitalize="characters" style={{ letterSpacing: 4, fontWeight: 700, textTransform: 'uppercase' }} onChange={(e) => setCode(e.target.value)} required /></label>}
          <label className="lbl">Cum să-ți apară numele<input className="input" value={me} onChange={(e) => setMe(e.target.value)} /></label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn" disabled={busy} aria-busy={busy} style={{ flex: '1 1 160px' }}>{busy ? 'Se salvează…' : mode === 'create' ? 'Creează casa comună' : 'Intră în casă'}</button>
            <button type="button" className="btn ghost" onClick={() => { setMode(null); setErr(null); }}>Înapoi</button>
          </div>
          {err && <div className="err" role="alert">{err}</div>}
        </form>
      )}
    </>
  );
}

export default function Shared({ user }) {
  const { categories, label, refresh } = useData();
  const fb = useFeedback();
  const [month, setMonth] = useState(monthStart());
  const [copied, setCopied] = useState(false);
  const shared = useMemo(() => categories.filter((c) => c.is_shared).map((c) => c.id), [categories]);
  const hh = useLoad(() => api.household(), []);
  const tx = useLoad(
    () => (hh.data && shared.length ? Promise.all([api.sharedTransactions(month, shared), api.sharedTransactions(addMonths(month, -1), shared)]) : Promise.resolve(null)),
    [hh.data?.id, month, shared.join(',')]
  );

  if (hh.loading && !hh.data) return (<><TopBar title="Comun" back="/" /><div className="card reserve"><Skeleton lines={4} /></div></>);
  if (hh.error) return (<><TopBar title="Comun" back="/" /><div className="err" role="alert">{humanError(hh.error)}</div></>);
  if (!hh.data) return (<><TopBar title="Comun" back="/" hello="Cheltuieli pe casă, împreună" /><Setup email={user.email} onDone={() => { refresh(); fb.ok('Gata! Dă-i codul celui cu care stai.'); }} /></>);

  const h = hh.data;
  const [rows, prevRows] = tx.data || [[], []];
  const total = rows.reduce((a, t) => a + Number(t.amount), 0);
  const prevTotal = prevRows.reduce((a, t) => a + Number(t.amount), 0);
  const nameOf = (id) => h.members.find((m) => m.user_id === id)?.display_name || 'Fost membru';
  const colorOf = (id) => PEOPLE[Math.max(0, h.members.findIndex((m) => m.user_id === id)) % PEOPLE.length];
  const byPerson = h.members.map((m) => ({ ...m, total: rows.filter((t) => t.user_id === m.user_id).reduce((a, t) => a + Number(t.amount), 0) }));
  const byCat = shared.map((id) => ({ id, total: rows.filter((t) => t.category_id === id).reduce((a, t) => a + Number(t.amount), 0) }));
  const diffPct = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;

  const copy = async () => {
    try { await navigator.clipboard.writeText(h.code); setCopied(true); fb.ok(`Codul ${h.code} e copiat. Trimite-l pe WhatsApp sau SMS.`); setTimeout(() => setCopied(false), 1500); }
    catch { fb.info(`Nu pot copia automat. Codul este ${h.code}.`); }
  };
  const leave = async () => {
    const ok = await fb.confirm({ title: `Ieși din „${h.name}”?`, body: 'Cheltuielile tale rămân la tine. Doar nu le mai vedeți împreună, iar ecranul Comun se golește. Poți intra din nou cu codul.', confirm: 'Ieși din casă', danger: true });
    if (!ok) return;
    try { await api.leaveHousehold(); refresh(); fb.ok('Ai ieșit din casa comună.'); } catch (e) { fb.err(e); }
  };

  return (
    <>
      <TopBar title="Comun" back="/" hello={`${h.name} · ce ați cheltuit împreună pe casă`} />
      <MonthSwitch block month={month} setMonth={setMonth} />

      <div className="row">
        <section className="hero side">
          <div className="label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Cheltuit împreună pe casă <Info term="comun" /></div>
          <Money as="div" className="big" size="clamp(1.9rem, 6vw + 0.75rem, 3.25rem)" value={tx.data ? total : null} />
          <div className="label" style={{ minHeight: '2.6em' }}>{diffPct == null ? ' ' : `${diffPct > 0 ? '+' : diffPct < 0 ? '−' : ''}${Math.abs(diffPct)}% față de luna trecută (${leiR(prevTotal)})`}</div>
        </section>
        <section className="card grow stack">
          <h2>Cine cât a cheltuit</h2>
          {byPerson.map((p) => (
            <div key={p.user_id}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.25rem 0.625rem', fontSize: '0.9375rem' }}>
                <span className="ellipsis" style={{ flex: '1 1 8rem' }}><b>{p.display_name}</b>{p.user_id === user.id ? ' (tu)' : ''}</span>
                <span style={{ marginLeft: 'auto', textAlign: 'right' }}><b className="money">{lei(p.total)}</b> <span className="small muted nowrap">{pct(p.total, total)}%</span></span>
              </div>
              <div className="bar" style={{ marginTop: 6 }}><div style={{ width: `${pct(p.total, total)}%`, background: colorOf(p.user_id) }} /></div>
            </div>
          ))}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem', marginTop: 4 }}>
            {byCat.map((c) => {
              const cat = categories.find((x) => x.id === c.id);
              const parent = categories.find((x) => x.id === cat?.parent_id);
              return (
                <span key={c.id} className="legend small" style={{ flexWrap: 'wrap', columnGap: '0.375rem' }}>
                  <span className="dot" style={{ background: catColors(parent?.name || cat?.name).ring }} />
                  <span>{cat?.name}</span> <b className="nowrap" style={{ color: 'var(--ink)' }}>{lei(c.total)}</b>
                </span>
              );
            })}
          </div>
        </section>
      </div>

      <HouseholdGoals household={h} colorOf={colorOf} meId={user.id} />

      <ShoppingList household={h} />

      <section className={`card txlist ${tx.data ? '' : 'reserve'}`}>
        <h2 className="sec-title" style={{ marginBottom: 6 }}>Cheltuieli comune {tx.data && <span className="count">{rows.length}</span>}</h2>
        {!tx.data && <Skeleton lines={4} />}
        {tx.data && rows.length === 0 && <div className="empty">Nimic luna asta încă. Tot ce treceți la Supermarket sau Casă & curățenie apare aici.</div>}
        {rows.map((t) => (
          <div key={t.id} className="txrow">
            <div className="cico" style={{ background: colorOf(t.user_id), color: '#fff' }}>{nameOf(t.user_id).charAt(0)}</div>
            <div style={{ flex: '1 1 8rem', minWidth: 0 }}>
              <div className="name"><span className="ellipsis">{t.note || label(t.category_id)}</span></div>
              <div className="small muted ellipsis">{nameOf(t.user_id)} · {dayLabel(t.occurred_on)} · {label(t.category_id)}</div>
            </div>
            <div className="amt">{lei(t.amount)}</div>
          </div>
        ))}
      </section>

      <section className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
        <div style={{ minWidth: 0, flex: '1 1 14rem' }}>
          <div className="small muted">Cod de invitație · îl dai celui cu care stai, el îl scrie la „Comun → Am primit un cod”</div>
          <button type="button" className="codebtn fit-box" onClick={copy} aria-label={`Codul ${h.code}. Apasă ca să-l copiezi`}>
            <Fit as="span" size="1.75rem" style={{ fontWeight: 700, letterSpacing: '0.2em', '--len': 9 }} text={h.code} />
            <span className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icon name={copied ? 'check' : 'copy'} size="1rem" />{copied ? 'Copiat' : 'apasă ca să copiezi'}</span>
          </button>
          <div className="small muted">{h.members.map((m) => m.display_name).join(', ')}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn sm danger-ghost" onClick={leave}>Ieși din casă</button>
        </div>
      </section>
    </>
  );
}
