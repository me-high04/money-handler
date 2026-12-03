import { useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import MonthSwitch from '../components/MonthSwitch.jsx';
import { CategoryDonut } from '../components/Pieces.jsx';
import { useMonth } from '../lib/useMonth.js';
import { monthStart, monthShort, monthLabel } from '../lib/dates.js';
import { leiR as lei, num, pct } from '../lib/format.js';
import { catColors } from '../lib/colors.js';
import Money from '../components/Money.jsx';
import CalendarCard from '../components/CalendarCard.jsx';
import { reducedMotion } from '../components/Dialog.jsx';
import Info, { Skeleton } from '../components/Info.jsx';

export default function Report() {
  const [month, setMonth] = useState(monthStart());
  const m = useMonth(month);
  if (!m.cur) return (<><TopBar title="Raport lunar" hello="Încasat vs cheltuit, pe categorii" /><MonthSwitch block month={month} setMonth={setMonth} />{m.error ? <div className="err" role="alert">{m.error}</div> : <><div className="hero reserve"><Skeleton lines={3} /></div><div className="card reserve-chart"><Skeleton lines={6} /></div></>}</>);

  const { cur, last, six, catsNow, change } = m;
  const income = Number(cur.income), spent = Number(cur.expenses), saved = Number(cur.savings);
  const diffPct = Number(last.expenses) > 0 ? Math.round(((spent - Number(last.expenses)) / Number(last.expenses)) * 100) : null;
  const max = Math.max(1, ...six.map((s) => Math.max(Number(s.income), Number(s.expenses))));
  const best = six.filter((s) => Number(s.income) > 0).sort((a, b) => Number(b.balance) - Number(a.balance))[0];
  const rows = change.list.filter((x) => x.now || x.prev).sort((a, b) => b.now - a.now);
  const topCat = catsNow.filter((c) => c.category !== 'Economii / Obiective')[0];
  const verdict = income === 0 && spent === 0 ? 'Nicio tranzacție în luna asta.'
    : `Ai încasat ${num(income)} și ai cheltuit ${num(spent)} lei${diffPct == null ? '' : diffPct === 0 ? ', la fel ca luna trecută' : `, cu ${Math.abs(diffPct)}% ${diffPct < 0 ? 'mai puțin' : 'mai mult'} decât luna trecută`}.${topCat ? ` Cel mai mult: ${topCat.category} (${num(topCat.total)} lei).` : ''}`;

  return (
    <>
      <TopBar title="Raport lunar" hello="Încasat vs cheltuit, pe categorii" />
      <MonthSwitch block month={month} setMonth={setMonth} />
      <nav className="jump mobile-only" aria-label="Sari la secțiune">
        {[['r-sumar', 'Sumar'], ['r-cal', 'Calendar'], ['r-grafic', '6 luni'], ['r-cat', 'Pe categorii']].map(([id, l]) => (
          <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); const el = document.getElementById(id); el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }); el?.focus({ preventScroll: true }); }}>{l}</a>
        ))}
      </nav>

      <section className="hero" id="r-sumar" tabIndex={-1} aria-label="Concluzia lunii" style={{ gap: 6 }}>
        <div className="label">{Number(cur.balance) >= 0 ? 'Ți-au rămas' : 'Ai cheltuit peste ce ai încasat'}</div>
        <Money as="div" className="big" size="clamp(1.9rem, 6vw + 0.75rem, 3rem)" value={Math.abs(Number(cur.balance))} sign={Number(cur.balance) < 0 ? '−' : ''} />
        <div style={{ fontSize: '0.9375rem', lineHeight: 1.45, color: '#E7ECFF' }}>{verdict}</div>
        {best && best.month === month && Number(cur.balance) > 0 && <span className="badge on-blue">cea mai bună lună din ultimele 6</span>}
      </section>

      <section className="grid4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 11rem), 1fr))' }}>
        <div className="stat"><div className="label">Încasat</div><Money as="b" size="clamp(1.125rem, 3vw + 0.5rem, 1.625rem)" style={{ color: "var(--green)" }} value={income} />
          <div className="sub">{Number(last.income) ? (income === Number(last.income) ? 'la fel ca luna trecută' : `${income > Number(last.income) ? '+' : '−'}${num(Math.abs(income - Number(last.income)))} față de luna trecută`) : ' '}</div></div>
        <div className="stat"><div className="label">Cheltuit</div><Money as="b" size="clamp(1.125rem, 3vw + 0.5rem, 1.625rem)" value={spent} />
          <div className="sub" style={{ fontWeight: 700, color: diffPct == null ? undefined : diffPct <= 0 ? 'var(--green)' : 'var(--warn-ink)' }}>{diffPct == null ? ' ' : `${diffPct > 0 ? '+' : diffPct < 0 ? '−' : ''}${Math.abs(diffPct)}% față de luna trecută`}</div></div>
        <div className="stat"><div className="label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>Pus deoparte <Info term="deoparte" /></div><Money as="b" size="clamp(1.125rem, 3vw + 0.5rem, 1.625rem)" style={{ color: "var(--purple)" }} value={saved} />
          <div className="sub">{income ? `${pct(saved, income)}% din venit` : ' '}</div></div>
      </section>

      <CalendarCard month={month} />

      <div className="row">
        <section className="card grow stack" id="r-grafic" tabIndex={-1}>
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
                <div className="vbar" style={{ width: '32%', maxWidth: 22, height: `${(Number(s.income) / max) * 190}px`, background: '#B2F2BB', borderRadius: '6px 6px 0 0' }} />
                <div className="vbar" style={{ width: '32%', maxWidth: 22, height: `${(Number(s.expenses) / max) * 190}px`, background: s.month === month ? '#3B5BDB' : '#91A7FF', borderRadius: '6px 6px 0 0', animationDelay: '60ms' }} />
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

      <section className="card" id="r-cat" tabIndex={-1} style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'center' }}>
        <h2 style={{ flexBasis: '100%' }}>Pe categorii · {monthShort(month)} vs luna trecută</h2>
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
