import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { supabase } from '../supabase.js';
import { useData } from '../context.jsx';
import QuickAdd from './QuickAdd.jsx';
import Dialog from './Dialog.jsx';

const LINKS = [
  ['/', 'Acasă'],
  ['/tranzactii', 'Tranzacții'],
  ['/recurente', 'Recurente'],
  ['/comun', 'Comun'],
  ['/obiective', 'Obiective'],
  ['/raport', 'Raport']
];

export function TopBar({ title, hello, left }) {
  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {left}
        <div>
          <div className="hello">{hello || '\u00a0'}</div>
          <h1>{title}</h1>
        </div>
      </div>
      <nav className="pillnav" aria-label="Meniu">
        {LINKS.map(([to, l]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>{l}</NavLink>
        ))}
        <button type="button" onClick={() => supabase.auth.signOut()}>Ieșire</button>
      </nav>
    </header>
  );
}

export default function Layout() {
  const [sheet, setSheet] = useState(false);
  const closeSheet = useCallback(() => setSheet(false), []);
  const { pathname } = useLocation();
  // la schimbarea paginii: închide fereastra și du-te sus
  useEffect(() => { setSheet(false); window.scrollTo(0, 0); }, [pathname]);
  // tastatura pe telefon: ascunde bara de jos cât scrii într-un câmp
  useEffect(() => {
    const isField = (el) => el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'file'].includes(el.type)));
    let t;
    const on = (e) => { if (isField(e.target)) { clearTimeout(t); document.body.classList.add('kbd-open'); } };
    const off = () => { clearTimeout(t); t = setTimeout(() => { if (!isField(document.activeElement)) document.body.classList.remove('kbd-open'); }, 120); };
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); clearTimeout(t); };
  }, []);
  const { error } = useData();
  return (
    <>
      <main className="shell">
        {error && (
          <div className="err" role="alert">
            Nu mă pot conecta la date: {error}. Dacă scrie ceva de „schema”, verifică în Supabase că `money` e la Exposed schemas.
          </div>
        )}
        <Outlet />
      </main>
      <nav className="bottomnav" aria-label="Meniu">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>Acasă</NavLink>
        <NavLink to="/tranzactii" className={({ isActive }) => (isActive ? 'active' : '')}>Istoric</NavLink>
        <button type="button" className="fab" aria-label="Adaugă rapid" onClick={() => setSheet(true)}>+</button>
        <NavLink to="/obiective" className={({ isActive }) => (isActive ? 'active' : '')}>Obiective</NavLink>
        <NavLink to="/raport" className={({ isActive }) => (isActive ? 'active' : '')}>Raport</NavLink>
      </nav>
      {sheet && (
        <Dialog title="Adaugă rapid" onClose={closeSheet}>
          <QuickAdd bare title="Ce ai mai cheltuit sau încasat?" autoFocus showFrequent onDone={() => setTimeout(closeSheet, 700)} />
        </Dialog>
      )}
    </>
  );
}
