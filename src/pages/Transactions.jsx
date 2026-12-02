import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TopBar } from '../components/Layout.jsx';
import QuickAdd from '../components/QuickAdd.jsx';
import CategoryPicker from '../components/CategoryPicker.jsx';
import MonthSwitch from '../components/MonthSwitch.jsx';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { monthStart, dayLabel } from '../lib/dates.js';
import { lei, num } from '../lib/format.js';
import { catColors } from '../lib/colors.js';
import { learnKeyword, normalize } from '../lib/parser.js';

const FILTERS = [['all', 'Toate'], ['expense', 'Cheltuieli'], ['income', 'Venituri'], ['recurring', 'Recurente']];

export default function Transactions() {
  const { top, label, refresh, reloadRefs } = useData();
  const [month, setMonth] = useState(monthStart());
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [fixing, setFixing] = useState(null);
  const [open, setOpen] = useState(null);
  const { data, error } = useLoad(() => api.transactions(month), [month]);

  const rows = useMemo(() => {
    let r = data || [];
    if (filter === 'recurring') r = r.filter((t) => t.source === 'recurring');
    else if (filter !== 'all') r = r.filter((t) => t.type === filter);
    if (q.trim()) {
      const nq = normalize(q);
      r = r.filter((t) => normalize(`${t.note || ''} ${label(t.category_id)}`).includes(nq));
    }
    return r;
  }, [data, filter, q, label]);

  const days = useMemo(() => {
    const m = new Map();
    for (const t of rows) {
      if (!m.has(t.occurred_on)) m.set(t.occurred_on, []);
      m.get(t.occurred_on).push(t);
    }
    return [...m.entries()];
  }, [rows]);

  const all = data || [];
  const spent = all.filter((t) => t.type === 'expense' && !t.paid_from_goal).reduce((a, t) => a + Number(t.amount), 0);
  const unknown = all.filter((t) => !t.category_id && !t.paid_from_goal);

  const setCategory = async (t, cat) => {
    try {
      await api.updateTransaction(t.id, { category_id: cat.id });
      const kw = learnKeyword(t.note || t.raw_text || '');
      if (kw) { await api.learn(kw, cat.id); reloadRefs(); }
      setFixing(null);
      refresh();
    } catch (e) { window.alert(e.message); }
  };
  const remove = async (t) => {
    if (!window.confirm(`Șterg „${t.note || 'tranzacția'}” de ${lei(t.amount)}?`)) return;
    try { await api.deleteTransaction(t.id); setOpen(null); refresh(); } catch (e) { window.alert(e.message); }
  };

  return (
    <>
      <TopBar title="Tranzacții" />
      <Link to="/recurente" className="card mobile-only" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span><b>Recurente</b><span className="small muted" style={{ display: 'block' }}>Chirie, abonamente, salariu — se trec singure</span></span>
        <b style={{ color: 'var(--blue-ink)', fontSize: '1.25rem' }}>›</b>
      </Link>
      <div className="desktop-only"><QuickAdd title="Adaugă" showFrequent={false} /></div>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <section className={`card grow stack ${data ? '' : 'reserve'}`}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <MonthSwitch month={month} setMonth={setMonth} />
            <input aria-label="Caută" enterKeyHint="search" autoCapitalize="off" type="search" className="input" placeholder="Caută…" style={{ maxWidth: 220, borderRadius: 999 }} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {FILTERS.map(([k, l]) => (
              <button key={k} type="button" className={`chip ${filter === k ? 'on' : ''}`} style={{ minHeight: '2.5rem' }} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>

            {unknown.length > 0 && (
        <button type="button" className="mobile-only tip warn" style={{ border: 0, textAlign: 'left' }}
          onClick={() => { setOpen(unknown[0].id); setFixing(unknown[0]); }}>
          <b>„{unknown[0].note || unknown[0].raw_text}”</b> n‑a fost recunoscut. Alege categoria ›
        </button>
      )}
          {data && days.length === 0 && <div className="empty">Nicio tranzacție aici încă.</div>}
          {days.map(([day, items]) => {
            const net = items.reduce((a, t) => a + (t.type === 'income' ? 1 : -1) * Number(t.amount), 0);
            return (
              <div key={day}>
                <div className="dayhead"><b>{dayLabel(day)}</b><span className="money">{net >= 0 ? '+' : '−'}{lei(Math.abs(net))}</span></div>
                {items.map((t) => {
                  const tc = top(t.category_id);
                  const col = tc ? catColors(tc.name, tc.kind) : { bg: '#FFF4E6', fg: '#8A3B00', ring: '#F08C00' };
                  return (
                    <div key={t.id}>
                      <div className="txrow" role="button" tabIndex={0} style={{ cursor: 'pointer' }}
                        onClick={() => setOpen(open === t.id ? null : t.id)}
                        onKeyDown={(e) => e.key === 'Enter' && setOpen(open === t.id ? null : t.id)}>
                        <div className="cico" style={{ background: col.bg, color: col.fg }}>{tc ? tc.name[0] : '?'}</div>
                        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                          <div className="name">
                            <span className="ellipsis">{t.note || label(t.category_id)}</span>
                          </div>
                          <div className="small muted" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.25rem 0.375rem', minWidth: 0 }}>
                            <span className="ellipsis">{label(t.category_id)}</span>
                            {t.source === 'recurring' && <span className="tag">recurent</span>}
                            {!t.category_id && !t.paid_from_goal && <span className="tag warn">de verificat</span>}
                            {t.paid_from_goal && <span className="tag">din obiectiv</span>}
                          </div>
                        </div>
                        <div className="amt" style={{ color: t.type === 'income' ? 'var(--green)' : 'var(--ink)' }}>
                          {t.type === 'income' ? '+' : '−'}{lei(t.amount)}
                        </div>
                      </div>
                      {open === t.id && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '0 0 12px 54px' }}>
                          <button type="button" className="chip" onClick={() => setFixing(t)}>Schimbă categoria</button>
                          <button type="button" className="chip" style={{ color: '#A51111' }} onClick={() => remove(t)}>Șterge</button>
                        </div>
                      )}
                      {fixing?.id === t.id && (
                        <div style={{ padding: '0 0 12px 54px' }}>
                          <CategoryPicker kind={t.type} onPick={(c) => setCategory(t, c)} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>

        <aside className="side stack desktop-only" style={{ gap: 24 }}>
          <section className="hero" style={{ gap: 4, padding: 24 }}>
            <div className="label">Cheltuit în lună</div>
            <div className="money" style={{ fontSize: 'clamp(1.5rem, 3vw + 0.25rem, 2.25rem)', fontWeight: 700 }}>−{lei(spent)}</div>
            <div className="label">{all.filter((t) => t.type === 'expense').length} cheltuieli · {all.filter((t) => t.type === 'income').length} venituri</div>
          </section>
          {unknown.length > 0 && (
            <section className="card stack">
              <h2 style={{ fontSize: '1rem' }}>De verificat</h2>
              <div className="muted" style={{ fontSize: '0.875rem' }}>
                <b style={{ color: 'var(--ink)' }}>„{unknown[0].note || unknown[0].raw_text}”</b> n‑a fost recunoscut. Unde îl pun?
              </div>
              <CategoryPicker kind={unknown[0].type} onPick={(c) => setCategory(unknown[0], c)} />
              <div className="small muted">Țin minte alegerea pentru data viitoare.</div>
            </section>
          )}
          <div className="small muted" style={{ padding: '0 8px' }}>Apasă pe o tranzacție ca s-o modifici sau s-o ștergi. Total {num(all.length)} în {month.slice(0, 7)}.</div>
        </aside>
      </div>
    </>
  );
}
