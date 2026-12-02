import { useEffect, useId, useRef } from 'react';
import Fit from './Fit.jsx';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Fereastră: pe telefon apare de jos (bottom sheet), pe ecrane ≥ 768px e centrată.
 * - antet fix cu titlu + X (44px), corp care se derulează, subsol opțional fix
 * - se închide cu X, Esc sau apăsare pe fundal; focusul rămâne în fereastră și revine apoi la butonul care a deschis-o
 * - pagina din spate nu se derulează (inclusiv pe iPhone)
 */
export default function Dialog({ title, onClose, children, footer }) {
  const panel = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement;
    // blochează derularea paginii din spate (pe iOS overflow:hidden nu ajunge → position:fixed + restaurare)
    const y = window.scrollY;
    const b = document.body.style;
    const prev = { position: b.position, top: b.top, left: b.left, right: b.right, width: b.width };
    Object.assign(b, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', width: '100%' });
    document.body.classList.add('dialog-open');

    const t = setTimeout(() => {
      const first = panel.current?.querySelector('[data-autofocus]') || panel.current?.querySelector(FOCUSABLE);
      first?.focus({ preventScroll: true });
    }, 30);

    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const els = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!els.length) return;
      const firstEl = els[0], lastEl = els[els.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener('keydown', onKey, true);

    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey, true);
      Object.assign(b, prev);
      document.body.classList.remove('dialog-open', 'kbd-open');
      window.scrollTo(0, y);
      if (opener && typeof opener.focus === 'function') requestAnimationFrame(() => opener.focus({ preventScroll: true }));
    };
  }, [onClose]);

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={panel}>
        <div className="dialog-head">
          <h2 id={titleId} className="fit-box"><Fit wrap size="min(1.125rem, 7vw)" text={title} /></h2>
          <button type="button" className="iconbtn dialog-x" aria-label="Închide" onClick={onClose}>×</button>
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>
  );
}
