import { useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import MonthSwitch from '../components/MonthSwitch.jsx';
import { CategoryDonut } from '../components/Pieces.jsx';
import { useMonth } from '../lib/useMonth.js';
import { monthStart, monthShort, monthLabel } from '../lib/dates.js';
import { leiR as lei, num, pct } from '../lib/format.js';
import { catColors } from '../lib/colors.js';

export default function Report() {
  const [month, setMonth] = useState(monthStart());
  const m = useMonth(month);
  if (!m.cur) return (<><TopBar title="Raport" />{m.error ? <div className="err" role="alert">{m.error}</div> : <div className="empty">Se încarcă…</div>}</>);

  const { cur, last, six, catsNow, change } = m;
  const income = Number(cur.income), spent = Number(cur.expenses), saved = Number(cur.savings);
  const diffPct = Number(last.expenses) > 0 ? Math.round(((spent - Number(last.expenses)) / Number(last.expenses)) * 100) : null;
  const max = Math.max(1, ...six.map((s) => Math.max(Number(s.income), Number(s.expenses))));
  const best = six.filter((s) => Number(s.income) > 0).sort((a, b) => Number(b.balance) - Number(a.balance))[0];
  const rows = change.list.filter((x) => x.now || x.prev).sort((a, b) => b.now - a.now);

  return (
    <>
      <TopBar title="Raport lunar" left={null} />
      <MonthSwitch month={month} setMonth={setMonth} />

      <section className="grid4">
        <div className="stat"><div className="label">Încasat</div><b style={{ color: 'var(--green)' }}>{lei(income)}</b>
          <div className="sub">{Number(last.income) ? (income === Number(last.income) ? 'la fel ca luna trecută' : `${income > Number(last.income) ? '+' : '−'}${num(Math.abs(income - Number(last.income)))} față de luna trecută`) : ' '}</div></div>
        <div className="stat"><div className="label">Cheltuit</div><b>{lei(spent)}</b>
          <div className="sub" style={{ fontWeight: 700, color: diffPct == null ? undefined : diffPct <= 0 ? 'var(--green)' : 'var(--warn-ink)' }}>{diffPct == null ? ' ' : `${diffPct > 0 ? '+' : diffPct < 0 ? '−' : ''}${Math.abs(diffPct)}% față de luna trecută`}</div></div>
        <div className="stat"><div className="label">Pus deoparte</div><b style={{ color: '#5F3DC4' }}>{lei(saved)}</b>
          <div className="sub">{income ? `${pct(saved, income)}% din venit` : ' '}</div></div>
        <div className="hero" style={{ padding: 20, gap: 2, borderRadius: 22 }}><div className="label" style={{ fontSize: '0.8125rem' }}>Rămas</div><b className="money" style={{ fontSize: 'clamp(1.125rem, 5vw + 0.25rem, 1.625rem)' }}>{lei(cur.balance)}</b>
          <div className="label" style={{ fontSize: '0.8125rem' }}>{best && best.month === month && Number(cur.balance) > 0 ? 'cea mai bună lună din 6' : ' '}</div></div>
      </section>

      <div className="row">
        <section className="card grow stack">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
            <h2>Încasat vs cheltuit · ultimele 6 luni</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem 1rem' }} className="small muted">
              <span className="legend" style={{ fontSize: '0.8125rem' }}><span className="dot" style={{ background: '#B2F2BB', borderRadius: 3 }} />Încasat</span>
              <span className="legend" style={{ fontSize: '0.8125rem' }}><span className="dot" style={{ background: '#3B5BDB', borderRadius: 3 }} />Cheltuit</span>
            </div>
          </div>
          <div role="img" aria-label="Grafic încasat vs cheltuit pe 6 luni"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 12, alignItems: 'end', height: 200, borderBottom: '1px solid var(--field)' }}>
            {six.map((s) => (
              <div key={s.month} title={`${monthLabel(s.month)}: +${num(s.income)} / −${num(s.expenses)}`}
                style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 4, height: 200 }}>
                <div style={{ width: '32%', maxWidth: 22, height: `${(Number(s.income) / max) * 190}px`, background: '#B2F2BB', borderRadius: '6px 6px 0 0' }} />
                <div style={{ width: '32%', maxWidth: 22, height: `${(Number(s.expenses) / max) * 190}px`, background: s.month === month ? '#3B5BDB' : '#91A7FF', borderRadius: '6px 6px 0 0' }} />
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 12, textAlign: 'center' }} className="small muted">
            {six.map((s) => <div key={s.month} className="axis-label">{monthShort(s.month)}</div>)}
          </div>
        </section>
        <section className="dark side">
          <div className="eyebrow">CE S-A SCHIMBAT</div>
          {change.up && <div className="body" style={{ color: '#F3F5FB' }}><b>{change.up.category} +{num(change.up.diff)} lei</b> față de luna trecută.</div>}
          {change.down && <div className="body" style={{ color: '#F3F5FB' }}><b>{change.down.category} −{num(-change.down.diff)} lei</b>. Bine!</div>}
          {!change.up && !change.down && <div className="body">Nicio schimbare mare față de luna trecută.</div>}
          {m.goals?.length > 0 && (
            <div className="body"><b style={{ color: '#F3F5FB' }}>Obiective:</b>{' '}
              {m.goals.map((g) => `${g.name} ${pct(Number(g.saved), Number(g.target_amount))}%`).join(', ')}
            </div>
          )}
        </section>
      </div>

      <section className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'center' }}>
        <div style={{ flex: '0 1 auto' }}><CategoryDonut cats={catsNow} total={spent} size={180} compact /></div>
        <div className="table-wrap" style={{ flex: '1 1 420px', minWidth: 0 }}>
          <div className="table-row small muted" style={{ fontSize: '0.8125rem' }}><span>Categorie</span><span>{monthShort(month)}</span><span className="hide-sm">Luna trecută</span><span>Diferență</span></div>
          {rows.length === 0 && <div className="empty">Nimic de comparat încă.</div>}
          {rows.map((r) => (
            <div key={r.category}>
            <div className="table-row">
              <span className="legend" style={{ minWidth: 0 }}><span className="dot" style={{ background: catColors(r.category).ring }} /><span className="ellipsis">{r.category}</span></span>
              <b>{num(r.now)}</b>
              <span className="muted hide-sm">{num(r.prev)}</span>
              <b style={{ color: r.diff > 0 ? '#B35100' : r.diff < 0 ? 'var(--green)' : 'var(--muted)' }}>
                {r.pct == null ? (r.now ? 'nou' : '0') : Math.abs(r.pct) > 999 ? (r.pct > 0 ? '>+999%' : '<−999%') : `${r.pct > 0 ? '+' : r.pct < 0 ? '−' : ''}${Math.abs(r.pct)}%`}
              </b>
            </div>
            {m.subsOf(r.category).map((sr) => {
              const d = sr.now - sr.prev;
              const p = sr.prev > 0 ? Math.round((d / sr.prev) * 100) : null;
              return (
                <div key={sr.name} className="table-row sub-row">
                  <span className="ellipsis">{sr.name}</span>
                  <span>{num(sr.now)}</span>
                  <span className="muted hide-sm">{num(sr.prev)}</span>
                  <span style={{ color: d > 0 ? '#B35100' : d < 0 ? 'var(--green)' : 'var(--muted)' }}>
                    {p == null ? (sr.now ? 'nou' : '0') : Math.abs(p) > 999 ? (p > 0 ? '>+999%' : '<−999%') : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}%`}
                  </span>
                </div>
              );
            })}
            </div>
          ))}
          {catsNow.find((c) => c.category === 'Economii / Obiective') && (
            <div className="table-row">
              <span className="legend"><span className="dot" style={{ background: catColors('Economii / Obiective').ring }} />Economii / Obiective</span>
              <b>{num(catsNow.find((c) => c.category === 'Economii / Obiective').total)}</b><span className="hide-sm" /><span />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
