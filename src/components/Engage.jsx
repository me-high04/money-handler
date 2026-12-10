import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useData, useLoad } from '../context.jsx';
import { lei, num } from '../lib/format.js';
import { MONTHS, addMonths, monthStart } from '../lib/dates.js';
import { budgetProgress, challengeOptions, challengeProgress, daysLeftInWeek, weekStart, weeklyScore, scoreWord } from '../lib/engage.js';
import { catColors } from '../lib/colors.js';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';
import { Ring } from './Charts.jsx';
import { humanError, useFeedback } from './Feedback.jsx';
import { toNum } from './SavingsDialog.jsx';
import { celebrate } from './Burst.jsx';

const LEVEL = { ok: 'var(--green)', warn: '#F08C00', over: 'var(--danger)' };

// ---------- BUGETE ----------
export function BudgetsCard({ monthTxs, version }) {
  const { byId } = useData();
  const [v, setV] = useState(0);
  const b = useLoad(() => api.budgets(), [v, version]);
  const [edit, setEdit] = useState(false);
  const month = monthStart();
  const rows = useMemo(() => (b.data && monthTxs ? budgetProgress(b.data, monthTxs, byId, month) : null), [b.data, monthTxs, byId, month]);
  const months = b.data?.[0]?.months ?? 0;
  const autoOn = b.data?.some((x) => x.auto);
  const day = new Date().getDate();
  const dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

  return (
    <section className="card stack" aria-labelledby="h-bud" style={{ gap: 12 }} data-tour="budgets">
      <div className="sec-head">
        <h2 id="h-bud" className="sec-title"><Icon name="target" /> Bugete pe {MONTHS[new Date().getMonth()]}</h2>
        <button type="button" className="see-all" onClick={() => setEdit(true)}>{rows?.length ? 'Modifică' : 'Setează'} <Icon name="next" size="1rem" /></button>
      </div>
      {rows && rows.length === 0 && (
        <button type="button" className="empty-cta card" style={{ textAlign: 'left' }} onClick={() => setEdit(true)}>
          <b>Cât vrei să cheltui pe lună la fiecare categorie?</b>
          <span className="small muted">{months >= 3 ? 'Le calculez singur din media ta.' : `Pune-le tu acum. După 3 luni de folosire le calculez eu automat${months ? ` (mai ai ${3 - months})` : ''}.`}</span>
        </button>
      )}
      {rows?.map((r) => (
        <div key={r.category_id} className="bud">
          <div className="bud-top">
            <span className="legend" style={{ minWidth: 0 }}><span className="dot" style={{ background: catColors(r.name).ring }} /><b className="ellipsis">{r.name}</b>{r.auto && <span className="badge" style={{ fontSize: '0.6875rem' }}>auto</span>}</span>
            <span className="small nowrap"><b style={{ color: r.level === 'ok' ? 'var(--ink)' : LEVEL[r.level] }}>{num(r.spent)}</b> / {num(r.amount)} lei</span>
          </div>
          <div className="bar bud-bar" aria-hidden="true">
            <div style={{ width: `${Math.min(100, r.ratio * 100)}%`, background: LEVEL[r.level] }} />
            <i style={{ left: `${(day / dim) * 100}%` }} title="unde ar trebui să fii azi" />
          </div>
          <div className="small muted">
            {r.level === 'over' ? `Ai depășit cu ${lei(r.spent - r.amount)}.` : r.level === 'warn' ? `Atenție: mai ai ${lei(r.amount - r.spent)} până la final de lună.` : `Mai ai ${lei(r.amount - r.spent)} · ~${lei(Math.max(0, (r.amount - r.spent) / Math.max(1, dim - day + 1)))}/zi`}
          </div>
        </div>
      ))}
      {rows?.length > 0 && <div className="small muted">{autoOn ? 'Bugetele „auto” se recalculează în fiecare lună din media ta pe ultimele 3 luni.' : months >= 3 ? '' : `După 3 luni de folosire le calculez automat.`} Linia subțire arată unde ar trebui să fii azi.</div>}
      {edit && <BudgetsDialog budgets={b.data || []} months={months} onClose={() => setEdit(false)} onDone={() => setV((x) => x + 1)} />}
    </section>
  );
}

function BudgetsDialog({ budgets, months, onClose, onDone }) {
  const fb = useFeedback();
  const { categories } = useData();
  const tops = categories.filter((c) => c.kind === 'expense' && !c.parent_id && !c.is_savings);
  const init = Object.fromEntries(tops.map((c) => { const b = budgets.find((x) => x.category_id === c.id); return [c.id, b ? String(Math.round(Number(b.amount))) : '']; }));
  const [vals, setVals] = useState(init);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const dirty = tops.some((c) => vals[c.id] !== init[c.id]);
  const auto = (id) => budgets.find((x) => x.category_id === id)?.auto;

  const save = async (e, finish) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      for (const c of tops) {
        if (vals[c.id] === init[c.id]) continue;
        const n = vals[c.id].trim() ? toNum(vals[c.id]) : 0;
        if (Number.isNaN(n) || n < 0) { setErr(`Suma de la ${c.name} nu e bună.`); setBusy(false); return; }
        if (n > 0) await api.setBudget(c.id, n, true); else await api.deleteBudget(c.id);
      }
      onDone(); finish(); fb.ok('Bugetele s-au salvat.');
    } catch (e2) { setErr(humanError(e2)); } finally { setBusy(false); }
  };
  const backToAuto = async (id) => { try { await api.deleteBudget(id); onDone(); fb.ok('Revine la calculul automat.'); onClose(); } catch (e) { fb.err(e); } };

  return (
    <Dialog title="Bugete pe lună" onClose={onClose} dirty={dirty}>
      {(close, finish) => (
        <form className="stack" onSubmit={(e) => save(e, finish)} noValidate>
          <div className="small muted">{months >= 3 ? 'Le calculez automat din media ta pe 3 luni. Dacă scrii tu o sumă, o păstrez pe a ta.' : 'Scrie cât vrei să cheltui pe lună. Lasă gol unde nu vrei buget. După 3 luni de folosire le calculez eu automat.'}</div>
          {tops.map((c) => (
            <label key={c.id} className="lbl bud-in">
              <span className="legend"><span className="dot" style={{ background: catColors(c.name).ring }} />{c.name}{auto(c.id) && <span className="badge" style={{ fontSize: '0.6875rem' }}>auto</span>}</span>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input className="input" inputMode="decimal" placeholder="—" value={vals[c.id]} onChange={(e) => setVals({ ...vals, [c.id]: e.target.value })} aria-label={`Buget ${c.name} (lei)`} style={{ maxWidth: '8rem' }} />
                <span className="small muted">lei</span>
                {months >= 3 && budgets.find((x) => x.category_id === c.id && !x.auto) && <button type="button" className="chip" onClick={() => backToAuto(c.id)}>Automat</button>}
              </span>
            </label>
          ))}
          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Se salvează…' : 'Salvează bugetele'}</button>
        </form>
      )}
    </Dialog>
  );
}

// ---------- PROVOCAREA SĂPTĂMÂNII ----------
export function ChallengeCard({ txs, onMove }) {
  const fb = useFeedback();
  const { categories, byId } = useData();
  const week = weekStart();
  const prevWeek = weekStart(new Date(), -1);
  const [v, setV] = useState(0);
  const cur = useLoad(() => Promise.all([api.challenge(week), api.challenge(prevWeek)]), [v]);
  const [pick, setPick] = useState(0);
  const opts = useMemo(() => (txs ? challengeOptions(txs, categories, byId) : []), [txs, categories, byId]);
  const [ch, prev] = cur.data || [];

  // închide provocarea de săptămâna trecută (câștigată / pierdută)
  useEffect(() => {
    if (!prev || prev.status !== 'active' || !txs) return;
    const p = challengeProgress(prev, txs, categories, byId);
    if (p.ended) api.updateChallenge(prev.id, { status: p.won ? 'won' : 'lost' }).then(() => setV((x) => x + 1)).catch(() => {});
  }, [prev, txs, categories, byId]);

  if (!cur.data || !txs) return null;
  const accept = async () => {
    const o = opts[pick % opts.length];
    try { await api.saveChallenge({ week_start: week, category_id: o.category_id, title: o.title, target: o.target, baseline: o.baseline, status: 'active' }); setV((x) => x + 1); celebrate({ text: 'Provocare acceptată 💪', confetti: false }); }
    catch (e) { fb.err(e); }
  };
  const skip = async () => { try { await api.saveChallenge({ week_start: week, category_id: null, title: '—', target: 0, baseline: 0, status: 'skipped' }); setV((x) => x + 1); } catch (e) { fb.err(e); } };

  const prevP = prev && prev.status !== 'skipped' ? challengeProgress(prev, txs, categories, byId) : null;
  const showPrevWin = prevP?.won && !prev.moved && prevP.saved >= 10;

  return (
    <section className="card stack chal" aria-labelledby="h-chal" style={{ gap: 10 }} data-tour="chal">
      <div className="sec-head">
        <h2 id="h-chal" className="sec-title">⚡ Provocarea săptămânii</h2>
        {ch && ch.status === 'active' && <span className="small muted">{daysLeftInWeek() === 0 ? 'ultima zi' : `${daysLeftInWeek()} ${daysLeftInWeek() === 1 ? 'zi' : 'zile'} rămase`}</span>}
      </div>
      {showPrevWin && (
        <div className="tip ok" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span style={{ flex: '1 1 12rem' }}>🏆 Ai reușit „{prev.title}”! Ai cheltuit cu ~{lei(prevP.saved)} mai puțin decât de obicei.</span>
          <button type="button" className="btn sm" onClick={() => onMove?.(prevP.saved, `Provocare: ${prev.title}`, async () => { await api.updateChallenge(prev.id, { moved: true }); setV((x) => x + 1); })}>Mută-i în pușculiță</button>
        </div>
      )}
      {!ch && opts.length > 0 && (() => {
        const o = opts[pick % opts.length];
        return (
          <>
            <b style={{ fontSize: '1.0625rem' }}>{o.title}</b>
            <div className="small muted">{o.category_id ? `De obicei cheltui ~${lei(o.baseline)} pe săptămână aici.${o.target === 0 ? '' : ''} Dacă reușești, muți diferența în pușculiță.` : 'Zile în care nu cheltui nimic. Merge și gătit acasă, și o plimbare în loc de o ieșire.'}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn sm blue" onClick={accept}>Accept</button>
              {opts.length > 1 && <button type="button" className="btn sm ghost" onClick={() => setPick((x) => x + 1)}>Alta</button>}
              <button type="button" className="btn sm ghost" onClick={skip}>Nu săptămâna asta</button>
            </div>
          </>
        );
      })()}
      {ch && ch.status === 'skipped' && <div className="small muted">Fără provocare săptămâna asta. Revine luni.</div>}
      {ch && ch.status !== 'skipped' && (() => {
        const p = challengeProgress(ch, txs, categories, byId);
        const color = p.lost ? 'var(--danger)' : p.kind === 'days' ? 'var(--green)' : p.ratio >= 0.8 ? '#F08C00' : 'var(--green)';
        return (
          <>
            <b style={{ fontSize: '1.0625rem' }}>{ch.title}</b>
            <div className="bar" aria-hidden="true"><div style={{ width: `${Math.min(100, (p.kind === 'days' ? p.ratio : Math.min(1, p.ratio)) * 100)}%`, background: color }} /></div>
            <div className="small" style={{ color: p.lost ? 'var(--danger)' : undefined }}>
              {p.kind === 'days' ? `${p.value} din ${p.target} zile fără cheltuieli${p.value >= p.target ? ' · reușit! 🎉' : ''}`
                : p.lost ? `Ai trecut de limită (${lei(p.value)} din ${lei(p.target)}). Săptămâna viitoare o iei de la capăt.`
                : p.target === 0 ? (p.value === 0 ? 'Până acum: 0 lei. Ține-o tot așa! 💪' : '')
                : `${lei(p.value)} din ${lei(p.target)} · mai ai ${lei(p.target - p.value)}`}
            </div>
          </>
        );
      })()}
    </section>
  );
}

// ---------- SCORUL SĂPTĂMÂNII ----------
export function ScoreCard({ txs, moves }) {
  const { categories, byId } = useData();
  const ws = weekStart(new Date(), -1);
  const ws2 = weekStart(new Date(), -2);
  const chs = useLoad(() => Promise.all([api.challenge(ws), api.challenge(ws2)]), []);
  const bl = useLoad(() => api.budgets(), []);
  const budgets = bl.data;
  const [open, setOpen] = useState(false);
  const res = useMemo(() => {
    if (!txs || !chs.data || !budgets) return null;
    const a = weeklyScore({ txs, moves: moves || [], budgets: budgets || [], challenge: chs.data[0], categories, byId, start: ws });
    const b = weeklyScore({ txs, moves: moves || [], budgets: budgets || [], challenge: chs.data[1], categories, byId, start: ws2 });
    return { a, b };
  }, [txs, moves, budgets, chs.data, categories, byId, ws, ws2]);
  if (!res) return null;
  const { a, b } = res;
  const diff = a.score - b.score;
  const hasData = txs.some((t) => t.occurred_on >= ws2);
  if (!hasData) return null;
  const color = a.score >= 70 ? 'var(--green)' : a.score >= 50 ? '#F08C00' : 'var(--danger)';
  return (
    <section className="card stack" aria-labelledby="h-score" style={{ gap: 10 }} data-tour="score">
      <button type="button" className="score-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Ring value={a.score / 100} color={color} size={64} label={a.score} />
        <span style={{ flex: '1 1 10rem', minWidth: 0, textAlign: 'left' }}>
          <span id="h-score" className="small muted" style={{ display: 'block' }}>Scorul săptămânii trecute</span>
          <b style={{ display: 'block', fontSize: '1.125rem' }}>{scoreWord(a.score)}</b>
          <span className="small" style={{ color: diff > 0 ? 'var(--green)' : diff < 0 ? 'var(--danger)' : 'var(--muted)' }}>{diff === 0 ? 'la fel ca săptămâna dinainte' : `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)} puncte față de săptămâna dinainte`}</span>
        </span>
        <Icon name="next" size="1.125rem" className="chev" style={{ transform: open ? 'rotate(90deg)' : 'none' }} />
      </button>
      {open && (
        <div className="stack fold-in" style={{ gap: 8 }}>
          {a.parts.map((p) => (
            <div key={p.key}>
              <div className="small" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span><b>{p.label}</b> · <span className="muted">{p.hint}</span></span><span className="nowrap">{p.pts}/{p.max}</span></div>
              <div className="bar" style={{ marginTop: 4 }} aria-hidden="true"><div style={{ width: `${(p.pts / p.max) * 100}%`, background: p.pts === p.max ? 'var(--green)' : '#91A7FF' }} /></div>
            </div>
          ))}
        </div>
      )}
      <div className="tip" style={{ background: 'var(--blue-soft)', color: 'var(--blue-ink)' }}>💡 {a.tip}</div>
    </section>
  );
}

export { addMonths };
