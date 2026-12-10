import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';

// ——— Mesaje de eroare omenești ———
export function humanError(e) {
  const m = String(e?.message || e || '');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'Nu e conexiune la internet. Încearcă din nou când revine semnalul.';
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(m)) return 'Nu mă pot conecta la server. Verifică internetul și încearcă din nou.';
  if (/jwt|expired|not authenticated|invalid claim/i.test(m)) return 'Sesiunea a expirat. Ieși și intră din nou în cont.';
  if (/schema/i.test(m)) return 'Baza de date nu e configurată (schema „money” nu e publică în Supabase).';
  if (/permission|rls|policy/i.test(m)) return 'Nu ai voie să modifici asta din contul tău.';
  if (/cod|code/i.test(m) && /invalid|găsit|not found/i.test(m)) return 'Codul nu e bun. Verifică-l și încearcă din nou.';
  if (/^Ai doar .* în sold|^Nu ai bani în sold/.test(m)) return m;
  if (/timeout/i.test(m)) return 'Serverul răspunde greu. Încearcă din nou peste câteva secunde.';
  return m ? `N‑a mers: ${m.length > 120 ? m.slice(0, 117) + '…' : m}` : 'Ceva n‑a mers. Încearcă din nou.';
}

export const haptic = (ms = 12) => { try { navigator.vibrate?.(ms); } catch { /* nu toate telefoanele */ } };

const Ctx = createContext(null);

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [ask, setAsk] = useState(null); // { title, body, confirm, danger, resolve }
  const id = useRef(0);

  const push = useCallback((kind, text, opts = {}) => {
    const k = ++id.current;
    setToasts((t) => [...t.slice(-2), { k, kind, text, action: opts.action }]);
    if (kind === 'ok') haptic();
    setTimeout(() => setToasts((t) => t.map((x) => (x.k === k ? { ...x, out: true } : x))), opts.ms || (kind === 'err' ? 6000 : 3200));
    setTimeout(() => setToasts((t) => t.filter((x) => x.k !== k)), (opts.ms || (kind === 'err' ? 6000 : 3200)) + 220);
  }, []);
  const dismiss = (k) => setToasts((t) => t.filter((x) => x.k !== k));

  const confirm = useCallback((o) => new Promise((resolve) => setAsk({ ...o, resolve })), []);
  const answer = (v) => { ask?.resolve(v); setAsk(null); };

  const api = useRef(null);
  api.current = {
    ok: (t, o) => push('ok', t, o),
    err: (e, o) => push('err', typeof e === 'string' ? e : humanError(e), o),
    info: (t, o) => push('info', t, o),
    confirm
  };
  const stable = useRef({
    ok: (...a) => api.current.ok(...a),
    err: (...a) => api.current.err(...a),
    info: (...a) => api.current.info(...a),
    confirm: (...a) => api.current.confirm(...a)
  });

  return (
    <Ctx.Provider value={stable.current}>
      {children}
      <div className="toasts">
        <div aria-live="polite" role="status" className="toast-lane">
          {toasts.filter((t) => t.kind !== 'err').map((t) => <Toast key={t.k} t={t} onClose={() => dismiss(t.k)} />)}
        </div>
        <div aria-live="assertive" role="alert" className="toast-lane">
          {toasts.filter((t) => t.kind === 'err').map((t) => <Toast key={t.k} t={t} onClose={() => dismiss(t.k)} />)}
        </div>
      </div>
      {ask && (
        <Dialog title={ask.title} onClose={() => answer(false)} role="alertdialog" size="sm">
          {(close) => (
            <div className="stack">
              {ask.body && <div style={{ fontSize: '0.9375rem', lineHeight: 1.5 }}>{ask.body}</div>}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className={`btn ${ask.danger ? 'danger' : ''}`} style={{ flex: '1 1 10rem' }} onClick={() => { ask.resolve(true); setAsk((a) => ({ ...a, resolve: () => {} })); close(); }}>{ask.confirm || 'Da'}</button>
                <button type="button" className="btn ghost" data-autofocus style={{ flex: '1 1 8rem' }} onClick={close}>{ask.cancel || 'Anulează'}</button>
              </div>
            </div>
          )}
        </Dialog>
      )}
    </Ctx.Provider>
  );
}

function Toast({ t, onClose }) {
  return (
    <div className={`toast ${t.kind} ${t.out ? 'out' : ''}`}>
      <Icon name={t.kind === 'err' ? 'alert' : t.kind === 'ok' ? 'check' : 'info'} size="1.125rem" />
      <span style={{ flex: '1 1 auto', minWidth: 0 }}>{t.text}</span>
      {t.action && <button type="button" className="toast-act" onClick={() => { t.action.run(); onClose(); }}>{t.action.label}</button>}
      <button type="button" className="toast-x" aria-label="Închide mesajul" onClick={onClose}><Icon name="x" size="1rem" /></button>
    </div>
  );
}

export const useFeedback = () => useContext(Ctx);

// Indicator offline + reîncărcare automată când revine conexiunea
export function useOnline(onBack) {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const cb = useRef(onBack);
  cb.current = onBack;
  useEffect(() => {
    const on = () => { setOnline(true); cb.current?.(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}

// Avertizare la închiderea/reîncărcarea paginii când există modificări nesalvate
export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
}
