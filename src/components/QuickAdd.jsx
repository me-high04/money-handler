import { celebrate } from './Burst.jsx';
import { savingsRoomError } from '../lib/savingsRoom.js';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../context.jsx';
import { api } from '../lib/api.js';
import { parseEntry, learnKeyword, normalize } from '../lib/parser.js';
import { today, yesterday } from '../lib/dates.js';
import { lei } from '../lib/format.js';
import { catColors } from '../lib/colors.js';
import CategoryPicker from './CategoryPicker.jsx';
import Icon from './Icon.jsx';
import { humanError, useFeedback } from './Feedback.jsx';

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export default function QuickAdd({ title = 'Ce ai mai cheltuit?', autoFocus = false, onDone, showFrequent = true, bare = false }) {
  const { categories, rules, label, top, refresh, reloadRefs , byId } = useData();
  const [text, setText] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [frequent, setFrequent] = useState([]);
  const inputRef = useRef(null);
  const fb = useFeedback();
  const fid = useId();

  const parsed = useMemo(() => parseEntry(text, { categories, rules }), [text, categories, rules]);

  useEffect(() => {
    if (!showFrequent) return;
    api.recentTransactions().then((rows) => {
      const count = new Map();
      for (const r of rows) {
        if (r.type !== 'expense' || !r.note) continue;
        const k = normalize(r.note);
        const e = count.get(k) || { note: r.note, n: 0, amount: r.amount, category_id: r.category_id };
        e.n += 1;
        count.set(k, e);
      }
      setFrequent([...count.values()].sort((a, b) => b.n - a.n).slice(0, 4));
    }).catch(() => {});
  }, [showFrequent]);

  const saving = useRef(false); // blochează dublul tap / Enter apăsat de două ori
  const save = async (categoryId, learnedCat) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setMsg(null);
    try {
      if (learnedCat) {
        const kw = learnKeyword(parsed.description);
        if (kw) await api.learn(kw, learnedCat.id);
      }
      // „300 economii” / „500 pus deoparte” → mută bani la Economii (transfer, nu cheltuială)
      const cat = byId?.get(categoryId);
      if (parsed.type === 'expense' && cat?.is_savings) {
        const room = await savingsRoomError(parsed.amount);
        if (room) throw new Error(room);
        const mv = await api.addSavingsMove(parsed.amount, cap(parsed.description) || null, parsed.dateHint === 'ieri' ? yesterday() : undefined);
        fb.ok(`Pus deoparte: ${lei(parsed.amount)} la Economii.`, { ms: 5000, action: mv?.id ? { label: 'Anulează', run: async () => { try { await api.deleteSavingsMove(mv.id); refresh(); } catch (er) { fb.err(er); } } } : undefined });
        celebrate({ text: `🐷 +${lei(parsed.amount)} la economii`, color: '#7950F2', confetti: true });
        setText(''); setPicking(false); refresh(); onDone?.();
        return;
      }
      const row = await api.addTransaction({
        type: parsed.type,
        amount: parsed.amount,
        category_id: categoryId,
        note: cap(parsed.description) || null,
        raw_text: text.trim(),
        occurred_on: parsed.dateHint === 'ieri' ? yesterday() : today()
      });
      fb.ok(`Adăugat: ${parsed.type === 'income' ? '+' : '−'}${lei(parsed.amount)}${categoryId ? ' · ' + label(categoryId) : ' · de verificat'}`, {
        action: row?.id ? { label: 'Anulează', run: async () => { try { await api.deleteTransaction(row.id); refresh(); fb.info('Am anulat adăugarea.'); } catch (er) { fb.err(er); } } } : undefined,
        ms: 5000
      });
      {
        const tc = top(categoryId);
        celebrate(parsed.type === 'income'
          ? { text: `+${lei(parsed.amount)} 💸`, color: '#2B8A3E', confetti: parsed.amount >= 500 }
          : { text: `−${lei(parsed.amount)} → ${tc?.name || 'De verificat'}`, color: tc ? catColors(tc.name, tc.kind).ring : '#5C677D' });
      }
      setText('');
      setPicking(false);
      refresh();
      if (learnedCat) reloadRefs();
      onDone?.();
    } catch (e) {
      setMsg({ ok: false, text: humanError(e) });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!parsed.amount) { setMsg({ ok: false, text: 'Lipsește suma. Scrie-o înainte sau după text, de ex. „45 cafea”.' }); inputRef.current?.focus(); return; }
    if (!parsed.categoryId) { setPicking(true); return; }
    save(parsed.categoryId);
  };

  const t = top(parsed.categoryId);
  const col = t ? catColors(t.name, t.kind) : null;

  return (
    <form className={bare ? 'stack' : 'card stack'} onSubmit={submit} noValidate>
      <label htmlFor={fid} style={{ fontSize: '1.125rem', fontWeight: 700 }}>{title}</label>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <input id={fid} ref={inputRef} className="field" style={{ flex: '1 1 220px' }} data-autofocus={autoFocus || undefined} enterKeyHint="done" autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="text"
          placeholder="ex. 45 cafea  ·  +5200 salariu" aria-describedby={`${fid}-h`} aria-invalid={msg && !msg.ok ? true : undefined} value={text} autoComplete="off"
          onChange={(e) => { setText(e.target.value); setPicking(false); setMsg(null); }} />
        <button className="btn" disabled={busy || !text.trim()} aria-busy={busy}>{busy ? 'Se salvează…' : 'Adaugă'}</button>
      </div>
      <div id={`${fid}-h`} className="small muted" style={{ marginTop: -4 }}>Suma + ce ai cumpărat. Cu „+” în față e venit; „ieri” îl trece pe ziua de ieri.</div>

      {text.trim() && !picking && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg)', borderRadius: 16, padding: '10px 14px' }}>
          {t ? <div className="cico" style={{ width: '2.25rem', minHeight: '2.25rem', background: col.bg, color: col.fg }}>{t.name[0]}</div>
             : <div className="cico" style={{ width: '2.25rem', minHeight: '2.25rem', background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}>?</div>}
          <div style={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.875rem' }}>
            <b className="ellipsis" style={{ display: 'block' }}>{parsed.categoryId ? label(parsed.categoryId) : 'Categorie necunoscută'}</b>
            <div className="small muted">
              {parsed.type === 'income' ? 'Venit' : 'Cheltuială'}
              {parsed.dateHint === 'ieri' ? ' · ieri' : ''}
              {parsed.matched ? ` · am recunoscut „${parsed.matched}”` : parsed.amount ? ' · te întreb după ce apeși Adaugă' : ''}
            </div>
          </div>
          <b style={{ whiteSpace: 'nowrap' }}>{parsed.amount ? lei(parsed.amount) : '— lei'}</b>
        </div>
      )}

      {picking && (
        <CategoryPicker kind={parsed.type} onPick={(c) => save(c.id, c)} onSkip={() => save(null)} />
      )}

      {showFrequent && frequent.length > 0 && !text && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="small muted">Des folosite:</span>
          {frequent.map((f) => {
            const tc = top(f.category_id);
            const c = tc ? catColors(tc.name, tc.kind) : { bg: 'var(--bg)', fg: 'var(--ink)' };
            return (
              <button key={f.note} type="button" className="chip" style={{ background: c.bg, color: c.fg }}
                onClick={() => { setText(`${Number(f.amount)} ${f.note.toLowerCase()}`); inputRef.current?.focus(); }}>
                {f.note}
              </button>
            );
          })}
        </div>
      )}

      {!text && <Link to="/bon" className="linkrow"><Icon name="receipt" size="1.125rem" /> Ai un bon digital? Încarcă-l (PDF sau poză) <Icon name="next" size="1rem" /></Link>}
      <div aria-live="polite">{msg && <div className={msg.ok ? 'tip ok' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div>}</div>
    </form>
  );
}
