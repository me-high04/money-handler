import { useState } from 'react';
import { supabase } from '../supabase.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('in');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const fn = mode === 'in'
      ? supabase.auth.signInWithPassword({ email, password })
      : supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    const { data, error } = await fn;
    setBusy(false);
    if (error) setMsg({ ok: false, text: error.message === 'Invalid login credentials' ? 'Email sau parolă greșite. Verifică-le și încearcă din nou.' : /fetch|network/i.test(error.message) ? 'Nu e conexiune la internet. Încearcă din nou.' : /at least 6/i.test(error.message) ? 'Parola trebuie să aibă cel puțin 6 caractere.' : /registered/i.test(error.message) ? 'Există deja un cont cu emailul ăsta. Apasă „Am deja cont”.' : error.message });
    else if (mode === 'up' && !data.session) setMsg({ ok: true, text: 'Ți‑am trimis un email de confirmare. Apasă pe link și apoi intră aici.' });
  };

  return (
    <main className="shell" style={{ maxWidth: 440, minHeight: '100vh', justifyContent: 'center' }}>
      <div className="hero" style={{ gap: 8 }}>
        <div className="label">Money Handler</div>
        <div style={{ fontSize: '1.875rem', fontWeight: 700, lineHeight: 1.2 }}>Banii tăi, pe înțelesul tău.</div>
      </div>
      <form className="card stack" onSubmit={submit}>
        <h2>{mode === 'in' ? 'Intră în cont' : 'Cont nou'}</h2>
        <label className="lbl">Email
          <input className="input" type="email" autoComplete="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="next" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="lbl">Parolă {mode === 'up' && <span className="opt">(minim 6 caractere)</span>}
          <input className="input" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={6} required enterKeyHint="go" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn blue" disabled={busy} aria-busy={busy}>{busy ? 'Se verifică…' : mode === 'in' ? 'Intră în cont' : 'Creează contul'}</button>
        <button type="button" className="btn ghost" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null); }}>
          {mode === 'in' ? 'N‑am cont, vreau unul' : 'Am deja cont'}
        </button>
        {msg && <div className={msg.ok ? 'tip ok' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div>}
      </form>
    </main>
  );
}
