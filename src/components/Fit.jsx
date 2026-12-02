// Text care se micșorează singur ca să încapă în cutia lui (vezi .fit în styles.css).
// wrap: poate trece pe 2 rânduri între cuvinte; atunci contează doar cel mai lung cuvânt.
export default function Fit({ as: Tag = 'span', text, size, wrap = false, className = '', style, ...rest }) {
  const s = String(text);
  const len = wrap ? Math.max(...s.split(/\s+/).map((w) => w.length), 1) : s.length;
  return <Tag className={`fit ${wrap ? 'fit-wrap' : ''} ${className}`} style={{ '--len': len, '--fs': size, ...style }} {...rest}>{s}</Tag>;
}
