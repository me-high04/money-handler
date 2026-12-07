import { useRef, useState } from 'react';
import { useLoad } from '../context.jsx';
import { api } from '../lib/api.js';
import { useFeedback } from './Feedback.jsx';
import Icon from './Icon.jsx';
import { Skeleton } from './Info.jsx';

// Lista de cumpărături a casei: o vedeți amândoi; se bifează și singură când încarci bonul
export default function ShoppingList({ household, onChanged }) {
  const fb = useFeedback();
  const [v, setV] = useState(0);
  const list = useLoad(() => api.shopping(), [v]);
  const favs = useLoad(() => api.shoppingFavorites(), [v]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const reload = () => { setV((x) => x + 1); onChanged?.(); };
  const nameOf = (id) => household.members.find((m) => m.user_id === id)?.display_name || '';
  const items = list.data || [];
  const todo = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const inList = new Set(todo.map((i) => i.text.trim().toLowerCase()));
  const quick = (favs.data || []).filter((f) => !inList.has(f.key)).slice(0, 8);
  const addFav = async (f) => { try { await api.addShopping(household.id, f.text); reload(); } catch (e) { fb.err(e); } };

  const add = async (e) => {
    e.preventDefault();
    const parts = text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length || busy) return;
    setBusy(true);
    try { for (const p of parts) await api.addShopping(household.id, p.slice(0, 120)); setText(''); reload(); inputRef.current?.focus(); }
    catch (e2) { fb.err(e2); } finally { setBusy(false); }
  };
  const toggle = async (it) => { try { await api.setShoppingDone(it.id, !it.done); reload(); } catch (e) { fb.err(e); } };
  const remove = async (it) => { try { await api.deleteShopping(it.id); reload(); fb.ok(`„${it.text}” a fost scos din listă.`, { action: { label: 'Anulează', run: async () => { await api.addShopping(household.id, it.text); reload(); } } }); } catch (e) { fb.err(e); } };
  const clearDone = async () => {
    if (!(await fb.confirm({ title: 'Golești lista de cumpărate?', body: `Scot cele ${done.length} produse bifate. Cheltuielile nu se schimbă.`, confirm: 'Golește' }))) return;
    try { await api.clearShoppingDone(); reload(); } catch (e) { fb.err(e); }
  };

  return (
    <section className="card stack" aria-labelledby="h-shop">
      <div className="sec-head">
        <h2 id="h-shop" className="sec-title"><Icon name="cart" /> De cumpărat {list.data && <span className="count">{todo.length}</span>}</h2>
      </div>
      <form className="shop-add" onSubmit={add}>
        <input ref={inputRef} className="input" aria-label="Adaugă în listă" placeholder="ex. lapte, ouă, detergent" enterKeyHint="done" autoCapitalize="sentences" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn sm blue" disabled={busy || !text.trim()} aria-busy={busy}><Icon name="plus" size="1rem" /> Adaugă</button>
      </form>
      {quick.length > 0 && (
        <div className="chips" role="group" aria-label="Cumpărate des: adaugă cu o atingere">
          {quick.map((f) => <button key={f.key} type="button" className="chip" onClick={() => addFav(f)}><Icon name="plus" size="0.9rem" /> {f.text}</button>)}
        </div>
      )}
      {!list.data && !list.error && <Skeleton lines={3} />}
      {list.data && !items.length && <div className="empty">Lista e goală. Scrie ce trebuie luat; mai multe deodată, cu virgulă. Când încarcă cineva bonul, ce s‑a cumpărat se bifează singur.</div>}
      <ul className="shop" aria-label="De cumpărat">
        {todo.map((it) => (
          <li key={it.id}>
            <button type="button" role="checkbox" aria-checked="false" className="shop-check" onClick={() => toggle(it)}><span /></button>
            <span className="shop-t"><span className="ellipsis">{it.text}</span>{nameOf(it.added_by) && <span className="small muted"> · {nameOf(it.added_by)}</span>}</span>
            <button type="button" className="iconbtn shop-x" aria-label={`Scoate ${it.text}`} onClick={() => remove(it)}><Icon name="x" size="1rem" /></button>
          </li>
        ))}
      </ul>
      {done.length > 0 && (
        <details className="fold">
          <summary>Cumpărate · {done.length}</summary>
          <ul className="shop done">
            {done.map((it) => (
              <li key={it.id}>
                <button type="button" role="checkbox" aria-checked="true" className="shop-check on" onClick={() => toggle(it)}><span><Icon name="check" size="0.9rem" stroke={3} /></span></button>
                <span className="shop-t"><span className="ellipsis">{it.text}</span>{nameOf(it.done_by) && <span className="small muted"> · {nameOf(it.done_by)}</span>}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn sm ghost" onClick={clearDone}>Golește cumpăratele</button>
        </details>
      )}
    </section>
  );
}
