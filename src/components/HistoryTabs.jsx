import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';

// Istoric = Tranzacții + Recurente, ca două tab-uri ale aceluiași loc
export default function HistoryTabs() {
  const { pathname } = useLocation();
  const tabs = [['/tranzactii', 'Tranzacții', 'list'], ['/recurente', 'Recurente', 'repeat']];
  return (
    <nav className="seg" aria-label="Istoric">
      {tabs.map(([to, l, ic]) => (
        <Link key={to} to={to} replace className={pathname === to ? 'on' : ''} aria-current={pathname === to ? 'page' : undefined}>
          <Icon name={ic} size="1.1rem" />{l}
        </Link>
      ))}
    </nav>
  );
}
