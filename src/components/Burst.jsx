import { useEffect, useState } from 'react';
import { haptic } from './Feedback.jsx';
import { reducedMotion } from './Dialog.jsx';

// Mici momente de bucurie: suma „zboară” în categoria ei, confetti la economii / provocări reușite.
// celebrate({ amount, text, color, confetti })
export function celebrate(detail) { try { window.dispatchEvent(new CustomEvent('mh-burst', { detail })); } catch { /* nimic */ } }

const COLORS = ['#3B5BDB', '#F783AC', '#FFC078', '#37B24D', '#7950F2', '#15AABF'];
let seq = 0;

export default function Bursts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const on = (e) => {
      const d = e.detail || {};
      haptic(d.confetti ? [10, 40, 10] : 12);
      const id = ++seq;
      const bits = d.confetti && !reducedMotion() ? Array.from({ length: 26 }, (_, i) => ({
        x: (Math.random() * 2 - 1) * 46, y: -(30 + Math.random() * 50), r: Math.random() * 540 - 270, c: COLORS[i % COLORS.length], d: Math.random() * 120, s: 6 + Math.random() * 6
      })) : [];
      setItems((xs) => [...xs, { id, ...d, bits }]);
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 1600);
    };
    window.addEventListener('mh-burst', on);
    return () => window.removeEventListener('mh-burst', on);
  }, []);
  if (!items.length) return null;
  return (
    <div className="bursts" aria-hidden="true">
      {items.map((b) => (
        <div key={b.id} className="burst">
          {(b.text || b.amount != null) && (
            <span className="burst-pill" style={{ background: b.color || 'var(--ink)' }}>{b.text || b.amount}</span>
          )}
          {b.bits.map((p, i) => (
            <i key={i} className="confetti" style={{ '--x': `${p.x}vw`, '--y': `${p.y}vh`, '--r': `${p.r}deg`, background: p.c, animationDelay: `${p.d}ms`, width: p.s, height: p.s * 0.45 }} />
          ))}
        </div>
      ))}
    </div>
  );
}
