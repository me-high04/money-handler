import { Link } from 'react-router-dom';
import { useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { TopBar } from '../components/Layout.jsx';
import QuickAdd from '../components/QuickAdd.jsx';
import { CategoryDonut, GoalMini } from '../components/Pieces.jsx';
import { useMonth } from '../lib/useMonth.js';
import { monthStart, MONTHS } from '../lib/dates.js';
import { leiR } from '../lib/format.js';
import Fit from '../components/Fit.jsx';

export default function Home({ user }) {
  const month = monthStart();
  const m = useMonth(month);
  const hh = useLoad(() => api.household(), []);
  const name = user.email.split('@')[0].split(/[._-]/)[0];
  const hello = `Salut, ${name.charAt(0).toUpperCase() + name.slice(1)}`;
  const title = `Cum stai în ${MONTHS[new Date().getMonth()]}`;

  return (
    <>
      <TopBar hello={hello} title={title} />
      {m.error && <div className="err" role="alert">{m.error}</div>}
      <div className="row">
        <section className="hero side">
          <div className="label">Îți mai rămân</div>
          <Fit as="div" className="big" size="clamp(1.9rem, 6vw + 0.75rem, 3.25rem)" text={m.cur ? leiR(m.cur.balance) : '…'} />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div className="mini"><div className="label">Încasat</div><Fit as="b" size="clamp(1rem, 3vw + 0.4rem, 1.25rem)" text={m.cur ? leiR(m.cur.income) : '…'} /></div>
            <div className="mini"><div className="label">Cheltuit</div><Fit as="b" size="clamp(1rem, 3vw + 0.4rem, 1.25rem)" text={m.cur ? leiR(m.cur.expenses) : '…'} /></div>
          </div>
        </section>
        <div className="grow desktop-only"><QuickAdd /></div>
      </div>

      <div className="row">
        <section className={`card grow ${m.catsNow ? '' : 'reserve-chart'}`}>
          {m.catsNow && <CategoryDonut cats={m.catsNow} total={Number(m.cur.expenses)} />}
        </section>
        <section className="dark side">
          <div className="eyebrow">SFATUL LUNII</div>
          <div className="title">{m.tip?.title || '…'}</div>
          <div className="body">{m.tip?.body}</div>
        </section>
      </div>

      <Link to="/comun" className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ minWidth: 0 }}>
          <b className="ellipsis" style={{ display: 'block' }}>{hh.data ? `Comun · ${hh.data.name}` : 'Stai cu cineva?'}</b>
          <span className="small muted">{hh.data ? `Ce ați cheltuit împreună pe casă · ${hh.data.members.map((x) => x.display_name).join(', ')}` : 'Faceți o casă comună și vedeți împreună cheltuielile de supermarket și casă'}</span>
        </span>
        <b style={{ color: 'var(--blue-ink)', fontSize: '1.25rem' }}>›</b>
      </Link>

      {m.goals && (
        <section className="grid3">
          {m.goals.slice(0, 2).map((g, i) => <GoalMini key={g.id} g={g} i={i} p={m.plan[g.id]} />)}
          <Link to="/obiective" className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 12, fontWeight: 700, color: 'var(--blue-ink)' }}>
            {m.goals.length > 2 ? `Vezi toate cele ${m.goals.length} obiective ›` : '+ Obiectiv nou'}
          </Link>
        </section>
      )}
    </>
  );
}
