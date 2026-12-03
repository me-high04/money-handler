import { useId, useRef, useState } from 'react';
import Dialog from '../components/Dialog.jsx';
import HistoryTabs from '../components/HistoryTabs.jsx';
import Icon from '../components/Icon.jsx';
import Money from '../components/Money.jsx';
import Info, { Skeleton } from '../components/Info.jsx';
import { useFeedback, useUnsavedWarning } from '../components/Feedback.jsx';
import { TopBar } from '../components/Layout.jsx';
import { useData, useLoad } from '../context.jsx';
import { humanError as humanErr } from '../components/Feedback.jsx';
import { api } from '../lib/api.js';
import { lei, leiR } from '../lib/format.js';
import Fit from '../components/Fit.jsx';
import { catColors } from '../lib/colors.js';
import { MONTHS } from '../lib/dates.js';

const nextDate = (day) => {
  const now = new Date();
  let y = now.getFullYear(), m = now.getMonth();
  const last = (yy, mm) => new Date(yy, mm + 1, 0).getDate();
  if (Math.min(day, last(y, m)) < now.getDate()) { m += 1; if (m > 11) { m = 0; y += 1; } }
  return `${Math.min(day, last(y, m))} ${MONTHS[m].slice(0, 3)}`;
};

function CategorySelect({ kind, value, onChange }) {
  const { categories } = useData();
  const tops = categories.filter((c) => !c.parent_id && c.kind === kind);
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Alege categoria…</option>
      {tops.map((t) => {
        const kids = categories.filter((c) => c.parent_id === t.id);
        return kids.length ? (
          <optgroup key={t.id} label={t.name}>
            <option value={t.id}>{t.name} (general)</option>
            {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </optgroup>
        ) : <option key={t.id} value={t.id}>{t.name}</option>;
      })}
    </select>
  );
}

const EMPTY = (type = 'expense') => ({ name: '', amount: '', day: String(new Date().getDate()), type, category_id: '' });
const isDirty = (f) => Boolean(f.name.trim() || f.amount.trim() || f.category_id);

function RecurringForm({ form, setForm, onSaved, inDialog }) {
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const amountRef = useRef(null);
  const uid = useId();
  const fid = (f) => `${uid}-${f}`;
  const save = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    const amount = Number(String(form.amount).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
    const day = Number(form.day);
    if (!(amount > 0)) { setMsg({ f: 'amount', t: 'Scrie suma, de ex. 150 sau 49,99.' }); amountRef.current?.focus(); return; }
    if (!form.name.trim()) { setMsg({ f: 'name', t: 'Dă-i un nume, ca s-o recunoști în listă.' }); document.getElementById(fid('name'))?.focus(); return; }
    if (!(day >= 1 && day <= 31)) { setMsg({ f: 'day', t: 'Ziua trebuie să fie între 1 și 31.' }); document.getElementById(fid('day'))?.focus(); return; }
    savingRef.current = true; setSaving(true); setMsg(null);
    try {
      await api.addRecurring({ name: form.name.trim(), amount, day_of_month: day, type: form.type, category_id: form.category_id || null });
      onSaved(form);
    } catch (err) { setMsg({ t: humanErr(err) }); } finally { savingRef.current = false; setSaving(false); }
  };
  const err = (f) => (msg?.f === f ? <div className="field-err" id={`${fid(f)}-e`}>{msg.t}</div> : null);
  return (
    <form className={inDialog ? 'stack' : 'card stack'} onSubmit={save} noValidate>
      {!inDialog && <h2>Adaugă recurentă</h2>}
      <div className="seg seg-2" role="group" aria-label="Tip">
        {[['expense', 'Cheltuială'], ['income', 'Venit']].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={form.type === k} className={form.type === k ? 'on' : ''}
            onClick={() => setForm({ ...form, type: k, category_id: '' })}>{l}</button>
        ))}
      </div>
      <label className="lbl">Sumă pe lună (lei)
        <input ref={amountRef} id={fid('amount')} className="input input-big" data-autofocus inputMode="decimal" enterKeyHint="next" placeholder="ex. 1.500" value={form.amount}
          aria-invalid={msg?.f === 'amount' || undefined} aria-describedby={msg?.f === 'amount' ? `${fid('amount')}-e` : undefined}
          onChange={(e) => setForm({ ...form, amount: e.target.value })} />
      </label>
      {err('amount')}
      <label className="lbl">Ce este
        <input id={fid('name')} className="input" autoCapitalize="sentences" enterKeyHint="next" placeholder="ex. Chirie, Netflix, Salariu" value={form.name}
          aria-invalid={msg?.f === 'name' || undefined} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      {err('name')}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <label className="lbl" style={{ flex: '1 1 7rem' }}>În ce zi din lună
          <input id={fid('day')} className="input" inputMode="numeric" pattern="[0-9]*" enterKeyHint="next" placeholder="1–31" value={form.day}
            aria-invalid={msg?.f === 'day' || undefined} onChange={(e) => setForm({ ...form, day: e.target.value })} />
        </label>
        <label className="lbl" style={{ flex: '2 1 11rem' }}>Categorie <span className="opt">(opțional)</span><CategorySelect kind={form.type} value={form.category_id} onChange={(v) => setForm({ ...form, category_id: v })} /></label>
      </div>
      {err('day')}
      {msg && !msg.f && <div className="err" role="alert">{msg.t}</div>}
      <button className="btn" disabled={saving} aria-busy={saving}>{saving ? 'Se salvează…' : form.type === 'income' ? 'Salvează venitul lunar' : 'Salvează plata lunară'}</button>
      <details className="fold">
        <summary>Cum funcționează · ziua 31, luna curentă</summary>
        <div className="small muted">Se trece singură, noaptea, în ziua aleasă. Dacă alegi 31, în lunile mai scurte se trece în ultima zi. Dacă ziua a trecut deja luna asta, o trec și pentru luna curentă.</div>
      </details>
    </form>
  );
}

export default function Recurring() {
  const { top, label, refresh } = useData();
  const fb = useFeedback();
  const { data, error } = useLoad(() => api.recurring(), []);
  const [form, setForm] = useState(EMPTY());
  const [sheet, setSheet] = useState(false);
  useUnsavedWarning(isDirty(form));

  const rules = data || [];
  const active = rules.filter((r) => r.active);
  const fixedOut = active.filter((r) => r.type === 'expense').reduce((a, r) => a + Number(r.amount), 0);
  const fixedIn = active.filter((r) => r.type === 'income').reduce((a, r) => a + Number(r.amount), 0);

  const onSaved = (f, close) => {
    fb.ok(`„${f.name.trim()}” se trece singură pe ${f.day} ale fiecărei luni.`);
    setForm(EMPTY(f.type));
    refresh();
    close?.();
  };
  const toggle = async (r) => {
    try { await api.updateRecurring(r.id, { active: !r.active }); refresh(); fb.ok(r.active ? `„${r.name}” e oprită. Nu se mai trece până o pornești.` : `„${r.name}” e pornită din nou.`); }
    catch (e) { fb.err(e); }
  };
  const remove = async (r) => {
    const ok = await fb.confirm({ title: 'Ștergi recurența?', body: <>„<b>{r.name}</b>” ({lei(r.amount)} pe {r.day_of_month}) nu se mai trece de acum. Tranzacțiile deja trecute rămân în istoric. Dacă vrei doar o pauză, oprește-o din comutator.</>, confirm: 'Șterge recurența', danger: true });
    if (!ok) return;
    try { await api.deleteRecurring(r.id); refresh(); fb.ok('Recurența a fost ștearsă.'); } catch (e) { fb.err(e); }
  };

  return (
    <>
      <TopBar title="Istoric" hello="Plăți și încasări care se repetă lunar" />
      <HistoryTabs />
      {error && <div className="err" role="alert">{error}</div>}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow stack" style={{ gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))', gap: 12 }}>
            <div className="hero" style={{ padding: 22, gap: 2 }}><div className="label">Plăți fixe / lună</div><Money as="div" size="clamp(1.125rem, 5.5vw + 0.25rem, 1.875rem)" style={{ fontWeight: 700 }} value={data ? fixedOut : null} /></div>
            <div className="stat" style={{ padding: 22 }}><div className="label">Venit fix / lună</div><Money as="b" size="clamp(1.125rem, 5.5vw + 0.25rem, 1.875rem)" style={{ color: 'var(--green)' }} value={data ? fixedIn : null} /></div>
          </div>
          <div className="sec-head">
            <h2 className="sec-title">Recurente {data && <span className="count">{rules.length}</span>} <Info term="recurente" /></h2>
            <button type="button" className="btn sm blue mobile-only" onClick={() => setSheet(true)}><Icon name="plus" size="1rem" /> Adaugă</button>
          </div>
          <section className={`card ${data ? '' : 'reserve'}`} style={{ padding: '0.5rem min(1.75rem, 4.5vw)' }} aria-label="Lista recurențelor">
            {!data && !error && <Skeleton lines={4} />}
            {data && rules.length === 0 && (
              <div className="empty stack" style={{ alignItems: 'center' }}>
                <span>Nicio recurentă încă. Treci o dată chiria, abonamentele sau salariul și apar singure în fiecare lună.</span>
                <button type="button" className="btn sm blue mobile-only" onClick={() => setSheet(true)}><Icon name="plus" size="1rem" /> Prima recurentă</button>
              </div>
            )}
            {rules.map((r) => {
              const tc = top(r.category_id);
              const col = tc ? catColors(tc.name, tc.kind) : { bg: 'var(--bg)', fg: 'var(--ink)' };
              return (
                <div key={r.id} className="recrow" style={{ opacity: r.active ? 1 : 0.6 }}>
                  <div className="daybox"><div>ZIUA</div><b>{r.day_of_month}</b></div>
                  <div className="cico desktop-only" style={{ background: col.bg, color: col.fg }}>{tc ? tc.name[0] : '?'}</div>
                  <div className="fit-box" style={{ flex: '1 1 6rem', minWidth: 0 }}>
                    <div className="ellipsis" style={{ fontSize: '0.9375rem', fontWeight: 700 }}>{r.name}</div>
                    <div className="small muted" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem 0.375rem', alignItems: 'center', minWidth: 0 }}>
                      <span className="ellipsis">{label(r.category_id)}</span>
                      {r.active ? <span className="badge">următoarea: {nextDate(r.day_of_month)}</span> : <span className="badge muted-b">oprită</span>}
                    </div>
                    <Fit as="b" className="mobile-only" size="clamp(0.75rem, 3.6vw + 0.25rem, 0.875rem)" style={{ display: 'block', marginTop: 2, color: r.type === 'income' ? 'var(--green)' : 'var(--ink)' }} text={`${r.type === 'income' ? '+' : '−'}${lei(r.amount)}`} />
                  </div>
                  <b className="desktop-only nowrap" style={{ fontSize: '1rem', color: r.type === 'income' ? 'var(--green)' : 'var(--ink)' }}>{r.type === 'income' ? '+' : '−'}{lei(r.amount)}</b>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: 'auto' }}>
                    <button type="button" role="switch" aria-checked={r.active} className={`switch ${r.active ? 'on' : ''}`} aria-label={`${r.name}: ${r.active ? 'pornită' : 'oprită'}`} onClick={() => toggle(r)}><span /></button>
                    <button type="button" className="iconbtn" aria-label={`Șterge ${r.name}`} style={{ background: 'var(--bg)', color: '#A51111' }} onClick={() => remove(r)}><Icon name="trash" size="1.125rem" /></button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
        <div className="side desktop-only"><RecurringForm form={form} setForm={setForm} onSaved={(f) => onSaved(f)} /></div>
      </div>
      {sheet && (
        <Dialog title={form.type === 'income' ? 'Venit lunar nou' : 'Plată lunară nouă'} onClose={() => setSheet(false)} dirty={isDirty(form)}>
          {(close, finish) => <RecurringForm inDialog form={form} setForm={setForm} onSaved={(f) => onSaved(f, finish)} />}
        </Dialog>
      )}
    </>
  );
}
