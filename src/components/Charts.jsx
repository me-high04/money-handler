// Grafic rotund + inel de progres, SVG simplu.
export function Donut({ parts, size = 210, children, label = 'Cheltuieli pe categorii' }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const C = 2 * Math.PI * 60;
  let off = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: '0 0 auto' }}>
      <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label={label}>
        <g transform="rotate(-90 80 80)" fill="none" strokeWidth="22">
          {total === 0 && <circle cx="80" cy="80" r="60" style={{ stroke: 'var(--line)' }} />}
          {parts.map((p) => {
            const len = (p.value / total) * C;
            const el = (
              <circle key={p.key} cx="80" cy="80" r="60" stroke={p.color}
                strokeDasharray={`${Math.max(len - 2, 0)} ${C}`} strokeDashoffset={-off} />
            );
            off += len;
            return el;
          })}
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </div>
    </div>
  );
}

export function Ring({ value, color = '#3B5BDB', size = 72, label }) {
  const C = 2 * Math.PI * 28;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: '0 0 auto' }}>
      <svg width={size} height={size} viewBox="0 0 72 72" aria-hidden="true">
        <circle cx="36" cy="36" r="28" fill="none" style={{ stroke: 'var(--line)' }} strokeWidth="8" />
        <circle cx="36" cy="36" r="28" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${v * C} ${C}`} transform="rotate(-90 36 36)" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size > 60 ? 15 : 12, fontWeight: 700 }}>
        {label ?? `${Math.round(v * 100)}%`}
      </div>
    </div>
  );
}

export function CatIcon({ name, colors, size = 40 }) {
  return (
    <div className="cico" style={{ width: size, height: size, background: colors.bg, color: colors.fg, borderBottom: `3px solid ${colors.ring}` }}>
      {(name || '?').charAt(0).toUpperCase()}
    </div>
  );
}
