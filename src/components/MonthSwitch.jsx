import { addMonths, monthLabel, monthStart } from '../lib/dates.js';

export default function MonthSwitch({ month, setMonth }) {
  const isCurrent = month === monthStart();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', maxWidth: '22rem', width: '100%', minWidth: 0 }}>
      <button type="button" className="iconbtn" aria-label="Luna trecută" onClick={() => setMonth(addMonths(month, -1))}>‹</button>
      <b style={{ fontSize: '1rem', flex: '1 1 0', minWidth: 0, textAlign: 'center' }}>{monthLabel(month)}</b>
      <button type="button" className="iconbtn" aria-label="Luna următoare" disabled={isCurrent}
        style={{ opacity: isCurrent ? 0.4 : 1 }} onClick={() => setMonth(addMonths(month, 1))}>›</button>
    </div>
  );
}
