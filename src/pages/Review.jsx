import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { TopBar } from '../components/Layout.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { useData, useLoad } from '../context.jsx';
import { lei } from '../lib/format.js';
import { dayLabel } from '../lib/dates.js';
import { learnKeyword, parseEntry } from '../lib/parser.js';
import { catColors } from '../lib/colors.js';
import { useFeedback } from '../components/Feedback.jsx';
import { celebrate } from '../components/Burst.jsx';
import CategorySelect from '../components/CategorySelect.jsx';
import { Skeleton } from '../components/Info.jsx';

const isoDaysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// „De verificat” ca teanc de cartonașe: glisezi dreapta = accepți propunerea, stânga = alegi tu.
export default function Review() {
  const fb = useFeedback();
  const { categories, rules, byId, label, top, refresh, reloadRefs } = useData();
  const [v, setV] = useState(0);
  const data = useLoad(() => api.transactionsRange(isoDaysAgo(120), isoDaysAgo(-1)), [v]);
  const [done, setDone] = useState([]);
  const [picking, setPicking] = useState(false);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(null);
  const start = useRef(null);

  const queue = useMemo(() => (data.data || []).filter((t) => !t.category_id && !t.paid_from_goal && t.type === 'expense' && !done.includes(t.id)), [data.data, done]);
  const frequent = useMemo(() => {
    const n = new Map();
    for (const t of data.data || []) if (t.category_id && t.type === 'expense' && !byId.get(t.category_id)?.is_savings) n.set(t.category_id, (n.get(t.category_id) || 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => id).filter((id) => byId.get(id));
  }, [data.data, byId]);
  const t = queue[0];
  const suggest = useMemo(() => {
    if (!t) return null;
    const guess = parseEntry(`1 ${t.note || t.raw_text || ''}`, { categories, rules }).categoryId;
    return guess && byId.get(guess)?.kind === 'expense' ? guess : null;
  }, [t, categories, rules, byId]);

  const choose = async (catId, dir = 'right') => {
    if (!t || !catId) return;
    setLeaving(dir); setPicking(false);
    try {
      await api.updateTransaction(t.id, { category_id: catId });
      const kw = learnKeyword(t.note || t.raw_text || '');
      if (kw) await api.learn(kw, catId);
      setTimeout(() => { setDone((d) => [...d, t.id]); setLeaving(null); setDx(0); }, 220);
      const tc = top(catId);
      celebrate({ text: `→ ${tc?.name || label(catId)}`, color: tc ? catColors(tc.name).ring : undefined });
      if (queue.length === 1) { setTimeout(() => celebrate({ text: 'Totul e la zi ✓', color: '#2B8A3E', confetti: true }), 500); refresh(); reloadRefs(); }
    } catch (e) { setLeaving(null); setDx(0); fb.err(e); }
  };
  const onDown = (e) => { if (picking) return; start.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const onMove = (e) => { if (start.current != null) setDx(e.clientX - start.current); };
  const onUp = () => {
    if (start.current == null) return;
    start.current = null;
    if (dx > 90) { if (suggest) choose(suggest, 'right'); else { setPicking(true); setDx(0); } }
    else if (dx < -90) { setPicking(true); setDx(0); }
    else setDx(0);
  };

  return (
    <>
      <TopBar title="De verificat" back="/" hello="Glisează: dreapta = da, stânga = altă categorie" />
      {!data.data && <div className="card"><Skeleton lines={4} /></div>}
      {data.data && !t && (
        <section className="card stack" style={{ alignItems: 'center', textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <div style={{ fontSize: '3rem' }}>✅</div>
          <b style={{ fontSize: '1.25rem' }}>Totul e la zi</b>
          <div className="small muted">Toate cheltuielile au categorie. Ce alegi aici rămâne învățat pentru data viitoare.</div>
          <Link to="/" className="btn sm blue">Înapoi Acasă</Link>
        </section>
      )}
      {t && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="small muted" style={{ textAlign: 'center' }}>{queue.length === 1 ? 'Ultima!' : `Mai sunt ${queue.length}`}</div>
          <div className="swipe-stack">
            {queue[1] && <div className="swipe-card under" aria-hidden="true" />}
            <div
              className={`swipe-card ${leaving ? `leave-${leaving}` : ''}`}
              style={{ transform: leaving ? undefined : `translateX(${dx}px) rotate(${dx / 18}deg)`, transition: start.current != null ? 'none' : undefined }}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
              role="group" aria-label={`Cheltuială de ${lei(t.amount)}: ${t.note || t.raw_text || 'fără notă'}`}
            >
              <span className="swipe-hint yes" style={{ opacity: Math.max(0, Math.min(1, dx / 90)) }}>DA ✓</span>
              <span className="swipe-hint no" style={{ opacity: Math.max(0, Math.min(1, -dx / 90)) }}>ALTA</span>
              <div className="small muted">{dayLabel(t.occurred_on)}{t.source === 'applepay' ? ' · Apple Pay' : ''}</div>
              <div style={{ fontSize: 'clamp(2rem, 9vw, 2.75rem)', fontWeight: 700, letterSpacing: '-0.02em' }}>−{lei(t.amount)}</div>
              <b style={{ fontSize: '1.25rem', overflowWrap: 'anywhere' }}>{t.note || t.raw_text || 'Fără notă'}</b>
              {suggest ? (
                <div className="small">Propun: <b style={{ color: catColors(top(suggest)?.name || '').fg }}>{label(suggest)}</b></div>
              ) : <div className="small muted">N-am o propunere. Alege tu, o țin minte.</div>}
            </div>
          </div>
          {!picking && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn ghost" style={{ flex: '1 1 8rem' }} onClick={() => setPicking(true)}>← Altă categorie</button>
              {suggest && <button type="button" className="btn blue" style={{ flex: '1 1 8rem' }} onClick={() => choose(suggest, 'right')}>Da, {byId.get(suggest)?.name} →</button>}
            </div>
          )}
          {picking && (
            <section className="card stack fold-in" aria-label="Alege categoria" style={{ gap: 10 }}>
              <b>Unde pun „{t.note || 'asta'}”?</b>
              <div className="chips">
                {frequent.map((id) => <button key={id} type="button" className="chip" onClick={() => choose(id, 'left')}>{label(id)}</button>)}
              </div>
              <CategorySelect kind="expense" value="" onChange={(id) => id && choose(id, 'left')} />
              <button type="button" className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPicking(false)}>Înapoi</button>
            </section>
          )}
          <button type="button" className="btn ghost sm" style={{ alignSelf: 'center' }} onClick={() => { setDone((d) => [...d, t.id]); setPicking(false); }}>Sari peste</button>
        </div>
      )}
    </>
  );
}
