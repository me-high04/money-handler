import { useState } from 'react';
import { useData } from '../context.jsx';
import { api } from '../lib/api.js';
import { humanError } from './Feedback.jsx';

// Listă de categorii cu subcategorii grupate (optgroup) + „Categorie nouă…” (ex. o sursă de venit nouă)
export default function CategorySelect({ kind, value, onChange, id }) {
  const { categories, reloadRefs } = useData();
  const tops = categories.filter((c) => !c.parent_id && c.kind === kind);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    const n = name.trim();
    if (!n) { setErr(kind === 'income' ? 'Scrie de unde vin banii, ex. „Chirie apartament”.' : 'Scrie numele categoriei.'); return; }
    const same = tops.find((c) => c.name.toLowerCase() === n.toLowerCase());
    if (same) { onChange(same.id); setAdding(false); setName(''); return; }
    setBusy(true); setErr(null);
    try {
      const row = await api.addCategory({ name: n[0].toUpperCase() + n.slice(1), kind, keywords: [n.toLowerCase()] });
      await reloadRefs?.();
      onChange(row.id); setAdding(false); setName('');
    } catch (e) { setErr(humanError(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <select id={id} className="input" value={adding ? '__new' : value} onChange={(e) => { if (e.target.value === '__new') { setAdding(true); return; } setAdding(false); onChange(e.target.value); }}>
        <option value="">{kind === 'income' ? 'De unde vin banii…' : 'Alege categoria…'}</option>
        {tops.map((t) => {
          const kids = categories.filter((c) => c.parent_id === t.id);
          return kids.length ? (
            <optgroup key={t.id} label={t.name}>
              <option value={t.id}>{t.name} (general)</option>
              {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </optgroup>
          ) : <option key={t.id} value={t.id}>{t.name}</option>;
        })}
        <option value="__new">＋ {kind === 'income' ? 'Sursă de venit nouă…' : 'Categorie nouă…'}</option>
      </select>
      {adding && (
        <span className="stack fold-in" style={{ gap: 6, marginTop: 8, display: 'flex' }}>
          <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="input" style={{ flex: '1 1 10rem' }} autoFocus placeholder={kind === 'income' ? 'ex. Chirie apartament, Vânzări OLX' : 'ex. Sport, Cadouri'} value={name}
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } }} />
            <button type="button" className="btn sm blue" disabled={busy} aria-busy={busy} onClick={create}>Adaugă</button>
            <button type="button" className="btn sm ghost" onClick={() => { setAdding(false); setErr(null); setName(''); }}>Renunță</button>
          </span>
          {err && <span className="field-err" role="alert">{err}</span>}
        </span>
      )}
    </>
  );
}
