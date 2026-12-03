import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase.js';
import { useData } from '../context.jsx';
import QuickAdd from './QuickAdd.jsx';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';
import { humanError, useFeedback, useOnline } from './Feedback.jsx';

// Destinațiile principale (max 5). Recurente stă sub Istoric (tab), Bonul se deschide din „+” / Acasă.
const LINKS = [
  ['/', 'Acasă', 'home'],
  ['/tranzactii', 'Istoric', 'list'],
  ['/obiective', 'Obiective', 'target'],
  ['/raport', 'Raport', 'chart'],
  ['/comun', 'Comun', 'users']
];
const isActive = (to, pathname) => (to === '/' ? pathname === '/' : pathname === to || (to === '/tranzactii' && pathname === '/recurente'));

export function TopBar({ title, hello, back, actions }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const fb = useFeedback();
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(back));
  const logout = async () => {
    if (await fb.confirm({ title: 'Ieși din cont?', body: 'Datele rămân salvate. Ca să le vezi din nou, intri cu același email.', confirm: 'Ieși din cont' })) supabase.auth.signOut();
  };
  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 14rem' }}>
        {back && <button type="button" className="iconbtn back-btn" aria-label="Înapoi" onClick={goBack}><Icon name="back" size="1.375rem" /></button>}
        <div style={{ minWidth: 0 }}>
          <div className="hello">{hello || ' '}</div>
          <h1>{title}</h1>
        </div>
      </div>
      {actions}
      <nav className="pillnav" aria-label="Meniu principal">
        {LINKS.map(([to, l, ic]) => {
          const on = isActive(to, pathname);
          return <Link key={to} to={to} className={on ? 'active' : ''} aria-current={on ? 'page' : undefined}><Icon name={ic} size="1.05rem" />{l}</Link>;
        })}
        <button type="button" onClick={logout} aria-label="Ieși din cont"><Icon name="logout" size="1.05rem" /></button>
      </nav>
    </header>
  );
}

export default function Layout() {
  const [sheet, setSheet] = useState(false);
  const closeSheet = useCallback(() => setSheet(false), []);
  const { pathname } = useLocation();
  const { error, refresh } = useData();
  const fb = useFeedback();
  const online = useOnline(() => { refresh(); fb.ok('Conexiunea a revenit. Am reîncărcat datele.'); });

  // la schimbarea paginii: închide fereastra și du-te sus
  useEffect(() => { setSheet(false); window.scrollTo(0, 0); }, [pathname]);
  // scurtătură: tasta N deschide „Adaugă rapid” (când nu scrii într-un câmp)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) || document.querySelector('.dialog')) return;
      e.preventDefault(); setSheet(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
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

  return (
    <>
      <main className="shell">
        {!online && (
          <div className="offline" role="status"><Icon name="offline" size="1.125rem" /> Ești offline. Vezi ultimele date încărcate; reîncarc singur când revine internetul.</div>
        )}
        {error && <div className="err" role="alert">{humanError(error)}</div>}
        <div className="page" key={pathname}><Outlet context={{ openAdd: () => setSheet(true) }} /></div>
      </main>
      <nav className="bottomnav" aria-label="Meniu principal">
        {LINKS.slice(0, 2).map(([to, l, ic]) => <NavItem key={to} to={to} l={l} ic={ic} on={isActive(to, pathname)} />)}
        <button type="button" className="fab" aria-label="Adaugă rapid o cheltuială sau un venit" onClick={() => setSheet(true)}><Icon name="plus" size="1.75rem" stroke={2.6} /></button>
        {LINKS.slice(2, 4).map(([to, l, ic]) => <NavItem key={to} to={to} l={l} ic={ic} on={isActive(to, pathname)} />)}
      </nav>
      {sheet && (
        <Dialog title="Adaugă rapid" onClose={closeSheet}>
          {(close, finish) => <QuickAdd bare title="Ce ai mai cheltuit sau încasat?" autoFocus showFrequent onDone={finish} />}
        </Dialog>
      )}
    </>
  );
}

function NavItem({ to, l, ic, on }) {
  return (
    <Link to={to} className={on ? "active" : ""} aria-current={on ? "page" : undefined}>
      <span className="nav-ico"><Icon name={ic} size="1.375rem" stroke={on ? 2.4 : 2} /></span>
      <span className="nav-l">{l}</span>
    </Link>
  );
}
