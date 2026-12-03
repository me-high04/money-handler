import { useData, useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { subscriptions } from '../lib/insights.js';
import { lei } from '../lib/format.js';
import Money from './Money.jsx';
import Icon from './Icon.jsx';

const isoMonthsAgo = (n) => { const d = new Date(); d.setMonth(d.getMonth() - n, 1); return d.toISOString().slice(0, 10); };

// „Cât te costă pe an” + ce s‑a scumpit, din recurențele active
export default function Subscriptions({ rules }) {
  const { label } = useData();
  const past = useLoad(() => api.transactionsRange(isoMonthsAgo(6), new Date().toISOString().slice(0, 10)), []);
  if (!rules) return null;
  const s = subscriptions(rules, (past.data || []).filter((t) => t.source === 'recurring'));
  if (!s.list.length) return null;
  const rises = s.list.filter((r) => r.rise);
  return (
    <section className="card stack" aria-labelledby="h-subs" style={{ gap: 10 }}>
      <div className="sec-head">
        <h2 id="h-subs" className="sec-title">Cât te costă pe an</h2>
        {rises.length > 0 && <span className="badge warn"><Icon name="alert" size="0.85rem" /> {rises.length === 1 ? '1 s‑a scumpit' : `${rises.length} s‑au scumpit`}</span>}
      </div>
      <div className="fit-box"><Money as="div" size="1.875rem" style={{ fontWeight: 700 }} value={s.yearly} /></div>
      <div className="small muted">{lei(s.monthly)} pe lună în plăți fixe, adică {Math.round(s.monthly / 30)} lei pe zi.</div>
      <div>
        {s.list.slice(0, 8).map((r) => (
          <div key={r.id} className="subrow">
            <span style={{ minWidth: 0, flex: '1 1 9rem' }}>
              <b className="ellipsis" style={{ display: 'block' }}>{r.name}</b>
              <span className="small muted ellipsis" style={{ display: 'block' }}>{label(r.category_id)} · {lei(r.amount)}/lună</span>
            </span>
            {r.rise && <span className="badge warn">+{lei(r.rise.to - r.rise.from)} față de {lei(r.rise.from)}</span>}
            <b className="nowrap" style={{ marginLeft: 'auto' }}>{lei(r.yearly)}/an</b>
          </div>
        ))}
      </div>
      {rises.length > 0 && <div className="tip warn">{rises.map((r) => `„${r.name}” a crescut de la ${lei(r.rise.from)} la ${lei(r.rise.to)}`).join('; ')}. Verifică dacă mai merită sau dacă există un plan mai ieftin.</div>}
    </section>
  );
}
