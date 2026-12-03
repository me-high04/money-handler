import { useCallback, useEffect, useRef, useState } from 'react';
import { tipOfDay } from '../lib/tips.js';

const SHOW_MS = 3000;          // cât stă pe ecran
const IDLE_MS = 3 * 60 * 1000; // după cât timp de inactivitate apare din nou

// Ecranul de deschidere: pușculița cu monede pe albastrul aplicației + sfatul zilei.
// Apare la fiecare deschidere de la zero și când revii după minim 3 minute de inactivitate.
// Se poate sări cu o atingere, Enter, Esc sau butonul „Sari peste”.
export default function Splash({ name }) {
  const disabled = import.meta.env.VITE_MOCK === '1' && !/[?&]splash=1/.test(window.location.search);
  const [open, setOpen] = useState(!disabled);
  const [leaving, setLeaving] = useState(false);
  const [run, setRun] = useState(0);
  const lastActive = useRef(Date.now());
  const timer = useRef(null);
  const skipRef = useRef(null);
  const tip = tipOfDay();

  const close = useCallback(() => {
    clearTimeout(timer.current);
    setLeaving(true);
    setTimeout(() => { setOpen(false); setLeaving(false); lastActive.current = Date.now(); }, 220);
  }, []);
  const show = useCallback(() => { setRun((r) => r + 1); setLeaving(false); setOpen(true); }, []);

  // închide singur după 3 secunde
  useEffect(() => {
    if (!open) return undefined;
    timer.current = setTimeout(close, SHOW_MS);
    const onKey = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); close(); } };
    window.addEventListener('keydown', onKey, true);
    return () => { clearTimeout(timer.current); window.removeEventListener('keydown', onKey, true); };
  }, [open, run, close]);

  // inactivitate: la revenire după ≥ 3 minute (aplicația în fundal sau neatinsă), apare din nou
  useEffect(() => {
    if (disabled) return undefined;
    const idleFor = () => Date.now() - lastActive.current;
    const onActivity = () => {
      if (!open && idleFor() >= IDLE_MS) show();
      lastActive.current = Date.now();
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') onActivity();
      else lastActive.current = Date.now();
    };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, onActivity, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', onVis);
    return () => { evs.forEach((e) => window.removeEventListener(e, onActivity, { capture: true })); document.removeEventListener('visibilitychange', onVis); };
  }, [open, show, disabled]);

  useEffect(() => { if (open) skipRef.current?.focus({ preventScroll: true }); }, [open, run]);

  if (!open) return null;
  return (
    <div className={`splash ${leaving ? 'out' : ''}`} key={run} role="dialog" aria-modal="true" aria-labelledby="splash-t" onClick={close}>
      <button ref={skipRef} type="button" className="splash-skip" onClick={(e) => { e.stopPropagation(); close(); }}>Sari peste</button>
      <svg className="splash-art" viewBox="0 0 260 250" aria-hidden="true">
        {[0.1, 0.55, 1, 1.45].map((d) => (
          <g key={d} className="sp-coin" style={{ animationDelay: `${d}s` }}>
            <circle cx="128" cy="62" r="16" fill="#FFC078" stroke="#E8590C" strokeWidth="4" />
            <rect x="125" y="54" width="6" height="16" rx="3" fill="#E8590C" />
          </g>
        ))}
        <g className="sp-pig" style={{ animationDelay: '.5s' }}>
          <ellipse cx="130" cy="160" rx="92" ry="66" fill="#F783AC" />
          <path d="M78 112 L92 78 L112 104 Z" fill="#E64980" />
          <rect x="208" y="140" width="34" height="38" rx="16" fill="#E64980" />
          <circle cx="219" cy="159" r="4" fill="#A61E4D" />
          <circle cx="231" cy="159" r="4" fill="#A61E4D" />
          <circle cx="180" cy="136" r="7" fill="#1C2140" />
          <circle cx="196" cy="160" r="9" fill="#FCC2D7" opacity=".8" />
          <rect x="106" y="98" width="46" height="9" rx="4.5" fill="#A61E4D" />
          <rect x="72" y="208" width="24" height="30" rx="10" fill="#E64980" />
          <rect x="162" y="208" width="24" height="30" rx="10" fill="#E64980" />
          <path d="M38 150 q-18 -6 -14 -22" fill="none" stroke="#E64980" strokeWidth="7" strokeLinecap="round" />
        </g>
      </svg>
      <div className="splash-pill">+ un pas mai aproape de obiectiv</div>
      <div className="splash-name">
        <div id="splash-t" className="splash-title">Money Handler</div>
        <div className="splash-sub">{name ? `Bun venit înapoi, ${name}` : 'Banii tăi, la vedere'}</div>
      </div>
      <div className="splash-tip" aria-live="polite">
        <div className="splash-eyebrow">SFATUL ZILEI · {tip.tag}</div>
        <div className="splash-tip-t">{tip.title}</div>
        <div className="splash-tip-b">{tip.body}</div>
      </div>
      <div className="splash-foot">
        <div className="splash-bar"><span /></div>
        <div className="splash-hint">Atinge oriunde ca să intri</div>
      </div>
    </div>
  );
}
