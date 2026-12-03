import { useData } from '../context.jsx';

// Listă de categorii cu subcategorii grupate (optgroup)
export default function CategorySelect({ kind, value, onChange, id }) {
  const { categories } = useData();
  const tops = categories.filter((c) => !c.parent_id && c.kind === kind);
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Alege categoria…</option>
      {tops.map((t) => {
        const kids = categories.filter((c) => c.parent_id === t.id);
        return kids.length ? (
          <optgroup key={t.id} label={t.name}>
            <option value={t.id}>{t.name} (general)</option>
            {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </optgroup>
        ) : <option key={t.id} value={t.id}>{t.name}</option>;
      })}
    </select>
  );
}

