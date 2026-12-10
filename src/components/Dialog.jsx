import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Fit from './Fit.jsx';
import Icon from './Icon.jsx';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Fereastră: pe telefon apare de jos (bottom sheet), pe ecrane ≥ 768px e centrată.
 * - antet fix cu titlu + X (44px), corp care se derulează, subsol opțional fix
 * - se închide cu X, Esc sau apăsare pe fundal; iese animat, apoi focusul revine la butonul care a deschis-o
 * - dirty: dacă există modificări nesalvate, întâi întreabă (în fereastră, nu cu confirm() nativ)
 * - pagina din spate nu se derulează (inclusiv pe iPhone)
 */
export default function Dialog({ title, onClose, children, footer, dirty = false, role = 'dialog', size }) {
  const panel = useRef(null);
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  const [asking, setAsking] = useState(false);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const finish = useCallback(() => {
    setClosing(true);
    setTimeout(() => closeRef.current(), reducedMotion() ? 0 : 160);
  }, []);
  const requestClose = useCallback(() => {
    if (dirtyRef.current) { setAsking(true); return; }
    finish();
  }, [finish]);

  useEffect(() => {
    const opener = document.activeElement;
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
      if (e.key === 'Escape') { e.stopPropagation(); requestClose(); return; }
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
      document.body.classList.remove('kbd-open');
      if (!document.querySelector('.dialog-backdrop')) document.body.classList.remove('dialog-open');
      Object.assign(b, prev);
      window.scrollTo(0, y);
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) requestAnimationFrame(() => opener.focus({ preventScroll: true }));
    };
  }, [requestClose]);

  // când apare întrebarea „renunți?”, focusul merge pe butonul sigur
  const keepRef = useRef(null);
  useEffect(() => { if (asking) keepRef.current?.focus(); }, [asking]);

  // direct în <body>: altfel o secțiune animată (transform) de pe pagină devine „ecranul” ferestrei și X-ul iese din vedere
  return createPortal(
    <div className={`dialog-backdrop ${closing ? 'closing' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
      <div className={`dialog ${size === 'sm' ? 'dialog-sm' : ''}`} role={role} aria-modal="true" aria-labelledby={titleId} ref={panel}>
        <div className="dialog-head">
          <h2 id={titleId} className="fit-box"><Fit wrap size="min(1.125rem, 7vw)" text={title} /></h2>
          <button type="button" className="iconbtn dialog-x" aria-label="Închide" onClick={requestClose}><Icon name="x" size="1.25rem" /></button>
        </div>
        {asking && (
          <div className="dialog-ask" role="alert">
            <b>Ai modificări nesalvate.</b> Dacă închizi acum, se pierd.
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <button type="button" ref={keepRef} className="btn sm blue" onClick={() => setAsking(false)}>Continuă editarea</button>
              <button type="button" className="btn sm danger-ghost" onClick={finish}>Renunță la ele</button>
            </div>
          </div>
        )}
        <div className="dialog-body">{typeof children === 'function' ? children(requestClose, finish) : children}</div>
        {footer && <div className="dialog-foot">{typeof footer === 'function' ? footer(requestClose, finish) : footer}</div>}
      </div>
    </div>,
    document.body
  );
}
