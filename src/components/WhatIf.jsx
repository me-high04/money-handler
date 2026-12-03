import { useMemo, useState } from 'react';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { categoryMonthlyAvg, whatIf } from '../lib/insights.js';
import { addMonths, monthStart } from '../lib/dates.js';
import { lei } from '../lib/format.js';
import { catColors } from '../lib/colors.js';
import Icon from './Icon.jsx';

// categoriile pe care chiar le poți controla, puse primele
const PREFER = ['Alcool', 'Țigări & tutun', 'Distracție', 'Mâncare', 'Personal', 'Cadouri', 'Transport', 'Abonamente'];
const dayBefore = (iso) => { const d = new Date(`${iso}T00:00:00`); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };

export default function WhatIf({ goals, free }) {
  const { top } = useData();
  const m0 = monthStart();
  const tx = useLoad(() => api.transactionsRange(addMonths(m0, -3), dayBefore(m0)), []);
  const cats = useMemo(() => {
    if (!tx.data) return [];
    const all = categoryMonthlyAvg(tx.data, (id) => top(id)?.name).filter((c) => c.avg >= 20 && c.name !== 'Locuință');
    return all.sort((a, b) => (PREFER.indexOf(a.name) + 1 || 99) - (PREFER.indexOf(b.name) + 1 || 99)).slice(0, 6);
  }, [tx.data, top]);
  const [cat, setCat] = useState(null);
  const [pct, setPct] = useState(50);
  const active = cats.find((c) => c.name === cat) || cats[0];
  if (!goals?.length || !tx.data || !active) return null;
  const r = whatIf({ goals, free, avg: active.avg, pct });
  const changed = r.rows.filter((x) => x.monthsSooner > 0 || x.fixed);
  return (
    <section className="card stack" aria-labelledby="h-whatif">
      <h2 id="h-whatif" className="sec-title">Ce‑ar fi dacă…</h2>
      <div className="chips" role="group" aria-label="Categoria">
        {cats.map((c) => (
          <button key={c.name} type="button" aria-pressed={active.name === c.name} className={`chip ${active.name === c.name ? 'on' : ''}`} onClick={() => setCat(c.name)}>
            <span className="dot" style={{ background: catColors(c.name).ring }} />{c.name}
          </button>
        ))}
      </div>
      <label htmlFor="wi-pct" style={{ fontSize: '0.9375rem' }}>
        …tai <b>{pct}%</b> din {active.name} (acum ~{lei(active.avg)}/lună)
      </label>
      <input id="wi-pct" className="range" type="range" min="10" max="100" step="10" value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-valuetext={`${pct}%`} />
      <div className="tip ok">Economisești <b>{lei(r.extra)}/lună</b>, adică <b>{lei(r.yearly)}/an</b>.</div>
      <div>
        {r.rows.map((x) => (
          <div key={x.id} className="subrow">
            <span className="ellipsis" style={{ flex: '1 1 8rem', minWidth: 0, fontWeight: 700 }}>{x.name}</span>
            <span className="small nowrap">{x.before}</span>
            <Icon name="next" size="0.9rem" />
            <span className="small nowrap" style={{ fontWeight: 700, color: x.monthsSooner > 0 || x.fixed ? 'var(--green)' : 'var(--ink)' }}>{x.after}</span>
            {x.monthsSooner > 0 && <span className="badge ok">cu {x.monthsSooner} {x.monthsSooner === 1 ? 'lună' : 'luni'} mai devreme</span>}
            {x.fixed && !(x.monthsSooner > 0) && <span className="badge ok">acum încape la termen</span>}
          </div>
        ))}
      </div>
      {!changed.length && <div className="small muted">La procentul ăsta nu se schimbă termenele. Încearcă mai mult sau altă categorie.</div>}
      <div className="small muted">Estimare pe media ultimelor 3 luni încheiate.</div>
    </section>
  );
}
