import { useMemo, useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import SavingsTabs from '../components/SavingsTabs.jsx';
import SavingsDialog, { OpeningDialog } from '../components/SavingsDialog.jsx';
import Money from '../components/Money.jsx';
import Icon from '../components/Icon.jsx';
import Info, { Skeleton } from '../components/Info.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { lei, leiR } from '../lib/format.js';
import { addMonths, dayLabel, monthStart, MONTHS } from '../lib/dates.js';

const monthName = (m) => { const [y, mm] = m.split('-').map(Number); return `${MONTHS[mm - 1]} ${y}`; };

export default function Savings() {
  const fb = useFeedback();
  const { refresh } = useData();
  const [v, setV] = useState(0);
  const bal = useLoad(() => api.balances(), [v]);
  const moves = useLoad(() => api.savingsMoves(), [v]);
  const settings = useLoad(() => api.settings(), [v]);
  const [dlg, setDlg] = useState(null); // 'in' | 'out' | 'opening'
  const reload = () => { setV((x) => x + 1); refresh(); };

  const list = moves.data || [];
  const m0 = monthStart();
  const thisMonth = list.filter((x) => x.occurred_on >= m0).reduce((a, x) => a + Number(x.amount), 0);
  const six = useMemo(() => Array.from({ length: 6 }, (_, i) => addMonths(m0, i - 5)).map((m) => ({
    m, v: list.filter((x) => x.occurred_on >= m && x.occurred_on < addMonths(m, 1)).reduce((a, x) => a + Number(x.amount), 0)
  })), [list, m0]);
  const max = Math.max(1, ...six.map((x) => Math.abs(x.v)));
  const groups = useMemo(() => {
    const g = new Map();
    for (const x of list) { const k = x.occurred_on.slice(0, 7) + '-01'; if (!g.has(k)) g.set(k, []); g.get(k).push(x); }
    return [...g.entries()];
  }, [list]);
  const savings = bal.data ? Number(bal.data.savings) : null;

  const remove = async (x) => {
    const ok = await fb.confirm({ title: 'Ștergi mișcarea?', body: <>{x.amount > 0 ? 'Pus deoparte' : 'Scos'} <b>{lei(Math.abs(x.amount))}</b> pe {dayLabel(x.occurred_on)}. Economiile și soldul curent se recalculează.</>, confirm: 'Șterge', danger: true });
    if (!ok) return;
    try { await api.deleteSavingsMove(x.id); reload(); fb.ok('Șters.'); } catch (e) { fb.err(e); }
  };

  return (
    <>
      <TopBar title="Economii" hello="Bani puși deoparte, cu sau fără obiectiv" />
      <SavingsTabs />
      <section className="savings-hero" aria-labelledby="h-sav">
        <div className="label" id="h-sav" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Ai pus deoparte <Info term="economii" /></div>
        <Money as="div" className="big" size="clamp(1.9rem, 6vw + 0.75rem, 3rem)" value={savings} />
        <div className="label">{moves.data ? (thisMonth > 0 ? `+${leiR(thisMonth)} luna asta` : thisMonth < 0 ? `−${leiR(-thisMonth)} luna asta` : 'Nimic pus luna asta încă') : ' '}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          <button type="button" className="btn sav-in" style={{ flex: '1 1 9rem' }} onClick={() => setDlg('in')}><Icon name="plus" size="1.1rem" /> Pune deoparte</button>
          <button type="button" className="btn sav-out" style={{ flex: '1 1 7rem' }} disabled={!savings} onClick={() => setDlg('out')}>Scoate</button>
        </div>
      </section>

      {list.length > 0 && (
        <section className="card stack" aria-labelledby="h-sav6">
          <h2 id="h-sav6" className="sec-title">Pe ultimele 6 luni</h2>
          <div className="sav-bars">
            {six.map((x) => (
              <div key={x.m} className="sav-col" title={`${monthName(x.m)}: ${x.v >= 0 ? '+' : '−'}${lei(Math.abs(x.v))}`}>
                <span className="small nowrap">{x.v ? `${x.v > 0 ? '+' : '−'}${leiR(Math.abs(x.v)).replace(' lei', '')}` : ''}</span>
                <div className="sav-track"><div className="vbar" style={{ height: `${(Math.abs(x.v) / max) * 100}%`, background: x.v >= 0 ? '#7950F2' : '#FF8787' }} /></div>
                <span className="axis-label">{MONTHS[Number(x.m.slice(5, 7)) - 1].slice(0, 3)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className={`card ${moves.data ? '' : 'reserve'}`} aria-labelledby="h-savh">
        <h2 id="h-savh" className="sec-title">Istoric {moves.data && <span className="count">{list.length}</span>}</h2>
        {!moves.data && <Skeleton lines={4} />}
        {moves.data && !list.length && <div className="empty">Nimic încă. Apasă „Pune deoparte” sau scrie „300 economii” la Adaugă rapid.</div>}
        {groups.map(([m, xs]) => (
          <div key={m} className="daygroup">
            <div className="dayhead"><b>{monthName(m)}</b><span className="money">{(() => { const t = xs.reduce((a, x) => a + Number(x.amount), 0); return `${t >= 0 ? '+' : '−'}${lei(Math.abs(t))}`; })()}</span></div>
            {xs.map((x) => (
              <div key={x.id} className="subrow">
                <span className="cico" style={{ background: x.amount > 0 ? '#F3F0FF' : 'var(--danger-soft)', color: x.amount > 0 ? '#5F3DC4' : 'var(--danger)' }}>{x.amount > 0 ? '+' : '−'}</span>
                <span style={{ flex: '1 1 8rem', minWidth: 0 }}>
                  <b className="ellipsis" style={{ display: 'block' }}>{x.note || (x.amount > 0 ? 'Pus deoparte' : 'Scos din economii')}</b>
                  <span className="small muted">{dayLabel(x.occurred_on)}</span>
                </span>
                <b className="nowrap" style={{ color: x.amount > 0 ? 'var(--purple)' : 'var(--ink)' }}>{x.amount > 0 ? '+' : '−'}{lei(Math.abs(x.amount))}</b>
                <button type="button" className="iconbtn" aria-label="Șterge" style={{ background: 'var(--bg)', color: 'var(--danger)' }} onClick={() => remove(x)}><Icon name="trash" size="1rem" /></button>
              </div>
            ))}
          </div>
        ))}
        {settings.data?.savings_opening > 0 && <div className="small muted" style={{ marginTop: 8 }}>Plus {lei(settings.data.savings_opening)} pe care le aveai deja la pornire · <button type="button" className="linkbtn" onClick={() => setDlg('opening')}>schimbă</button></div>}
      </section>

      {(dlg === 'in' || dlg === 'out') && <SavingsDialog mode={dlg} savings={savings || 0} available={bal.data ? Number(bal.data.current_balance) : null} onClose={() => setDlg(null)} onDone={reload} />}
      {dlg === 'opening' && <OpeningDialog current={settings.data} onClose={() => setDlg(null)} onDone={reload} />}
    </>
  );
}
