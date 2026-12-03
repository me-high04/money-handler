import { useState } from 'react';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { monthCalendar, weekdayPattern } from '../lib/insights.js';
import { addMonths, monthEnd } from '../lib/dates.js';
import { lei, num } from '../lib/format.js';
import { Skeleton } from './Info.jsx';

const WD = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];
const WDL = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'];

// Calendarul lunii: fiecare zi colorată după cât ai cheltuit; apeși pe o zi și vezi ce a fost
export default function CalendarCard({ month }) {
  const { label } = useData();
  const tx = useLoad(() => api.transactions(month), [month]);
  const hist = useLoad(() => api.transactionsRange(addMonths(month, -2), monthEnd(month)), [month]);
  const [sel, setSel] = useState(null);
  if (!tx.data) return <section className="card reserve-chart"><Skeleton lines={5} /></section>;
  const c = monthCalendar(month, tx.data);
  const wp = hist.data ? weekdayPattern(hist.data) : null;
  const [y, m] = month.split('-').map(Number);
  const level = (v) => (v <= 0 ? 0 : v < c.max * 0.25 ? 1 : v < c.max * 0.5 ? 2 : v < c.max * 0.8 ? 3 : 4);
  const today = new Date();
  const isThisMonth = today.getFullYear() === y && today.getMonth() + 1 === m;
  const day = sel != null ? sel : null;
  return (
    <section className="card stack" aria-labelledby="h-cal" id="r-cal" tabIndex={-1}>
      <div className="sec-head">
        <h2 id="h-cal" className="sec-title">Calendarul lunii</h2>
        <span className="cal-legend small muted" aria-hidden="true">puțin <i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /> mult</span>
      </div>
      <div className="cal" role="grid" aria-label="Cheltuieli pe zile">
        {WD.map((w) => <div key={w} className="cal-h" aria-hidden="true">{w}</div>)}
        {Array.from({ length: c.offset }, (_, i) => <div key={`e${i}`} aria-hidden="true" />)}
        {c.totals.map((v, i) => {
          const future = isThisMonth && i + 1 > today.getDate();
          const wd = WDL[(c.offset + i) % 7];
          return (
            <button key={i} type="button" className={`cal-d l${level(v)} ${sel === i ? 'on' : ''} ${isThisMonth && i + 1 === today.getDate() ? 'today' : ''}`} disabled={future}
              aria-pressed={sel === i} aria-label={`${wd} ${i + 1}: ${v ? lei(v) : 'nimic cheltuit'}`} onClick={() => setSel(sel === i ? null : i)}>
              <span className="cal-n">{i + 1}</span>
              {v > 0 && <span className="cal-v">{v >= 1000 ? `${Math.round(v / 100) / 10}k` : num(v)}</span>}
            </button>
          );
        })}
      </div>
      {day != null && (
        <div className="cal-detail fold-in" aria-live="polite">
          <b>{WDL[(c.offset + day) % 7]} {day + 1}: {c.totals[day] ? lei(c.totals[day]) : 'nimic cheltuit'}</b>
          {c.items[day].slice(0, 6).map((t) => <div key={t.id} className="small" style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}><span className="ellipsis">{t.note || label(t.category_id)}</span><span className="nowrap">{lei(t.amount)}</span></div>)}
          {c.items[day].length > 6 && <div className="small muted">și încă {c.items[day].length - 6}</div>}
        </div>
      )}
      {wp?.top && wp.top.vsAvgPct > 15 && (
        <div className="tip warn">În ultimele 3 luni, <b>{wp.top.day}</b> e ziua în care cheltui cel mai mult: în medie {lei(Math.round(wp.top.avg))}, cu {wp.top.vsAvgPct}% peste o zi obișnuită.</div>
      )}
    </section>
  );
}
