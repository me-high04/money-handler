import { useState } from 'react';
import { useData } from '../context.jsx';
import { catColors } from '../lib/colors.js';

// Alegi întâi categoria, apoi (dacă are) subcategoria.
export default function CategoryPicker({ kind = 'expense', onPick, onSkip }) {
  const { categories } = useData();
  const [parent, setParent] = useState(null);
  const tops = categories.filter((c) => !c.parent_id && c.kind === kind);
  const kids = parent ? categories.filter((c) => c.parent_id === parent.id) : [];

  const chip = (c, onClick, extra) => {
    const col = catColors(parent ? parent.name : c.name, kind);
    return (
      <button key={c.id + (extra || '')} type="button" className="chip" onClick={onClick}
        style={{ background: col.bg, color: col.fg, minHeight: '2.5rem' }}>
        {extra || c.name}
      </button>
    );
  };

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="small muted">{parent ? `${parent.name} ›` : 'Unde o pun?'}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {!parent && tops.map((c) => chip(c, () => {
          const hasKids = categories.some((k) => k.parent_id === c.id);
          hasKids ? setParent(c) : onPick(c);
        }))}
        {parent && (
          <>
            {kids.map((c) => chip(c, () => onPick(c)))}
            {chip(parent, () => onPick(parent), `Doar ${parent.name}`)}
            <button type="button" className="chip" onClick={() => setParent(null)}>‹ Înapoi</button>
          </>
        )}
        {onSkip && !parent && <button type="button" className="chip" onClick={onSkip}>Mai târziu</button>}
      </div>
    </div>
  );
}
