import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Donut, Ring } from './Charts.jsx';
import { catColors } from '../lib/colors.js';
import { num, lei, pct } from '../lib/format.js';

export function CategoryDonut({ cats, total, size = 210, compact = false }) {
  const parts = cats.map((c) => ({ key: c.category, value: c.total, color: catColors(c.category).ring }));
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: compact ? 14 : 32 }}>
      <Donut parts={parts} size={size}>
        <div className="small muted">cheltuit</div>
        <div style={{ fontSize: compact ? 20 : 28, fontWeight: 700 }}>{num(total)}</div>
        <div className="small muted">lei</div>
      </Donut>
      <div style={{ flex: '1 1 220px', minWidth: 0, display: 'grid', gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 10rem), 1fr))', gap: compact ? 7 : 12 }}>
        {cats.length === 0 && <div className="muted small">Încă nimic luna asta.</div>}
        {cats.map((c) => {
          const col = catColors(c.category);
          return compact ? (
            <div key={c.category} className="legend" style={{ fontSize: '0.8125rem' }}>
              <span className="dot" style={{ background: col.ring }} />
              <span className="ellipsis" style={{ flex: '1 1 auto' }}>{c.category}</span><b className="nowrap">{num(c.total)}</b>
            </div>
          ) : (
            <div key={c.category} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="cico" style={{ background: col.bg, color: col.fg, borderBottom: `3px solid ${col.ring}` }}>{c.category[0]}</div>
              <div style={{ minWidth: 0 }}>
                <div className="small muted ellipsis">{c.category}</div>
                <div className="money" style={{ fontSize: '1rem', fontWeight: 700 }}>{num(c.total)} <span className="small muted nowrap" style={{ fontWeight: 500 }}>{pct(c.total, total)}%</span></div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const RING_COLORS = ['#3B5BDB', '#E64980', '#F08C00', '#7950F2', '#37B24D', '#15AABF'];
export const goalColor = (i) => RING_COLORS[i % RING_COLORS.length];

export function goalTipText(g, p) {
  if (!p) return '';
  if (p.status === 'atins') return 'Ai strâns tot. Când îl cumperi, apasă „Am cumpărat”.';
  if (p.status === 'fara_bani') return 'Nu mai rămân bani liberi pentru el luna asta.';
  if (p.status === 'nu_incape') return `Nu încape până la termen. Realist: ${p.realistic}.`;
  if (p.needed) return `Pune ${lei(p.needed)}/lună și ajungi la termen.`;
  return p.realistic ? `Cu ${lei(p.allocated)}/lună îl ai în ${p.realistic}.` : '';
}

export function GoalMini({ g, i, p }) {
  const v = Number(g.saved) / Number(g.target_amount);
  return (
    <Link to="/obiective" className="card card-link" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
      <Ring value={v} color={goalColor(i)} />
      <div style={{ minWidth: 0, flex: '1 1 8rem' }}>
        <div className="ellipsis" style={{ fontSize: '1rem', fontWeight: 700 }}>{g.name}</div>
        <div className="small muted">{num(g.saved)} din {lei(g.target_amount)}</div>
        <div className="small" style={{ fontWeight: 700, color: p?.status === 'nu_incape' ? 'var(--warn-ink)' : 'var(--blue-ink)', marginTop: 4 }}>
          {p?.status === 'nu_incape' ? <span className="badge warn">Realist: {p.realistic}</span> : p?.needed ? `${num(p.needed)} lei/lună` : p?.status === 'atins' ? <span className="badge ok">Strâns!</span> : ''}
        </div>
      </div>
      <Icon name="next" size="1.125rem" className="chev" />
    </Link>
  );
}
