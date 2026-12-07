import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';

// Economii = pușculița + obiectivele, ca două tab-uri ale aceluiași loc
export default function SavingsTabs() {
  const { pathname } = useLocation();
  const tabs = [["/economii", "Economii", "wallet"], ["/obiective", "Obiective", "target"]];
  return (
    <nav className="seg" aria-label="Economii">
      {tabs.map(([to, l, ic]) => (
        <Link key={to} to={to} replace className={pathname === to ? 'on' : ''} aria-current={pathname === to ? 'page' : undefined}>
          <Icon name={ic} size="1.1rem" />{l}
        </Link>
      ))}
    </nav>
  );
}
