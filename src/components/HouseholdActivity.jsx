import { lei } from '../lib/format.js';
import { personColor } from '../lib/household.js';
import Icon from './Icon.jsx';

const ago = (iso) => {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'acum';
  if (s < 3600) return `acum ${Math.round(s / 60)} min`;
  if (s < 86400) return `acum ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'ieri' : `acum ${d} zile`;
};

// Ce s-a întâmplat în casă: cheltuieli comune adăugate, produse puse în listă sau cumpărate
export default function HouseholdActivity({ household: h, tx = [], shopping = [], meId, label }) {
  const nameOf = (id) => (id === meId ? 'Tu' : h.members.find((m) => m.user_id === id)?.display_name || 'Cineva');
  const ev = [
    ...tx.filter((t) => t.created_at).map((t) => ({ at: t.created_at, who: t.user_id, icon: 'receipt', text: <>a adăugat <b>{t.note || label(t.category_id)}</b> · {lei(t.amount)}</> })),
    ...shopping.map((i) => ({ at: i.created_at, who: i.added_by, icon: 'cart', text: <>a pus în listă <b>{i.text}</b></> })),
    ...shopping.filter((i) => i.done && i.done_at).map((i) => ({ at: i.done_at, who: i.done_by, icon: 'check', text: <>a cumpărat <b>{i.text}</b></> }))
  ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 8);
  if (!ev.length) return null;
  return (
    <section className="card stack" aria-labelledby="h-act" style={{ gap: 4 }}>
      <h2 id="h-act" className="sec-title">Ce s-a întâmplat în casă</h2>
      {ev.map((e, i) => (
        <div key={i} className="act-row">
          <span className="act-dot" style={{ background: personColor(h, e.who) }}><Icon name={e.icon} size="0.95rem" /></span>
          <span style={{ flex: '1 1 10rem', minWidth: 0 }}><b>{nameOf(e.who)}</b> <span className="act-t">{e.text}</span></span>
          <span className="small muted nowrap">{ago(e.at)}</span>
        </div>
      ))}
    </section>
  );
}
