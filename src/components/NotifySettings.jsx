import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useLoad } from '../context.jsx';
import { currentSub, disablePush, enablePush, isIOS, isStandalone, pushSupported } from '../lib/push.js';
import { useFeedback } from './Feedback.jsx';
import Icon from './Icon.jsx';

// Setări → Notificări: recapitularea de seară + alertele de buget
export default function NotifySettings() {
  const fb = useFeedback();
  const [v, setV] = useState(0);
  const st = useLoad(() => api.settings(), [v]);
  const [on, setOn] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { currentSub().then((s) => setOn(!!s && Notification.permission === 'granted')).catch(() => setOn(false)); }, []);
  const s = st.data || {};
  const recap = s.recap_enabled ?? true;
  const hour = s.recap_hour ?? 21;
  const alerts = s.budget_alerts ?? true;
  const save = async (patch) => { try { await api.saveNotifySettings(patch); setV((x) => x + 1); } catch (e) { fb.err(e); } };

  const turnOn = async () => {
    setBusy(true);
    try {
      const r = await enablePush();
      if (r === 'ok') { await api.saveNotifySettings({ recap_enabled: recap, recap_hour: hour, budget_alerts: alerts }); setOn(true); setV((x) => x + 1); fb.ok(`Gata! Te anunț la ${hour}:00.`); }
      else if (r === 'denied') fb.info('Notificările sunt blocate. Pornește-le din Setările telefonului → Notificări → Money.');
      else if (r === 'install') fb.info('Pe iPhone, întâi pune aplicația pe ecranul principal (Distribuie → Adaugă pe ecranul principal) și deschide-o de acolo.');
      else fb.info('Browserul ăsta nu poate primi notificări.');
    } catch (e) { fb.err(e); } finally { setBusy(false); }
  };
  const turnOff = async () => { setBusy(true); try { await disablePush(); setOn(false); fb.ok('Notificările sunt oprite pe telefonul ăsta.'); } catch (e) { fb.err(e); } finally { setBusy(false); } };
  const needsInstall = isIOS() && !isStandalone();

  return (
    <section className="card stack" aria-labelledby="h-not">
      <h2 id="h-not" className="sec-title"><Icon name="alert" /> Notificări</h2>
      <div className="setrow">
        <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
          <b style={{ display: 'block' }}>{on ? 'Pornite pe telefonul ăsta' : 'Recapitulare seara și alerte de buget'}</b>
          <span className="small muted">{needsInstall && !on ? 'Pe iPhone merg doar cu aplicația pusă pe ecranul principal (Distribuie → Adaugă pe ecranul principal).' : on ? 'Poți alege mai jos ce primești.' : '„Azi ai cheltuit 43 lei. E totul trecut?” + avertizare când ajungi la 80% dintr-un buget.'}</span>
        </span>
        {on === false && <button type="button" className="btn sm blue" disabled={busy || (!pushSupported() && !needsInstall)} aria-busy={busy} onClick={turnOn}>Pornește</button>}
        {on && <button type="button" className="btn sm ghost" disabled={busy} onClick={turnOff}>Oprește</button>}
      </div>
      {on && (
        <>
          <label className="setrow" style={{ cursor: 'pointer' }}>
            <span style={{ flex: '1 1 12rem' }}><b style={{ display: 'block' }}>Recapitularea de seară</b><span className="small muted">Cât ai cheltuit azi și dacă e totul trecut</span></span>
            <select className="input" style={{ width: 'auto' }} value={recap ? hour : 'off'} onChange={(e) => save(e.target.value === 'off' ? { recap_enabled: false } : { recap_enabled: true, recap_hour: Number(e.target.value) })} aria-label="Ora recapitulării">
              <option value="off">Oprită</option>
              {[18, 19, 20, 21, 22, 23].map((h) => <option key={h} value={h}>la {h}:00</option>)}
            </select>
          </label>
          <label className="setrow" style={{ cursor: 'pointer' }}>
            <span style={{ flex: '1 1 12rem' }}><b style={{ display: 'block' }}>Alerte de buget</b><span className="small muted">La 80% și când treci de buget</span></span>
            <input type="checkbox" style={{ width: 24, height: 24, accentColor: 'var(--blue)' }} checked={alerts} onChange={(e) => save({ budget_alerts: e.target.checked })} />
          </label>
        </>
      )}
    </section>
  );
}
