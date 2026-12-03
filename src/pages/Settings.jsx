import { useEffect, useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import Icon from '../components/Icon.jsx';
import { useData } from '../context.jsx';
import { api } from '../lib/api.js';
import { supabase } from '../supabase.js';
import { useFeedback } from '../components/Feedback.jsx';
import { getTheme, setTheme } from '../lib/theme.js';
import { disableLock, enableLock, lockAvailable, lockEnabled } from '../lib/lock.js';
import { download, transactionsCsv } from '../lib/exporter.js';
import { today } from '../lib/dates.js';

export default function Settings({ user }) {
  const { byId, categories, rules } = useData();
  const fb = useFeedback();
  const [theme, setT] = useState(getTheme());
  const [lockOn, setLockOn] = useState(lockEnabled());
  const [canLock, setCanLock] = useState(null);
  const [busy, setBusy] = useState(null);
  useEffect(() => { lockAvailable().then(setCanLock); }, []);

  const pickTheme = (t) => { setT(t); setTheme(t); };
  const toggleLock = async () => {
    if (lockOn) {
      const ok = await fb.confirm({ title: 'Oprești blocarea?', body: 'Aplicația se va deschide fără Face ID / amprentă pe acest telefon.', confirm: 'Oprește blocarea' });
      if (!ok) return;
      disableLock(); setLockOn(false); fb.ok('Blocarea e oprită.');
      return;
    }
    try { await enableLock(user.email); setLockOn(true); fb.ok('Gata! Data viitoare când deschizi aplicația, confirmi cu Face ID / amprenta.'); }
    catch { fb.err('N‑am putut porni blocarea. Verifică să ai Face ID / amprentă setate în telefon și încearcă din nou.'); }
  };
  const exportCsv = async () => {
    setBusy('csv');
    try {
      const txs = await api.allTransactions();
      download(`money-handler-tranzactii-${today()}.csv`, transactionsCsv(txs, byId), 'text/csv;charset=utf-8');
      fb.ok(`Am descărcat ${txs.length} tranzacții. Se deschide în Excel sau Google Sheets.`);
    } catch (e) { fb.err(e); } finally { setBusy(null); }
  };
  const exportJson = async () => {
    setBusy('json');
    try {
      const [transactions, recurring, goals] = await Promise.all([api.allTransactions(), api.recurring(), api.goals()]);
      const backup = { app: 'Money Handler', exported_at: new Date().toISOString(), account: user.email, transactions, recurring, goals, my_categories: categories.filter((c) => c.user_id), learned_keywords: rules };
      download(`money-handler-backup-${today()}.json`, JSON.stringify(backup, null, 2), 'application/json');
      fb.ok('Backup descărcat. Păstrează-l într‑un loc sigur.');
    } catch (e) { fb.err(e); } finally { setBusy(null); }
  };
  const logout = async () => {
    if (await fb.confirm({ title: 'Ieși din cont?', body: 'Datele rămân salvate. Ca să le vezi din nou, intri cu același email.', confirm: 'Ieși din cont' })) supabase.auth.signOut();
  };

  return (
    <>
      <TopBar title="Setări" back="/" hello={user.email} />

      <section className="card stack" aria-labelledby="h-theme">
        <h2 id="h-theme" className="sec-title"><Icon name="moon" /> Aspect</h2>
        <div className="seg seg-3" role="group" aria-label="Tema">
          {[['auto', 'Automat'], ['light', 'Luminos'], ['dark', 'Întunecat']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={theme === k} className={theme === k ? 'on' : ''} onClick={() => pickTheme(k)}>{l}</button>
          ))}
        </div>
        <div className="small muted">„Automat” urmează setarea telefonului: ziua luminos, seara întunecat, dacă așa ai setat.</div>
      </section>

      <section className="card stack" aria-labelledby="h-lock">
        <h2 id="h-lock" className="sec-title"><Icon name="lock" /> Blocare cu Face ID / amprentă</h2>
        <div className="setrow">
          <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <b style={{ display: 'block' }}>Cere Face ID / amprenta la deschidere</b>
            <span className="small muted">Și după un minut în fundal. Doar pe acest telefon.</span>
          </span>
          <button type="button" role="switch" aria-checked={lockOn} aria-label="Blocare cu Face ID sau amprentă" className={`switch ${lockOn ? 'on' : ''}`} disabled={canLock === false && !lockOn} onClick={toggleLock}><span /></button>
        </div>
        {canLock === false && !lockOn && <div className="tip warn">Telefonul sau browserul ăsta nu are Face ID / amprentă disponibile pentru aplicații web. Pe iPhone merge din aplicația adăugată pe ecranul principal (Safari).</div>}
        <details className="fold">
          <summary>Ce protejează · ce nu</summary>
          <div className="small muted">Ascunde aplicația până confirmi că ești tu, ca să nu‑ți vadă nimeni banii dacă îți ia telefonul. Datele rămân protejate de contul tău (email + parolă); blocarea nu le criptează. Dacă nu mai merge Face ID, apasă „Ieși din cont” pe ecranul de blocare și intră cu parola.</div>
        </details>
      </section>

      <section className="card stack" aria-labelledby="h-data">
        <h2 id="h-data" className="sec-title"><Icon name="download" /> Datele tale</h2>
        <div className="setrow">
          <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <b style={{ display: 'block' }}>Toate tranzacțiile, pentru Excel</b>
            <span className="small muted">Fișier CSV: dată, tip, sumă, categorie, notă. Bun pentru contabil sau calcule proprii.</span>
          </span>
          <button type="button" className="btn sm blue" disabled={busy === 'csv'} aria-busy={busy === 'csv'} onClick={exportCsv}>{busy === 'csv' ? 'Pregătesc…' : 'Descarcă CSV'}</button>
        </div>
        <div className="setrow">
          <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <b style={{ display: 'block' }}>Backup complet</b>
            <span className="small muted">Tranzacții, recurente, obiective, cuvintele învățate. Fișier JSON.</span>
          </span>
          <button type="button" className="btn sm ghost" disabled={busy === 'json'} aria-busy={busy === 'json'} onClick={exportJson}>{busy === 'json' ? 'Pregătesc…' : 'Descarcă backup'}</button>
        </div>
      </section>

      <section className="card stack" aria-labelledby="h-acc">
        <h2 id="h-acc" className="sec-title">Cont</h2>
        <div className="small muted">Conectat ca <b style={{ color: 'var(--ink)' }}>{user.email}</b></div>
        <button type="button" className="btn sm danger-ghost" style={{ alignSelf: 'flex-start' }} onClick={logout}><Icon name="logout" size="1rem" /> Ieși din cont</button>
      </section>
    </>
  );
}
