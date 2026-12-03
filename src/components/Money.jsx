import { useCountUp } from './Info.jsx';

const nf0 = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (v, exact) => {
  const r = Math.round(Number(v || 0) * 100) / 100;
  return exact && !Number.isInteger(r) ? nf2.format(r) : nf0.format(Math.round(r));
};

/**
 * Sumă afișată ca număr mare + „lei” mai mic și estompat.
 * - se micșorează ca să încapă în cutia ei (ca <Fit>, cutia părinte trebuie să fie container: .fit-box/.hero/.stat/.dark)
 * - animate: numărul „curge” de la valoarea veche la cea nouă
 */
export default function Money({ value, as: Tag = 'span', size, sign = '', exact = false, animate = true, className = '', style, ...rest }) {
  const shown = useCountUp(value == null ? null : Number(value));
  if (value == null) return <Tag className={`fit ${className}`} style={{ '--len': 3, '--fs': size, ...style }} {...rest}>…</Tag>;
  const final = `${sign}${fmt(value, exact)}`;
  const text = `${sign}${fmt(animate ? shown : value, exact)}`;
  const moving = animate && Math.round(Number(shown) * 100) !== Math.round(Number(value) * 100);
  return (
    <Tag className={`fit money-fit ${className}`} style={{ '--len': final.length + 2.2, '--fs': size, ...style }} {...rest}>
      {/* lățimea e rezervată de valoarea finală (cu „0”, cea mai lată cifră în DM Sans), ca numărul care „curge” să nu miște nimic în jur */}
      <span className="cu"><span className="cu-final" aria-hidden="true">{moving ? final.replace(/\d/g, '0') : final}</span><span className="tnum">{text}</span></span><span className="unit"> lei</span>
    </Tag>
  );
}
