import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { celebrate } from './Burst.jsx';
import { reducedMotion } from './Dialog.jsx';

// Turul aplicației: un reflector care merge pe rând prin fiecare parte, cu o bulă care explică ce e și unde găsești.
// Pornește singur o dată (prima deschidere), apoi din Setări → „Arată-mi aplicația” sau „?” pe Acasă.
export const startTour = () => { try { window.dispatchEvent(new Event('mh-tour')); } catch { /* nimic */ } };
const DONE = 'mh-tour-done';

const STEPS = [
  { path: '/', emoji: '👋', title: 'Bun venit în Money Handler', body: 'Îți arăt în un minut unde e totul. Poți sări oricând, iar turul îl găsești din nou în Setări.' },
  { path: '/', sel: '[data-tour="sold"]', emoji: '💰', title: 'Sold curent', body: 'Cât ai acum în cont. Se actualizează singur din ce încasezi, cheltui și pui deoparte. Apasă pe (i) când un cuvânt nu e clar.' },
  { path: '/', sel: '[data-tour="add"]', emoji: '➕', title: 'Adaugi orice în 2 secunde', body: 'Scrii simplu „45 cafea” sau „+3000 salariu”. Eu pun suma și categoria. Cu „ieri” în text, o trec pe ziua de ieri.' },
  { path: '/', sel: '[data-tour="savbox"]', emoji: '🐷', title: 'Pușculița', body: 'Banii puși deoparte nu sunt cheltuieli, dar nici nu mai sunt disponibili. Nu poți pune mai mult decât ai în sold.' },
  { path: '/', sel: '[data-tour="todo"]', emoji: '✅', title: 'De făcut', body: 'Ce are nevoie de tine: plăți fără categorie (le sortezi glisând), bonuri primite, recurente care vin.' },
  { path: '/', sel: '[data-tour="chal"]', emoji: '⚡', title: 'Provocarea săptămânii', body: 'O provocare mică, făcută după cheltuielile tale. Dacă reușești, muți banii economisiți în pușculiță.' },
  { path: '/', sel: '[data-tour="budgets"]', emoji: '🎯', title: 'Bugete', body: 'Cât vrei să cheltui pe lună la fiecare categorie. Verde e bine, galben e 80%, roșu e peste. După 3 luni le calculez singur.' },
  { path: '/', sel: '[data-tour="score"]', emoji: '🏅', title: 'Scorul săptămânii', body: 'Un scor de la 0 la 100: bugete, economii, totul pe categorii și provocarea. Apasă pe el ca să vezi de unde vin punctele.' },
  { path: '/tranzactii', sel: '.search', emoji: '📋', title: 'Istoric', body: 'Toate tranzacțiile, lună cu lună. Cauți după notă, categorie sau sumă. Apeși pe una ca s-o modifici sau s-o ștergi. Sus ai și Recurente (chirie, abonamente, salariu).' },
  { path: '/economii', sel: '.savings-hero', emoji: '🏦', title: 'Economii și obiective', body: 'Aici pui sau scoți bani din pușculiță. În tab-ul Obiective strângi pentru ceva anume, cu termen.' },
  { path: '/raport', sel: '#r-sumar', emoji: '📊', title: 'Raportul lunii', body: 'Cât ți-a rămas după economii, de unde ai încasat, pe ce ai cheltuit și calendarul zilelor scumpe.' },
  { path: '/comun', sel: '.page .card, .page section', emoji: '🏠', title: 'Comun', body: 'Cheltuielile pe casă cu cine stai, lista de cumpărături, obiective și provocări împreună. Pe telefon îl găsești pe Acasă, la „Comun”.' },
  { path: '/setari', sel: 'section:has(#h-ing)', emoji: '📲', title: 'Automat de pe iPhone', body: 'Plățile cu Apple Pay intră singure în aplicație. Bonurile din Lidl Plus le trimiți cu Distribuie.' },
  { path: '/setari', sel: 'section:has(#h-not)', emoji: '🔔', title: 'Notificări', body: 'Recapitularea de seară și alertele de buget. Le pornești de aici, pe telefonul tău.' },
  { path: '/', emoji: '🎉', title: 'Gata, știi tot!', body: 'Turul îl găsești oricând în Setări → „Arată-mi aplicația” sau la „?” pe Acasă. Spor la economisit!' }
];

const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
const findEl = (sel) => [...document.querySelectorAll(sel)].find(visible) || null;

export default function Tour() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [i, setI] = useState(-1);
  const [rect, setRect] = useState(null);
  const [dir, setDir] = useState(1);
  const elRef = useRef(null);
  const bubble = useRef(null);
  const [bh, setBh] = useState(220);
  const step = i >= 0 ? STEPS[i] : null;

  const stop = useCallback((finished) => {
    try { localStorage.setItem(DONE, '1'); } catch { /* nimic */ }
    setI(-1); setRect(null); document.body.classList.remove('touring');
    if (finished) celebrate({ text: 'Bravo! Acum știi aplicația 🎉', color: '#3B5BDB', confetti: true });
  }, []);

  // pornire: din Setări / „?” și singur la prima deschidere
  useEffect(() => {
    const go = () => { setDir(1); setI(0); };
    window.addEventListener('mh-tour', go);
    let t;
    const mock = import.meta.env.VITE_MOCK === '1';
    const want = mock ? /[?&]tour=1/.test(window.location.search) : !localStorage.getItem(DONE);
    if (want) {
      let tries = 0;
      const wait = () => { tries++; if (!document.querySelector('.splash, .dialog-backdrop')) { if (window.location.pathname === '/') go(); } else if (tries < 240) t = setTimeout(wait, 500); };
      t = setTimeout(wait, 1200);
    }
    return () => { window.removeEventListener('mh-tour', go); clearTimeout(t); };
  }, []);

  // la fiecare pas: du-te pe pagina potrivită, găsește elementul, adu-l în ecran
  useEffect(() => {
    if (!step) return undefined;
    document.body.classList.add('touring');
    if (pathname !== step.path) { navigate(step.path); return undefined; }
    if (!step.sel) { elRef.current = null; setRect(null); return undefined; }
    let n = 0; let t;
    const look = () => {
      const el = findEl(step.sel);
      if (el) {
        elRef.current = el;
        el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
        t = setTimeout(() => setRect(el.getBoundingClientRect()), reducedMotion() ? 30 : 380);
      } else if (++n < 12) t = setTimeout(look, 200);
      else setI((x) => Math.min(STEPS.length - 1, Math.max(0, x + dir))); // lipsește (ex. nu ai nimic de făcut) → pasul următor
    };
    setRect(null);
    t = setTimeout(look, 120);
    return () => clearTimeout(t);
  }, [i, pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // urmărește elementul la scroll / rotire
  useEffect(() => {
    if (!step) return undefined;
    const upd = () => { if (elRef.current && step.sel) setRect(elRef.current.getBoundingClientRect()); };
    window.addEventListener('resize', upd); window.addEventListener('scroll', upd, true);
    return () => { window.removeEventListener('resize', upd); window.removeEventListener('scroll', upd, true); };
  }, [step]);
  useLayoutEffect(() => { if (bubble.current) setBh(bubble.current.offsetHeight); }, [i, rect]);

  // taste
  useEffect(() => {
    if (!step) return undefined;
    const k = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); stop(false); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  if (!step) return null;
  const last = i === STEPS.length - 1;
  const next = () => { if (last) stop(true); else { setDir(1); setI(i + 1); } };
  const back = () => { if (i > 0) { setDir(-1); setI(i - 1); } };

  const vw = window.innerWidth, vh = window.innerHeight, pad = 8;
  const hole = rect && { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  const bw = Math.min(352, vw - 24);
  let bTop, bLeft;
  if (!hole) { bTop = Math.max(16, (vh - bh) / 2); bLeft = (vw - bw) / 2; }
  else {
    const below = hole.top + hole.height + 14, above = hole.top - 14 - bh;
    bTop = below + bh < vh - 12 ? below : above > 12 ? above : Math.max(12, vh - bh - 12);
    bLeft = Math.min(vw - bw - 12, Math.max(12, hole.left + hole.width / 2 - bw / 2));
  }

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-t" aria-describedby="tour-b">
      <div className="tour-block" onClick={(e) => e.stopPropagation()} />
      {(() => {
        const h = hole || { top: vh / 2, left: vw / 2, width: 0, height: 0 };
        const t = Math.max(0, h.top), l = Math.max(0, h.left), r = Math.min(vw, h.left + h.width), btm = Math.min(vh, h.top + h.height);
        return (
          <>
            <div className="tour-shade" style={{ top: 0, left: 0, width: vw, height: t }} />
            <div className="tour-shade" style={{ top: btm, left: 0, width: vw, height: Math.max(0, vh - btm) }} />
            <div className="tour-shade" style={{ top: t, left: 0, width: l, height: Math.max(0, btm - t) }} />
            <div className="tour-shade" style={{ top: t, left: r, width: Math.max(0, vw - r), height: Math.max(0, btm - t) }} />
          </>
        );
      })()}
      <div className={`tour-hole ${hole ? '' : 'none'}`} style={hole ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height } : { top: vh / 2, left: vw / 2, width: 0, height: 0 }} />
      <div ref={bubble} key={i} className="tour-bubble" style={{ top: bTop, left: bLeft, width: bw }}>
        <div className="tour-top">
          <span className="tour-emoji" aria-hidden="true">{step.emoji}</span>
          <span className="small muted">{i + 1} din {STEPS.length}</span>
          <button type="button" className="tour-skip" onClick={() => stop(false)}>{last ? 'Închide' : 'Sari peste'}</button>
        </div>
        <b id="tour-t" className="tour-title">{step.title}</b>
        <div id="tour-b" className="tour-body">{step.body}</div>
        <div className="tour-dots" aria-hidden="true">{STEPS.map((_, j) => <i key={j} className={j === i ? 'on' : j < i ? 'past' : ''} />)}</div>
        <div className="tour-actions">
          {i > 0 && <button type="button" className="btn sm ghost" onClick={back}>Înapoi</button>}
          <button type="button" className="btn sm blue" autoFocus onClick={next}>{i === 0 ? 'Hai să vedem' : last ? 'Gata 🎉' : 'Mai departe'}</button>
        </div>
      </div>
    </div>
  );
}
