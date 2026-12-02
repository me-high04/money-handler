import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { supabase } from '../supabase.js';
import { useData } from '../context.jsx';
import QuickAdd from './QuickAdd.jsx';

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
  const { pathname } = useLocation();
  useEffect(() => { setSheet(false); }, [pathname]);
  const { error } = useData();
  return (
    <>
      <main className="shell">
        {error && (
          <div className="err">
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
        <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="sheet">
            <QuickAdd title="Adaugă rapid" autoFocus showFrequent onDone={() => setTimeout(() => setSheet(false), 700)} />
            <button type="button" className="btn ghost" style={{ width: '100%', marginTop: 12 }} onClick={() => setSheet(false)}>Închide</button>
          </div>
        </div>
      )}
    </>
  );
}
