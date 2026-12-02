import { addMonths, monthLabel, monthStart } from '../lib/dates.js';
import Fit from './Fit.jsx';

export default function MonthSwitch({ month, setMonth }) {
  const isCurrent = month === monthStart();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', maxWidth: '22rem', flex: '1 1 16rem', minWidth: 0 }}>
      <button type="button" className="iconbtn" aria-label="Luna trecută" onClick={() => setMonth(addMonths(month, -1))}>‹</button>
      <div className="fit-box" style={{ flex: '1 1 0', minWidth: 0, textAlign: 'center' }}>
        <Fit as="b" size="1rem" wrap text={monthLabel(month)} aria-live="polite" />
      </div>
      <button type="button" className="iconbtn" aria-label="Luna următoare" disabled={isCurrent}
        style={{ opacity: isCurrent ? 0.4 : 1 }} onClick={() => setMonth(addMonths(month, 1))}>›</button>
    </div>
  );
}
