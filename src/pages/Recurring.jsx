import { useRef, useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import { useData, useLoad } from '../context.jsx';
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
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)} required>
      <option value="">Alege…</option>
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

export default function Recurring() {
  const { top, label, refresh } = useData();
  const { data, error } = useLoad(() => api.recurring(), []);
  const [form, setForm] = useState({ name: '', amount: '', day: '', type: 'expense', category_id: '' });
  const [msg, setMsg] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const rules = data || [];
  const fixedOut = rules.filter((r) => r.active && r.type === 'expense').reduce((a, r) => a + Number(r.amount), 0);
  const fixedIn = rules.filter((r) => r.active && r.type === 'income').reduce((a, r) => a + Number(r.amount), 0);

  const save = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    const amount = Number(String(form.amount).replace(/\./g, '').replace(',', '.'));
    const day = Number(form.day);
    if (!(amount > 0) || !(day >= 1 && day <= 31)) { setMsg('Verifică suma și ziua (1–31).'); return; }
    savingRef.current = true; setSaving(true);
    try {
      await api.addRecurring({ name: form.name.trim(), amount, day_of_month: day, type: form.type, category_id: form.category_id || null });
      setForm({ name: '', amount: '', day: '', type: form.type, category_id: '' });
      setMsg(null);
      setShowForm(false);
      refresh();
    } catch (err) { setMsg(err.message); } finally { savingRef.current = false; setSaving(false); }
  };

  const toggle = async (r) => { try { await api.updateRecurring(r.id, { active: !r.active }); refresh(); } catch (e) { window.alert(e.message); } };
  const remove = async (r) => {
    if (!window.confirm(`Șterg recurența „${r.name}”? Tranzacțiile deja trecute rămân.`)) return;
    try { await api.deleteRecurring(r.id); refresh(); } catch (e) { window.alert(e.message); }
  };

  const formEl = (
    <form className="card stack" onSubmit={save}>
      <h2>Adaugă recurentă</h2>
      <div style={{ display: 'flex', gap: 8 }}>
        {[['expense', 'Cheltuială'], ['income', 'Venit']].map(([k, l]) => (
          <button key={k} type="button" className={`btn sm ${form.type === k ? '' : 'ghost'}`}
            style={{ flex: '1 1 0', background: form.type === k ? 'var(--dark)' : undefined }}
            onClick={() => setForm({ ...form, type: k, category_id: '' })}>{l}</button>
        ))}
      </div>
      <label className="lbl">Nume<input className="input" required autoCapitalize="sentences" enterKeyHint="next" placeholder="ex. Abonament sală" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <div style={{ display: 'flex', gap: 12 }}>
        <label className="lbl" style={{ flex: '1 1 0' }}>Sumă (lei)<input className="input" inputMode="decimal" enterKeyHint="next" required placeholder="150" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
        <label className="lbl" style={{ flex: '1 1 0' }}>Ziua din lună<input className="input" inputMode="numeric" pattern="[0-9]*" enterKeyHint="next" required placeholder="5" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} /></label>
      </div>
      <label className="lbl">Categorie<CategorySelect kind={form.type} value={form.category_id} onChange={(v) => setForm({ ...form, category_id: v })} /></label>
      <button className="btn" disabled={saving} aria-busy={saving}>{saving ? 'Se salvează…' : 'Salvează'}</button>
      {msg && <div className="err" role="alert">{msg}</div>}
      <div className="small muted">Dacă alegi ziua 31, în lunile mai scurte se trece în ultima zi. Dacă ziua a trecut deja luna asta, o trec și pentru luna curentă, la noapte.</div>
    </form>
  );

  return (
    <>
      <TopBar title="Recurente" hello="Se trec singure în ziua stabilită, în fiecare lună." />
      {error && <div className="err" role="alert">{error}</div>}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow stack" style={{ gap: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))', gap: 16 }}>
            <div className="hero" style={{ padding: 22, gap: 2 }}><div className="label">Fixe / lună</div><Fit as="div" size="clamp(1.125rem, 5.5vw + 0.25rem, 1.875rem)" style={{ fontWeight: 700 }} text={leiR(fixedOut)} /></div>
            <div className="stat" style={{ padding: 22 }}><div className="label">Venit fix / lună</div><Fit as="b" size="clamp(1.125rem, 5.5vw + 0.25rem, 1.875rem)" style={{ color: 'var(--green)' }} text={leiR(fixedIn)} /></div>
          </div>
          <section className={`card ${data ? '' : 'reserve'}`} style={{ padding: '0.5rem min(1.75rem, 4.5vw)' }}>
            {data && rules.length === 0 && <div className="empty">Nicio recurentă încă. Adaugă chiria, abonamentele, salariul.</div>}
            {rules.map((r) => {
              const tc = top(r.category_id);
              const col = tc ? catColors(tc.name, tc.kind) : { bg: 'var(--bg)', fg: 'var(--ink)' };
              return (
                <div key={r.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem 0.875rem', padding: '0.875rem 0', borderBottom: '1px solid var(--line)', opacity: r.active ? 1 : 0.5 }}>
                  <div style={{ width: '3.25rem', flex: '0 0 auto', textAlign: 'center', background: 'var(--bg)', borderRadius: 14, padding: '6px 0' }}>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--muted)' }}>ZIUA</div><b style={{ fontSize: '1.125rem' }}>{r.day_of_month}</b>
                  </div>
                  <div className="cico desktop-only" style={{ background: col.bg, color: col.fg }}>{tc ? tc.name[0] : '?'}</div>
                  <div className="fit-box" style={{ flex: '1 1 9rem', minWidth: 0 }}>
                    <div className="ellipsis" style={{ fontSize: '0.9375rem', fontWeight: 700 }}>{r.name}</div>
                    <div className="small muted ellipsis">{label(r.category_id)}{r.active ? ` · următoarea: ${nextDate(r.day_of_month)}` : ' · oprită'}</div>
                    <Fit as="b" className="mobile-only" size="clamp(0.75rem, 3.6vw + 0.25rem, 0.875rem)" style={{ display: 'block', marginTop: 2, color: r.type === 'income' ? 'var(--green)' : 'var(--ink)' }} text={`${r.type === 'income' ? '+' : '−'}${lei(r.amount)}`} />
                  </div>
                  <b className="desktop-only nowrap" style={{ fontSize: '1rem', color: r.type === 'income' ? 'var(--green)' : 'var(--ink)' }}>{r.type === 'income' ? '+' : '−'}{lei(r.amount)}</b>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem', color: 'var(--muted)', minHeight: '2.75rem' }}>
                    <input type="checkbox" checked={r.active} onChange={() => toggle(r)} style={{ width: '1.25rem', height: '1.25rem', accentColor: '#3B5BDB' }} />
                    <span className="desktop-only">Activ</span>
                  </label>
                  <button type="button" className="iconbtn" aria-label={`Șterge ${r.name}`} style={{ background: 'var(--bg)', width: '2.75rem', height: '2.75rem', fontSize: '1rem' }} onClick={() => remove(r)}>×</button>
                  </div>
                </div>
              );
            })}
          </section>
          <button type="button" className="dashed mobile-only" onClick={() => setShowForm(!showForm)}>+ Adaugă recurentă</button>
          {showForm && <div className="mobile-only">{formEl}</div>}
        </div>
        <div className="side desktop-only">{formEl}</div>
      </div>
    </>
  );
}
