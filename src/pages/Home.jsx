import { Link, useOutletContext } from 'react-router-dom';
import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { supabase } from '../supabase.js';
import { TopBar } from '../components/Layout.jsx';
import QuickAdd from '../components/QuickAdd.jsx';
import { CategoryDonut, GoalMini } from '../components/Pieces.jsx';
import { useMonth } from '../lib/useMonth.js';
import { monthStart, MONTHS } from '../lib/dates.js';
import { lei } from '../lib/format.js';
import Money from '../components/Money.jsx';
import Icon from '../components/Icon.jsx';
import Info, { Skeleton } from '../components/Info.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import { spendPerDay, weekSummary, lastWeek } from '../lib/insights.js';
import SavingsDialog, { OpeningDialog } from '../components/SavingsDialog.jsx';
import { BudgetsCard, ChallengeCard, ScoreCard } from '../components/Engage.jsx';
import { startTour } from '../components/Tour.jsx';
import { WeeklyFeedback } from '../components/FeedbackDialog.jsx';
import { useState } from 'react';
import { addMonths } from '../lib/dates.js';
import { dayLabel } from '../lib/dates.js';

const isoDaysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Recurențe care vin în următoarele 3 zile (din luna curentă)
const upcoming = (rules) => {
  const now = new Date();
  const d = now.getDate();
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return (rules || [])
    .filter((r) => r.active)
    .map((r) => ({ r, day: Math.min(r.day_of_month, last) }))
    .filter((x) => x.day > d && x.day - d <= 3)
    .sort((a, b) => a.day - b.day)
    .map((x) => ({ ...x, inDays: x.day - d }));
};

export default function Home({ user }) {
  const month = monthStart();
  const m = useMonth(month);
  const { label, top } = useData();
  const wk = useLoad(() => api.transactionsRange(isoDaysAgo(70), isoDaysAgo(0)), []);
  const { openAdd } = useOutletContext() || {};
  const fb = useFeedback();
  const hh = useLoad(() => api.household(), []);
  const tx = useLoad(() => api.transactions(month), [month]);
  const rec = useLoad(() => api.recurring(), []);
  const name = user.email.split('@')[0].split(/[._-]/)[0];
  const hello = `Salut, ${name.charAt(0).toUpperCase() + name.slice(1)}`;
  const title = `Cum stai în ${MONTHS[new Date().getMonth()]}`;

  const unknown = (tx.data || []).filter((t) => !t.category_id && !t.paid_from_goal);
  const soon = upcoming(rec.data);
  const [bv, setBv] = useState(0);
  const bal = useLoad(() => api.balances(), [bv]);
  const sm = useLoad(() => api.savingsMoves(), [bv]);
  const st = useLoad(() => api.settings(), [bv]);
  const pend = useLoad(() => api.pendingReceipts().catch(() => []), []);
  const pendN = pend.data?.length || 0;
  const [dlg, setDlg] = useState(null); // { kind: 'in'|'out'|'opening', preset?, note? }
  const hasOpening = !!bal.data?.has_opening;
  const sold = bal.data ? (hasOpening ? Number(bal.data.current_balance) : m.cur ? Number(m.cur.balance) : null) : null;
  const savings = bal.data ? Number(bal.data.savings) : null;
  // banii rămași luna trecută: îi muți la economii sau îi lași în sold (o singură dată pe lună)
  const prevM = addMonths(month, -1);
  const leftKey = `mh-leftover-${prevM}`;
  const [leftDone, setLeftDone] = useState(() => { try { return !!localStorage.getItem(leftKey); } catch { return false; } });
  const leftover = m.last ? Math.round(Number(m.last.balance)) : 0; // „balance” scade deja ce ai pus deoparte
  const showLeft = !leftDone && new Date().getDate() <= 10 && leftover >= 20;
  const markLeft = () => { try { localStorage.setItem(leftKey, '1'); } catch { /* nimic */ } setLeftDone(true); };
  const prevName = MONTHS[Number(prevM.slice(5, 7)) - 1];
  const todo = (unknown.length ? 1 : 0) + soon.length + (showLeft ? 1 : 0) + (pendN ? 1 : 0);
  const goals = m.goals || [];
  const pace = sold != null && rec.data ? spendPerDay({ balance: sold, rules: rec.data }) : null;
  const week = wk.data ? weekSummary(wk.data, (id) => top(id)?.name) : null;
  const lw = lastWeek();

  const logout = async () => {
    if (await fb.confirm({ title: 'Ieși din cont?', body: 'Datele rămân salvate. Ca să le vezi din nou, intri cu același email.', confirm: 'Ieși din cont' })) supabase.auth.signOut();
  };

  return (
    <>
      <WeeklyFeedback />
      <TopBar hello={hello} title={title} actions={<span style={{ display: 'flex', gap: 8 }}><button type="button" className="iconbtn help-btn" aria-label="Turul aplicației" onClick={startTour}>?</button><Link to="/setari" className="iconbtn mobile-only" aria-label="Setări"><Icon name="gear" size="1.25rem" /></Link></span>} />
      {m.error && <div className="err" role="alert">{m.error}</div>}

      {/* 1. Starea principală */}
      <div className="row">
        <section className="hero side" aria-labelledby="h-ramas" data-tour="sold">
          <div className="label" id="h-ramas" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{hasOpening || !bal.data ? 'Sold curent' : 'Îți mai rămân luna asta'} <Info term={hasOpening ? 'sold' : 'ramas'} /></div>
          <Money as="div" className="big" size="clamp(1.9rem, 6vw + 0.75rem, 3.25rem)" value={sold} />
          {bal.data && !hasOpening && (
            <button type="button" className="linkrow" style={{ color: '#fff', marginTop: -4 }} onClick={() => setDlg({ kind: 'opening' })}><Icon name="wallet" size="1rem" /> Spune-mi cât ai în cont și țin soldul real</button>
          )}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div className="mini"><div className="label">Încasat luna asta</div><Money as="b" size="clamp(1rem, 3vw + 0.4rem, 1.25rem)" value={m.cur ? m.cur.income : null} /></div>
            <div className="mini"><div className="label">Cheltuit luna asta</div><Money as="b" size="clamp(1rem, 3vw + 0.4rem, 1.25rem)" value={m.cur ? m.cur.expenses : null} /></div>
          </div>
          <div className="pace" aria-live="polite">
            {!pace ? <span className="pace-skel" /> : pace.over
              ? <><Icon name="alert" size="1.1rem" /><span><b>Ai depășit</b> ce ți‑a rămas{pace.reserved > 0 ? `, ținând cont de ${lei(pace.reserved)} recurente care mai vin` : ''}. Încearcă să nu mai cheltui luna asta.</span></>
              : <><Icon name="wallet" size="1.1rem" /><span>Poți cheltui <b className="nowrap">~{lei(pace.perDay)}/zi</b> până pe {new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()}{pace.reserved > 0 ? <> · am lăsat deoparte {lei(pace.reserved)} pentru recurentele care mai vin</> : ''}</span></>}
          </div>
          <button type="button" className="btn hero-add mobile-only" onClick={() => openAdd?.()}><Icon name="plus" size="1.25rem" stroke={2.6} /> Adaugă cheltuială sau venit</button>
        </section>
        <div className="grow desktop-only" data-tour="add"><QuickAdd /></div>
      </div>

      {/* Economii: cât ai pus deoparte */}
      <section className="savings-box" aria-labelledby="h-savbox" data-tour="savbox">
        <Link to="/economii" className="savings-box-main">
          <span className="qi" style={{ background: '#F3F0FF', color: '#5F3DC4' }}><Icon name="wallet" /></span>
          <span style={{ minWidth: 0, flex: '1 1 auto' }} className="fit-box">
            <span id="h-savbox" className="small muted" style={{ display: 'block' }}>Economii</span>
            <Money as="b" size="1.375rem" value={savings} />
          </span>
          <Icon name="next" size="1.125rem" className="chev" />
        </Link>
        <button type="button" className="btn sm" style={{ background: '#7950F2' }} onClick={() => setDlg({ kind: 'in' })}><Icon name="plus" size="1rem" /> Pune deoparte</button>
      </section>

      {/* 2. Ce e de făcut acum */}
      {todo > 0 && (
        <section className="card stack" aria-labelledby="h-todo" style={{ gap: 6 }} data-tour="todo">
          <h2 id="h-todo" className="sec-title">De făcut <span className="count">{todo}</span></h2>
          {showLeft && (
            <div className="todo-row leftover" role="group" aria-label={`Bani rămași din ${prevName}`}>
              <span className="cico" style={{ background: '#F3F0FF', color: '#5F3DC4' }}><Icon name="wallet" size="1.125rem" /></span>
              <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
                <b style={{ display: 'block' }}>Ți-au rămas {lei(leftover)} din {prevName}</b>
                <span className="small muted">Îi muți la economii? Dacă nu, rămân în soldul curent.</span>
              </span>
              <span className="leftover-acts">
                <button type="button" className="btn sm" style={{ background: '#7950F2' }} onClick={() => setDlg({ kind: 'in', preset: leftover, note: `Rămași din ${prevName}`, left: true })}>Toți</button>
                <button type="button" className="btn sm ghost" onClick={() => setDlg({ kind: 'in', note: `Rămași din ${prevName}`, left: true })}>O parte</button>
                <button type="button" className="btn sm ghost" onClick={markLeft}>Las în sold</button>
              </span>
            </div>
          )}
          {pendN > 0 && (
            <Link to="/bon?pending=1" className="todo-row">
              <span className="cico" style={{ background: 'var(--blue-soft)', color: 'var(--blue-ink)' }}><Icon name="receipt" size="1.125rem" /></span>
              <span style={{ flex: '1 1 9rem', minWidth: 0 }}>
                <b style={{ display: 'block' }}>{pendN === 1 ? 'Un bon primit de pe iPhone' : `${pendN} bonuri primite de pe iPhone`}</b>
                <span className="small muted" style={{ display: 'block' }}>Îl citesc și îl împart pe categorii</span>
              </span>
              <span className="todo-end"><Icon name="next" size="1.125rem" className="chev" /></span>
            </Link>
          )}
          {unknown.length > 0 && (
            <Link to="/verifica" className="todo-row">
              <span className="cico" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}><Icon name="alert" size="1.125rem" /></span>
              <span style={{ flex: '1 1 9rem', minWidth: 0 }}>
                <b style={{ display: 'block' }}>{unknown.length === 1 ? '1 tranzacție fără categorie' : `${unknown.length} tranzacții fără categorie`}</b>
                <span className="small muted ellipsis" style={{ display: 'block' }}>„{unknown[0].note || unknown[0].raw_text}” · glisează cartonașele, durează un minut</span>
              </span>
              <span className="todo-end"><span className="badge warn">de verificat</span><Icon name="next" size="1.125rem" className="chev" /></span>
            </Link>
          )}
          {soon.map(({ r, inDays }) => (
            <Link key={r.id} to="/recurente" className="todo-row">
              <span className="cico" style={{ background: 'var(--blue-soft)', color: 'var(--blue-ink)' }}><Icon name="repeat" size="1.125rem" /></span>
              <span style={{ flex: '1 1 9rem', minWidth: 0 }}>
                <b className="ellipsis" style={{ display: 'block' }}>{r.name}</b>
                <span className="small muted ellipsis" style={{ display: 'block' }}>{r.type === 'income' ? '+' : '−'}{lei(r.amount)} · {label(r.category_id)} · se trece singură</span>
              </span>
              <span className="todo-end"><span className="badge">{inDays === 1 ? 'mâine' : `în ${inDays} zile`}</span><Icon name="next" size="1.125rem" className="chev" /></span>
            </Link>
          ))}
        </section>
      )}

      {/* Rezumatul săptămânii trecute */}
      {week && week.count > 0 && (
        <section className="card week" aria-labelledby="h-week">
          <div className="sec-head">
            <h2 id="h-week" className="sec-title">Săptămâna trecută</h2>
            <span className="small muted">{dayLabel(lw.from)} – {dayLabel(lw.to)}</span>
          </div>
          <div className="week-row">
            <Money as="div" className="week-total" size="1.75rem" value={week.total} />
            {week.diffPct != null && (
              <span className={`badge ${week.diffPct > 10 ? 'warn' : 'ok'}`}>
                <Icon name={week.diffPct > 10 ? 'alert' : 'check'} size="0.85rem" /> {Math.abs(week.diffPct)}% {week.diffPct >= 0 ? 'peste' : 'sub'} media ta
              </span>
            )}
          </div>
          <div className="small muted">
            {week.count} {week.count === 1 ? 'cheltuială' : 'cheltuieli'}{week.top ? <> · cel mai mult la <b style={{ color: 'var(--ink)' }}>{week.top.name}</b> ({lei(week.top.total)})</> : ''}{week.avg ? ` · media ta: ${lei(Math.round(week.avg))}/săptămână` : ''}
          </div>
        </section>
      )}

      {/* Bugete, provocarea săptămânii, scorul */}
      <ChallengeCard txs={wk.data} onMove={(amount, note, after) => setDlg({ kind: 'in', preset: amount, note, after })} />
      <BudgetsCard monthTxs={tx.data} version={bv} />
      <ScoreCard txs={wk.data} moves={sm.data} />

      {/* 3. Acțiuni rapide */}
      <nav className="quick" aria-label="Acțiuni rapide">
        <Link to="/bon" className="quick-a"><span className="qi" style={{ background: '#E6FCF5', color: '#087F5B' }}><Icon name="receipt" /></span><span><b>Bon digital</b><span className="small muted">PDF sau poză → pe categorii</span></span></Link>
        <Link to="/recurente" className="quick-a"><span className="qi" style={{ background: 'var(--blue-soft)', color: 'var(--blue-ink)' }}><Icon name="repeat" /></span><span><b>Recurente</b><span className="small muted">{rec.data ? `${rec.data.filter((r) => r.active).length} active · chirie, abonamente` : 'chirie, abonamente, salariu'}</span></span></Link>
        <Link to="/comun" className="quick-a"><span className="qi" style={{ background: '#FFF0F6', color: '#A61E4D' }}><Icon name="users" /></span><span><b>Comun</b><span className="small muted ellipsis" style={{ display: 'block' }}>{hh.data ? `${hh.data.name} · ${hh.data.members.map((x) => x.display_name).join(', ')}` : 'Cheltuieli pe casă, împreună'}</span></span></Link>
      </nav>

      {/* 4. Pe ce s‑au dus banii + sfatul lunii */}
      <div className="row">
        <section className="card grow stack" aria-labelledby="h-cats">
          <div className="sec-head">
            <h2 id="h-cats" className="sec-title">Pe ce ai cheltuit</h2>
            <Link to="/raport" className="see-all">Vezi raportul <Icon name="next" size="1rem" /></Link>
          </div>
          <div className={m.catsNow ? '' : 'reserve-chart'}>
            {m.catsNow ? <CategoryDonut cats={m.catsNow} total={Number(m.cur.expenses)} /> : <Skeleton lines={5} />}
          </div>
        </section>
        <section className="dark side">
          <div className="eyebrow">SFATUL LUNII</div>
          <div className="title">{m.tip?.title || <Skeleton lines={1} />}</div>
          <div className="body">{m.tip?.body}</div>
        </section>
      </div>

      {/* 5. Obiective */}
      <section className="stack" aria-labelledby="h-goals" style={{ gap: 12 }}>
        <div className="sec-head">
          <h2 id="h-goals" className="sec-title">Obiective {goals.length > 0 && <span className="count">{goals.length}</span>}</h2>
          <Link to="/obiective" className="see-all">{goals.length ? 'Vezi toate' : 'Adaugă'} <Icon name="next" size="1rem" /></Link>
        </div>
        {!m.goals && <div className="card"><Skeleton lines={2} /></div>}
        {m.goals && goals.length === 0 && (
          <Link to="/obiective?nou=1" className="card empty-cta">
            <b>Pentru ce strângi bani?</b>
            <span className="small muted">Pune un obiectiv (ex. „Interfață audio, 2.000 lei”) și îți spun cât să pui deoparte pe lună.</span>
            <span className="btn sm blue" style={{ alignSelf: 'flex-start' }}><Icon name="plus" size="1rem" /> Primul obiectiv</span>
          </Link>
        )}
        {goals.length > 0 && (
          <div className="grid3">
            {goals.slice(0, 3).map((g, i) => <GoalMini key={g.id} g={g} i={i} p={m.plan[g.id]} />)}
          </div>
        )}
      </section>

      <div className="mobile-only" style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
        <Link to="/setari" className="linkrow" style={{ color: 'var(--muted)', alignSelf: 'center' }}><Icon name="gear" size="1rem" /> Setări și export</Link>
        <button type="button" className="linkrow" style={{ color: 'var(--muted)', alignSelf: 'center' }} onClick={logout}><Icon name="logout" size="1rem" /> Ieși din cont</button>
      </div>
      {dlg && (dlg.kind === 'opening'
        ? <OpeningDialog current={st.data} onClose={() => setDlg(null)} onDone={() => setBv((x) => x + 1)} />
        : <SavingsDialog mode={dlg.kind} savings={savings || 0} available={bal.data ? Number(bal.data.current_balance) : null} preset={dlg.preset} note={dlg.note} onClose={() => setDlg(null)} onDone={() => { if (dlg.left) markLeft(); dlg.after?.(); setBv((x) => x + 1); }} />)}
    </>
  );
}
