import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { reducedMotion } from './Dialog.jsx';

// Glosar: explicații scurte, cu un exemplu, pentru termenii din aplicație
export const GLOSSARY = {
  sold: ['Sold curent', 'Câți bani ai disponibili acum: ce aveai la pornire, plus tot ce ai încasat, minus ce ai cheltuit și ce ai pus la economii. Banii rămași la final de lună rămân aici.', 'Ex.: 2.000 la pornire + 5.000 salariu − 3.200 cheltuieli − 500 economii = 3.300 lei.'],
  economii: ['Economii', 'Bani puși deoparte „doar așa”, fără obiectiv. Nu se numără la cheltuieli: doar ies din soldul curent. Poți scoate oricând.', 'Ex.: pui 500 lei → soldul scade cu 500, economiile cresc cu 500.'],
  ramas: ['Îți mai rămân', 'Cât ai încasat luna asta minus cât ai cheltuit (inclusiv banii puși deoparte).', 'Ex.: ai încasat 5.000, ai cheltuit 3.200 → îți mai rămân 1.800 lei.'],
  recurente: ['Recurente', 'Plăți sau încasări care se repetă în fiecare lună, în aceeași zi. Le treci o dată, apoi apar singure.', 'Ex.: chiria pe 5, Netflix pe 12, salariul pe 1.'],
  liberi: ['Bani liberi pe lună', 'Cât îți rămâne în medie pe lună, din ultimele 3 luni încheiate: venituri minus cheltuieli (fără banii puși deoparte). E o estimare.', 'Ex.: 1.500, 1.100 și 1.300 lei rămași → 1.300 lei liberi pe lună.'],
  deoparte: ['Pus deoparte', 'Banii mutați la economii sau la obiective în luna asta. Nu sunt cheltuieli, dar nu mai sunt disponibili în soldul curent.', 'Ex.: pui 300 lei pentru „Vacanță” → soldul scade cu 300, cheltuielile rămân la fel.'],
  comun: ['Comun', 'Un ecran pe care îl vedeți amândoi: doar cheltuielile de Supermarket și Casă & curățenie ale fiecăruia, adunate. Restul rămâne personal.', 'Ex.: tu 600 lei la Lidl, el 400 lei la Mega → 1.000 lei împreună pe casă.'],
  sgr: ['Garanție SGR', 'Cei 0,50 lei plătiți în plus pe fiecare sticlă sau doză. Îi primești înapoi când returnezi ambalajul.', 'Ex.: 4 doze de suc → 2 lei garanție.'],
  verificat: ['De verificat', 'Tranzacții pentru care n‑am știut categoria. Alege-o o dată și o țin minte data viitoare.', 'Ex.: „12 lavazza” → alegi Cafea → de acum „lavazza” merge singur la Cafea.']
};

export default function Info({ term, label }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef(null);
  const [t, body, ex] = GLOSSARY[term] || [label || term, '', ''];
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);
  return (
    <span className="info" ref={box}>
      <button type="button" className="info-btn" aria-label={`Ce înseamnă „${t}”?`} aria-expanded={open} aria-controls={id}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}>
        <Icon name="info" size="1.05em" />
      </button>
      {open && (
        <span id={id} role="note" className="info-pop">
          <b>{t}</b> {body} <span className="muted">{ex}</span>
        </span>
      )}
    </span>
  );
}

// Schelet de încărcare: apare doar dacă încărcarea durează peste ~180 ms (CSS), deci fără clipire
export function Skeleton({ lines = 3, height }) {
  return (
    <div className="skel" aria-hidden="true" style={height ? { minHeight: height } : undefined}>
      {Array.from({ length: lines }, (_, i) => <span key={i} className="skel-line" style={{ width: `${[92, 70, 84, 56, 76][i % 5]}%` }} />)}
    </div>
  );
}

// Numerele importante „curg” de la valoarea veche la cea nouă
export function useCountUp(value, ms = 600) {
  const [v, setV] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (value == null || Number.isNaN(Number(value))) { setV(value); return undefined; }
    const a = Number(from.current ?? 0), b = Number(value);
    from.current = b;
    if (a === b || reducedMotion() || typeof requestAnimationFrame === 'undefined') { setV(b); return undefined; }
    let raf; const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      setV(a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return v;
}
