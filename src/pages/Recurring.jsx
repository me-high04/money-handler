import { useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { lei, leiR } from '../lib/format.js';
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

  const rules = data || [];
  const fixedOut = rules.filter((r) => r.active && r.type === 'expense').reduce((a, r) => a + Number(r.amount), 0);
  const fixedIn = rules.filter((r) => r.active && r.type === 'income').reduce((a, r) => a + Number(r.amount), 0);

  const save = async (e) => {
    e.preventDefault();
    const amount = Number(String(form.amount).replace(/\./g, '').replace(',', '.'));
    const day = Number(form.day);
    if (!(amount > 0) || !(day >= 1 && day <= 31)) { setMsg('Verifică suma și ziua (1–31).'); return; }
    try {
      await api.addRecurring({ name: form.name.trim(), amount, day_of_month: day, type: form.type, category_id: form.category_id || null });
      setForm({ name: '', amount: '', day: '', type: form.type, category_id: '' });
      setMsg(null);
      setShowForm(false);
      refresh();
    } catch (err) { setMsg(err.message); }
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
      <label className="lbl">Nume<input className="input" required placeholder="ex. Abonament sală" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <div style={{ display: 'flex', gap: 12 }}>
        <label className="lbl" style={{ flex: '1 1 0' }}>Sumă (lei)<input className="input" inputMode="decimal" required placeholder="150" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
        <label className="lbl" style={{ flex: '1 1 0' }}>Ziua din lună<input className="input" inputMode="numeric" required placeholder="5" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} /></label>
      </div>
      <label className="lbl">Categorie<CategorySelect kind={form.type} value={form.category_id} onChange={(v) => setForm({ ...form, category_id: v })} /></label>
      <button className="btn">Salvează</button>
      {msg && <div className="err">{msg}</div>}
      <div className="small muted">Dacă alegi ziua 31, în lunile mai scurte se trece în ultima zi. Dacă ziua a trecut deja luna asta, o trec și pentru luna curentă, la noapte.</div>
    </form>
  );

  return (
    <>
      <TopBar title="Recurente" hello="Se trec singure în ziua stabilită, în fiecare lună." />
      {error && <div className="err">{error}</div>}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow stack" style={{ gap: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
            <div className="hero" style={{ padding: 22, gap: 2 }}><div className="label">Fixe / lună</div><div className="money" style={{ fontSize: 'clamp(18px, 5.5vw, 30px)', fontWeight: 700 }}>{leiR(fixedOut)}</div></div>
            <div className="stat" style={{ padding: 22 }}><div className="label">Venit fix / lună</div><b style={{ color: 'var(--green)', fontSize: 'clamp(18px, 5.5vw, 30px)' }}>{leiR(fixedIn)}</b></div>
          </div>
          <section className="card" style={{ padding: '8px 28px' }}>
            {data && rules.length === 0 && <div className="empty">Nicio recurentă încă. Adaugă chiria, abonamentele, salariul.</div>}
            {rules.map((r) => {
              const tc = top(r.category_id);
              const col = tc ? catColors(tc.name, tc.kind) : { bg: 'var(--bg)', fg: 'var(--ink)' };
              return (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 0', borderBottom: '1px solid var(--line)', opacity: r.active ? 1 : 0.5 }}>
                  <div style={{ width: 52, flex: '0 0 auto', textAlign: 'center', background: 'var(--bg)', borderRadius: 14, padding: '6px 0' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>ZIUA</div><b style={{ fontSize: 18 }}>{r.day_of_month}</b>
                  </div>
                  <div className="cico desktop-only" style={{ background: col.bg, color: col.fg }}>{tc ? tc.name[0] : '?'}</div>
                  <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                    <div className="ellipsis" style={{ fontSize: 15, fontWeight: 700 }}>{r.name}</div>
                    <div className="small muted ellipsis">{label(r.category_id)}{r.active ? ` · următoarea: ${nextDate(r.day_of_month)}` : ' · oprită'}</div>
                    <b className="mobile-only nowrap" style={{ display: 'block', fontSize: 'clamp(12px, 3.6vw, 14px)', marginTop: 2, color: r.type === 'income' ? 'var(--green)' : 'var(--ink)' }}>{r.type === 'income' ? '+' : '−'}{lei(r.amount)}</b>
                  </div>
                  <b className="desktop-only nowrap" style={{ fontSize: 16, color: r.type === 'income' ? 'var(--green)' : 'var(--ink)' }}>{r.type === 'income' ? '+' : '−'}{lei(r.amount)}</b>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--muted)' }}>
                    <input type="checkbox" checked={r.active} onChange={() => toggle(r)} style={{ width: 20, height: 20, accentColor: '#3B5BDB' }} />
                    <span className="desktop-only">Activ</span>
                  </label>
                  <button type="button" className="iconbtn" aria-label={`Șterge ${r.name}`} style={{ background: 'var(--bg)', width: 36, height: 36, fontSize: 16 }} onClick={() => remove(r)}>×</button>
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
