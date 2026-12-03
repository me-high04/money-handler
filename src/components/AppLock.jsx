import { useCallback, useEffect, useRef, useState } from 'react';
import { lockEnabled, unlock } from '../lib/lock.js';
import { supabase } from '../supabase.js';
import Icon from './Icon.jsx';

const AWAY_MS = 60 * 1000; // după un minut în fundal se blochează din nou

export default function AppLock({ children }) {
  const [locked, setLocked] = useState(() => lockEnabled());
  const [err, setErr] = useState(null);
  const hiddenAt = useRef(null);
  const btn = useRef(null);

  const tryUnlock = useCallback(async () => {
    setErr(null);
    try { await unlock(); setLocked(false); }
    catch { setErr('N-a mers. Încearcă din nou sau ieși din cont și intră cu parola.'); }
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now();
      else if (lockEnabled() && hiddenAt.current && Date.now() - hiddenAt.current > AWAY_MS) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => { if (locked) btn.current?.focus(); }, [locked]);

  return (
    <>
      <div inert={locked ? '' : undefined} aria-hidden={locked || undefined}>{children}</div>
      {locked && (
        <div className="lockscreen" role="dialog" aria-modal="true" aria-labelledby="lock-t">
          <div className="lock-ico"><Icon name="lock" size="2rem" /></div>
          <h1 id="lock-t">Money Handler e blocat</h1>
          <p className="muted">Confirmă cu Face ID, amprenta sau codul telefonului.</p>
          <button ref={btn} type="button" className="btn blue" onClick={tryUnlock}>Deblochează</button>
          {err && <div className="err" role="alert">{err}</div>}
          <button type="button" className="linkbtn" onClick={() => supabase.auth.signOut()}>Ieși din cont</button>
        </div>
      )}
    </>
  );
}
