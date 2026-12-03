import { addMonths, monthLabel, monthStart } from '../lib/dates.js';
import Fit from './Fit.jsx';
import Icon from './Icon.jsx';

export default function MonthSwitch({ month, setMonth, block = false }) {
  const isCurrent = month === monthStart();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', maxWidth: '22rem', flex: block ? '0 0 auto' : '1 1 16rem', width: block ? '100%' : undefined, minWidth: 0 }}>
      <button type="button" className="iconbtn" aria-label="Luna trecută" onClick={() => setMonth(addMonths(month, -1))}><Icon name="back" size="1.25rem" /></button>
      <div className="fit-box" style={{ flex: '1 1 0', minWidth: 0, textAlign: 'center' }}>
        <Fit as="b" key={month} className="month-in" size="1rem" wrap text={monthLabel(month)} aria-live="polite" />
      </div>
      <button type="button" className="iconbtn" aria-label="Luna următoare" disabled={isCurrent}
        style={{ opacity: isCurrent ? 0.4 : 1 }} onClick={() => setMonth(addMonths(month, 1))}><Icon name="next" size="1.25rem" /></button>
    </div>
  );
}
