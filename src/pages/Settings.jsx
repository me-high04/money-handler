import { useState } from 'react';
import { TopBar } from '../components/Layout.jsx';
import Icon from '../components/Icon.jsx';
import { useData } from '../context.jsx';
import { api } from '../lib/api.js';
import { supabase } from '../supabase.js';
import { useFeedback } from '../components/Feedback.jsx';
import { getTheme, setTheme } from '../lib/theme.js';
import { download, transactionsCsv } from '../lib/exporter.js';
import { today } from '../lib/dates.js';
import { useLoad } from '../context.jsx';
import { OpeningDialog } from '../components/SavingsDialog.jsx';
import { lei } from '../lib/format.js';
import IngestSetup from '../components/IngestSetup.jsx';
import FeedbackDialog from '../components/FeedbackDialog.jsx';
import NotifySettings from '../components/NotifySettings.jsx';
import { startTour } from '../components/Tour.jsx';

export default function Settings({ user }) {
  const [fbOpen, setFbOpen] = useState(false);
  const { byId, categories, rules } = useData();
  const fb = useFeedback();
  const [theme, setT] = useState(getTheme());
  const [busy, setBusy] = useState(null);
  const [opening, setOpening] = useState(false);
  const [sv, setSv] = useState(0);
  const st = useLoad(() => api.settings(), [sv]);

  const pickTheme = (t) => { setT(t); setTheme(t); };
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

      <section className="card stack" aria-labelledby="h-bal">
        <h2 id="h-bal" className="sec-title"><Icon name="wallet" /> Sold curent</h2>
        <div className="setrow">
          <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <b style={{ display: 'block' }}>{st.data?.opening_balance != null ? `Pornit de la ${lei(st.data.opening_balance)} pe ${st.data.opening_date}` : 'Încă nu mi-ai spus cât ai în cont'}</b>
            <span className="small muted">Dacă soldul din aplicație nu mai bate cu banca, scrie din nou cât ai acum și pornim de acolo.</span>
          </span>
          <button type="button" className="btn sm blue" onClick={() => setOpening(true)}>{st.data?.opening_balance != null ? 'Reface soldul' : 'Setează'}</button>
        </div>
      </section>
      {opening && <OpeningDialog current={st.data} onClose={() => setOpening(false)} onDone={() => setSv((x) => x + 1)} />}

      <section className="card stack" aria-labelledby="h-tour">
        <h2 id="h-tour" className="sec-title"><Icon name="info" /> Ghidul aplicației</h2>
        <div className="setrow">
          <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <b style={{ display: 'block' }}>Te-ai pierdut prin aplicație?</b>
            <span className="small muted">Un tur de un minut: ce face fiecare parte și unde o găsești.</span>
          </span>
          <button type="button" className="btn sm blue" onClick={startTour}>Arată-mi aplicația</button>
        </div>
      </section>

      <NotifySettings />

      <section className="card stack" aria-labelledby="h-fb">
        <h2 id="h-fb" className="sec-title"><Icon name="info" /> Părerea ta</h2>
        <div className="setrow">
          <span style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <b style={{ display: 'block' }}>Ceva nu merge sau ai o idee?</b>
            <span className="small muted">Scrie liber, anonim. Citim tot.</span>
          </span>
          <button type="button" className="btn sm blue" onClick={() => setFbOpen(true)}>Trimite părerea</button>
        </div>
      </section>
      {fbOpen && <FeedbackDialog onClose={() => setFbOpen(false)} />}

      <IngestSetup />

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
