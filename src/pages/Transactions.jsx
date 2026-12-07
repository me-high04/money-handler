import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TopBar } from '../components/Layout.jsx';
import QuickAdd from '../components/QuickAdd.jsx';
import CategoryPicker from '../components/CategoryPicker.jsx';
import MonthSwitch from '../components/MonthSwitch.jsx';
import HistoryTabs from '../components/HistoryTabs.jsx';
import EditTransaction from '../components/EditTransaction.jsx';
import Icon from '../components/Icon.jsx';
import Money from '../components/Money.jsx';
import Info, { Skeleton } from '../components/Info.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { monthStart, dayLabel } from '../lib/dates.js';
import { lei, num } from '../lib/format.js';
import { catColors } from '../lib/colors.js';
import { learnKeyword, normalize } from '../lib/parser.js';

const FILTERS = [['all', 'Toate'], ['expense', 'Cheltuieli'], ['income', 'Venituri'], ['recurring', 'Recurente'], ['unknown', 'De verificat']];

export default function Transactions() {
  const { top, label, refresh, reloadRefs } = useData();
  const fb = useFeedback();
  const [params, setParams] = useSearchParams();
  const [month, setMonth] = useState(monthStart());
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [fixing, setFixing] = useState(null);
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const searchRef = useRef(null);
  const { data, error } = useLoad(() => api.transactions(month), [month]);

  const all = data || [];
  const isUnknown = (t) => !t.category_id && !t.paid_from_goal;
  const counts = useMemo(() => ({
    all: all.length,
    expense: all.filter((t) => t.type === 'expense').length,
    income: all.filter((t) => t.type === 'income').length,
    recurring: all.filter((t) => t.source === 'recurring').length,
    unknown: all.filter(isUnknown).length
  }), [all]);

  const rows = useMemo(() => {
    let r = all;
    if (filter === 'recurring') r = r.filter((t) => t.source === 'recurring');
    else if (filter === 'unknown') r = r.filter(isUnknown);
    else if (filter !== 'all') r = r.filter((t) => t.type === filter);
    if (q.trim()) {
      const nq = normalize(q);
      r = r.filter((t) => normalize(`${t.note || ''} ${label(t.category_id)} ${t.amount}`).includes(nq));
    }
    return r;
  }, [all, filter, q, label]);

  const days = useMemo(() => {
    const m = new Map();
    for (const t of rows) {
      if (!m.has(t.occurred_on)) m.set(t.occurred_on, []);
      m.get(t.occurred_on).push(t);
    }
    return [...m.entries()];
  }, [rows]);

  const spent = all.filter((t) => t.type === 'expense' && !t.paid_from_goal).reduce((a, t) => a + Number(t.amount), 0);
  const earned = all.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0);
  const unknown = all.filter(isUnknown);

  // venit din „De făcut” (Acasă): deschide direct prima tranzacție de verificat
  useEffect(() => {
    if (params.get('verifica') && data) {
      if (unknown[0]) { setFilter('unknown'); setOpen(unknown[0].id); setFixing(unknown[0]); }
      params.delete('verifica'); setParams(params, { replace: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const setCategory = async (t, cat) => {
    try {
      await api.updateTransaction(t.id, { category_id: cat.id });
      const kw = learnKeyword(t.note || t.raw_text || '');
      if (kw) { await api.learn(kw, cat.id); reloadRefs(); }
      setFixing(null); setOpen(null);
      refresh();
      fb.ok(kw ? `Mutat la ${label(cat.id)}. Data viitoare „${kw}” merge singur acolo.` : `Mutat la ${label(cat.id)}.`);
    } catch (e) { fb.err(e); }
  };
  const remove = async (t) => {
    const ok = await fb.confirm({
      title: 'Ștergi tranzacția?',
      body: <>„<b>{t.note || label(t.category_id)}</b>”, {t.type === 'income' ? '+' : '−'}{lei(t.amount)}, din {dayLabel(t.occurred_on)}. Totalurile lunii se recalculează.</>,
      confirm: 'Șterge', danger: true
    });
    if (!ok) return;
    try {
      await api.deleteTransaction(t.id); setOpen(null); refresh();
      const { id, created_at, user_id, ...copy } = t; // eslint-disable-line no-unused-vars
      fb.ok('Tranzacția a fost ștearsă.', { ms: 5000, action: { label: 'Anulează', run: async () => { try { await api.addTransaction(copy); refresh(); } catch (e) { fb.err(e); } } } });
    } catch (e) { fb.err(e); }
  };
  const toggle = (id) => { setOpen(open === id ? null : id); setFixing(null); };

  return (
    <>
      <TopBar title="Istoric" hello="Tot ce ai cheltuit și încasat, pe zile" />
      <HistoryTabs />
      <div className="desktop-only"><QuickAdd title="Adaugă" showFrequent={false} /></div>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <section className={`card grow stack txlist ${data ? '' : 'reserve'}`} aria-label="Tranzacții">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <MonthSwitch block month={month} setMonth={setMonth} />
            <div className="search">
              <Icon name="search" size="1.125rem" className="search-ico" />
              <input ref={searchRef} aria-label="Caută" enterKeyHint="search" autoCapitalize="off" type="search" className="input"
                placeholder="Caută notă, categorie, sumă" value={q} onChange={(e) => setQ(e.target.value)} />
              {q && <button type="button" className="search-x" aria-label="Șterge căutarea" onClick={() => { setQ(''); searchRef.current?.focus(); }}><Icon name="x" size="1rem" /></button>}
            </div>
          </div>
          {/* rezumatul lunii, pe telefon (pe desktop e în dreapta) */}
          <div className="mobile-only sumline" aria-live="polite">
            <span>Cheltuit <Money as="b" value={data ? spent : null} sign="−" /></span>
            <span>Încasat <Money as="b" value={data ? earned : null} sign="+" style={{ color: 'var(--green)' }} /></span>
          </div>
          <div className="chips" role="group" aria-label="Filtre">
            {FILTERS.filter(([k]) => k !== 'unknown' || counts.unknown > 0 || filter === 'unknown').map(([k, l]) => (
              <button key={k} type="button" aria-pressed={filter === k} className={`chip ${filter === k ? 'on' : ''} ${k === 'unknown' ? 'chip-warn' : ''}`} onClick={() => setFilter(k)}>
                {l} <span className="chip-n">{data ? counts[k] : ''}</span>
              </button>
            ))}
          </div>

          {!data && !error && <Skeleton lines={6} />}
          {data && days.length === 0 && (
            <div className="empty">
              {q ? <>Nimic pentru „{q}”. <button type="button" className="linkbtn" onClick={() => setQ('')}>Șterge căutarea</button></>
                : filter !== 'all' ? <>Nimic la filtrul ăsta. <button type="button" className="linkbtn" onClick={() => setFilter('all')}>Arată toate</button></>
                : 'Nicio tranzacție luna asta. Apasă + jos sau scrie „45 cafea” sus și apare aici.'}
            </div>
          )}
          {days.map(([day, items]) => {
            const net = items.reduce((a, t) => a + (t.type === 'income' ? 1 : -1) * Number(t.amount), 0);
            return (
              <div key={day} className="daygroup">
                <div className="dayhead"><b>{dayLabel(day)}</b><span className="money">{net >= 0 ? '+' : '−'}{lei(Math.abs(net))}</span></div>
                {items.map((t) => {
                  const tc = top(t.category_id);
                  const col = tc ? catColors(tc.name, tc.kind) : { bg: '#FFF4E6', fg: '#8A3B00', ring: '#F08C00' };
                  const isOpen = open === t.id;
                  return (
                    <div key={t.id} className={isOpen ? 'tx-open' : ''}>
                      <div className="txrow" role="button" tabIndex={0} aria-expanded={isOpen} style={{ cursor: 'pointer' }}
                        onClick={() => toggle(t.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(t.id); } }}>
                        <div className="cico" style={{ background: col.bg, color: col.fg }}>{tc ? tc.name[0] : '?'}</div>
                        <div style={{ flex: '1 1 8rem', minWidth: 0 }}>
                          <div className="name"><span className="ellipsis">{t.note || label(t.category_id)}</span></div>
                          <div className="small muted" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.25rem 0.375rem', minWidth: 0 }}>
                            <span className="ellipsis">{label(t.category_id)}</span>
                            {t.source === 'recurring' && <span className="tag"><Icon name="repeat" size="0.8rem" /> recurent</span>}
                            {t.source === 'applepay' && <span className="tag">Apple Pay</span>}
                            {isUnknown(t) && <span className="tag warn"><Icon name="alert" size="0.8rem" /> de verificat</span>}
                            {t.paid_from_goal && <span className="tag"><Icon name="target" size="0.8rem" /> din obiectiv</span>}
                          </div>
                        </div>
                        <div className="amt" style={{ color: t.type === 'income' ? 'var(--green)' : 'var(--ink)' }}>
                          {t.type === 'income' ? '+' : '−'}{lei(t.amount)}
                        </div>
                      </div>
                      {isOpen && (
                        <div className="tx-actions">
                          <button type="button" className="chip" onClick={() => setEditing(t)}><Icon name="edit" size="1rem" /> Modifică</button>
                          <button type="button" className="chip" aria-pressed={fixing?.id === t.id} onClick={() => setFixing(fixing?.id === t.id ? null : t)}>Doar categoria</button>
                          <button type="button" className="chip danger" onClick={() => remove(t)}><Icon name="trash" size="1rem" /> Șterge</button>
                        </div>
                      )}
                      {fixing?.id === t.id && (
                        <div className="tx-actions"><CategoryPicker kind={t.type} onPick={(c) => setCategory(t, c)} /></div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
          {data && rows.length > 0 && <div className="small muted desktop-only">Apasă pe o tranzacție ca s‑o muți la altă categorie sau s‑o ștergi. Tasta N adaugă una nouă.</div>}
        </section>

        <aside className="side stack desktop-only" style={{ gap: 24 }}>
          <section className="hero" style={{ gap: 4, padding: 24 }}>
            <div className="label">Cheltuit în lună</div>
            <Money as="div" size="clamp(1.5rem, 3vw + 0.25rem, 2.25rem)" style={{ fontWeight: 700 }} value={data ? spent : null} sign="−" />
            <div className="label">{num(counts.expense)} cheltuieli · {num(counts.income)} venituri</div>
          </section>
          {unknown.length > 0 && (
            <section className="card stack">
              <h2 className="sec-title" style={{ fontSize: '1rem' }}>De verificat <span className="count warn">{unknown.length}</span> <Info term="verificat" /></h2>
              <div className="muted" style={{ fontSize: '0.875rem' }}>
                <b style={{ color: 'var(--ink)' }}>„{unknown[0].note || unknown[0].raw_text}”</b> ({lei(unknown[0].amount)}) n‑a fost recunoscut. Unde îl pun?
              </div>
              <CategoryPicker kind={unknown[0].type} onPick={(c) => setCategory(unknown[0], c)} />
            </section>
          )}
        </aside>
      </div>
      {editing && <EditTransaction t={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
