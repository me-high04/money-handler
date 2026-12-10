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
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { useLoad } from '../context.jsx';

export default function Report() {
  const [month, setMonth] = useState(monthStart());
  const m = useMonth(month);
  const bal = useLoad(() => api.balances(), []);
  if (!m.cur) return (<><TopBar title="Raport lunar" hello="Încasat vs cheltuit, pe categorii" /><MonthSwitch block month={month} setMonth={setMonth} />{m.error ? <div className="err" role="alert">{m.error}</div> : <><div className="hero reserve"><Skeleton lines={3} /></div><div className="card reserve-chart"><Skeleton lines={6} /></div></>}</>);

  const { cur, last, six, catsNow, change } = m;
  const income = Number(cur.income), spent = Number(cur.expenses), saved = Number(cur.savings);
  const diffPct = Number(last.expenses) > 0 ? Math.round(((spent - Number(last.expenses)) / Number(last.expenses)) * 100) : null;
  const max = Math.max(1, ...six.map((s) => Math.max(Number(s.income), Number(s.expenses))));
  const best = six.filter((s) => Number(s.income) > 0).sort((a, b) => Number(b.balance) - Number(a.balance))[0];
  const rows = change.list.filter((x) => x.now || x.prev).sort((a, b) => b.now - a.now);
  const topCat = catsNow[0];
  const left = Number(cur.balance); // încasat − cheltuit − pus deoparte
  const isNow = month === monthStart();
  const sold = bal.data ? Number(bal.data.current_balance) : null;
  const totalSaved = bal.data ? Number(bal.data.savings) : null;
  const verdict = income === 0 && spent === 0 && saved === 0 ? 'Nicio tranzacție în luna asta.'
    : `Ai încasat ${num(income)} și ai cheltuit ${num(spent)} lei${diffPct == null ? '' : diffPct === 0 ? ', la fel ca luna trecută' : `, cu ${Math.abs(diffPct)}% ${diffPct < 0 ? 'mai puțin' : 'mai mult'} decât luna trecută`}.${saved > 0 ? ` Ai pus deoparte ${num(saved)} lei.` : ''}${topCat ? ` Cel mai mult: ${topCat.category} (${num(topCat.total)} lei).` : ''}`;
  const incomeRows = m.incomeRows || [];
  const fmtPct = (now, prev) => { const p = prev > 0 ? Math.round(((now - prev) / prev) * 100) : null; return p == null ? (now ? 'nou' : '0') : Math.abs(p) > 999 ? (p > 0 ? '>+999%' : '<−999%') : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}%`; };

  return (
    <>
      <TopBar title="Raport lunar" hello="Încasat vs cheltuit, pe categorii" />
      <MonthSwitch block month={month} setMonth={setMonth} />
      <nav className="jump mobile-only" aria-label="Sari la secțiune">
        {[['r-sumar', 'Sumar'], ['r-venit', 'Venituri'], ['r-cal', 'Calendar'], ['r-grafic', '6 luni'], ['r-cat', 'Cheltuieli']].map(([id, l]) => (
          <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); const el = document.getElementById(id); el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }); el?.focus({ preventScroll: true }); }}>{l}</a>
        ))}
      </nav>

      <section className="hero" id="r-sumar" tabIndex={-1} aria-label="Concluzia lunii" style={{ gap: 6 }}>
        <div className="label">{left >= 0 ? 'Disponibil din luna asta, după economii' : 'Ai cheltuit și pus deoparte peste ce ai încasat'}</div>
        <Money as="div" className="big" size="clamp(1.9rem, 6vw + 0.75rem, 3rem)" value={Math.abs(left)} sign={left < 0 ? '−' : ''} />
        <div style={{ fontSize: '0.9375rem', lineHeight: 1.45, color: '#E7ECFF' }}>{verdict}</div>
        {isNow && sold != null && <div style={{ fontSize: '0.9375rem', color: '#fff' }}>Sold curent acum: <b>{num(sold)} lei</b>{totalSaved ? <> · la economii: <b>{num(totalSaved)} lei</b></> : null}</div>}
        {best && best.month === month && left > 0 && <span className="badge on-blue">cea mai bună lună din ultimele 6</span>}
      </section>

      <section className="grid4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 11rem), 1fr))' }}>
        <div className="stat"><div className="label">Încasat</div><Money as="b" size="clamp(1.125rem, 3vw + 0.5rem, 1.625rem)" style={{ color: "var(--green)" }} value={income} />
          <div className="sub">{Number(last.income) ? (income === Number(last.income) ? 'la fel ca luna trecută' : `${income > Number(last.income) ? '+' : '−'}${num(Math.abs(income - Number(last.income)))} față de luna trecută`) : ' '}</div></div>
        <div className="stat"><div className="label">Cheltuit</div><Money as="b" size="clamp(1.125rem, 3vw + 0.5rem, 1.625rem)" value={spent} />
          <div className="sub" style={{ fontWeight: 700, color: diffPct == null ? undefined : diffPct <= 0 ? 'var(--green)' : 'var(--warn-ink)' }}>{diffPct == null ? ' ' : `${diffPct > 0 ? '+' : diffPct < 0 ? '−' : ''}${Math.abs(diffPct)}% față de luna trecută`}</div></div>
        <div className="stat"><div className="label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>Pus deoparte <Info term="deoparte" /></div><Money as="b" size="clamp(1.125rem, 3vw + 0.5rem, 1.625rem)" style={{ color: "var(--purple)" }} value={saved} />
          <div className="sub">{income ? `${pct(saved, income)}% din venit` : ' '}</div></div>
      </section>

      <div className="row">
        <section className="card grow stack" id="r-venit" tabIndex={-1} aria-labelledby="h-venit">
          <h2 id="h-venit">De unde ai încasat · {monthShort(month)}</h2>
          {incomeRows.length === 0 ? <div className="empty">Niciun venit trecut în luna asta. Scrie de ex. „+3000 salariu” sau „+120 tips”.</div> : (
            <div className="table-wrap">
              <div className="table-row small muted" style={{ fontSize: '0.8125rem' }}><span>Sursă</span><span>{monthShort(month)}</span><span className="hide-sm">Luna trecută</span><span>Diferență</span></div>
              {incomeRows.map((r) => (
                <div key={r.category}>
                  <div className="table-row">
                    <span className="legend" style={{ minWidth: 0 }}><span className="dot" style={{ background: 'var(--green)' }} /><span className="ellipsis">{r.category}</span></span>
                    <b style={{ color: 'var(--green)' }}>{num(r.now)}</b>
                    <span className="muted hide-sm">{num(r.prev)}</span>
                    <b style={{ color: r.now > r.prev ? 'var(--green)' : r.now < r.prev ? '#B35100' : 'var(--muted)' }}>{fmtPct(r.now, r.prev)}</b>
                  </div>
                  {m.subsOf(r.category, 'income').map((sr) => (
                    <div key={sr.name} className="table-row sub-row"><span className="ellipsis">{sr.name}</span><span>{num(sr.now)}</span><span className="muted hide-sm">{num(sr.prev)}</span><span className="muted">{fmtPct(sr.now, sr.prev)}</span></div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="card side stack savings-box" aria-labelledby="h-eco" style={{ textAlign: 'left', alignItems: 'stretch' }}>
          <h2 id="h-eco" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="wallet" /> Economii</h2>
          <div className="small muted">Nu sunt cheltuieli. Sunt banii tăi, mutați din soldul curent.</div>
          <div><div className="label">Pus deoparte în {monthShort(month)}</div><Money as="b" size="1.5rem" style={{ color: 'var(--purple)' }} value={saved} /></div>
          {Number(cur.goal_savings) > 0 && <div className="small muted">din care la obiective: {num(cur.goal_savings)} lei</div>}
          {totalSaved != null && <div><div className="label">Ai la economii acum</div><Money as="b" size="1.25rem" value={totalSaved} /></div>}
          <Link to="/economii" className="btn sm ghost" style={{ alignSelf: 'flex-start' }}>Vezi economiile</Link>
        </section>
      </div>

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
        <h2 style={{ flexBasis: '100%' }}>Pe ce ai cheltuit · {monthShort(month)} vs luna trecută</h2>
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
        </div>
      </section>
    </>
  );
}
