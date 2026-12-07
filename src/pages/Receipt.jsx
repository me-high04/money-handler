import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Info from '../components/Info.jsx';
import { useFeedback, humanError, useUnsavedWarning } from '../components/Feedback.jsx';
import { TopBar } from '../components/Layout.jsx';
import CategoryPicker from '../components/CategoryPicker.jsx';
import { useData } from '../context.jsx';
import { api } from '../lib/api.js';
import { extractPdfLines, extractImageLines, parseReceipt, categorizeItem, productKey, matchShopping } from '../lib/receipt.js';
import { today } from '../lib/dates.js';
import { lei } from '../lib/format.js';
import { catColors } from '../lib/colors.js';

const round2 = (n) => Math.round(n * 100) / 100;
const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();

export default function Receipt() {
  const { categories, rules, label, top, refresh, reloadRefs } = useData();
  const [bon, setBon] = useState(null); // { store, date, total, items: [{ name, qty, price, categoryId, changed }] }
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [msg, setMsg] = useState(null);
  const [picking, setPicking] = useState(null); // index produs
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const fileRef = useRef(null);
  const fb = useFeedback();
  const navigate = useNavigate();
  useUnsavedWarning(Boolean(bon));

  const load = (parsed) => {
    if (!parsed.items.length) {
      setMsg({ ok: false, text: 'N‑am găsit produse pe bon. Încearcă PDF-ul în loc de poză, sau lipește textul bonului. Dacă tot nu merge, trimite-i lui Claude bonul ca să adaptăm citirea.' });
      return;
    }
    setBon({
      store: parsed.store || '',
      date: parsed.date || today(),
      total: parsed.total,
      items: parsed.items.map((it) => ({ ...it, categoryId: categorizeItem(it.name, { categories, rules }), changed: false }))
    });
    setMsg(null);
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    await readFile(f);
    e.target.value = '';
  };
  // bonuri trimise din Lidl Plus prin scurtătura de pe iPhone (așteaptă pe server până le citești)
  const [pending, setPending] = useState([]);
  const pendingId = useRef(null);
  const loadPending = async () => { try { setPending(await api.pendingReceipts()); } catch { /* opțional */ } };
  useEffect(() => { loadPending(); }, []);
  const openPending = async (p) => {
    setBusy(true); setMsg(null);
    try {
      const r = await api.pendingReceiptData(p.id);
      const bin = atob(r.data); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      pendingId.current = p.id;
      await readFile(new File([bytes], r.name || (r.mime === 'application/pdf' ? 'bon.pdf' : 'bon.png'), { type: r.mime }));
    } catch (err) { setBusy(false); setMsg({ ok: false, text: humanError(err) }); }
  };
  useEffect(() => {
    if (!categories.length || bon || busy) return;
    if (new URLSearchParams(window.location.search).get('pending') && pending.length) { window.history.replaceState(null, '', '/bon'); openPending(pending[0]); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.length, pending.length]);
  const dropPending = async (p) => { try { await api.deletePendingReceipt(p.id); loadPending(); } catch (e) { fb.err(e); } };

  // bon primit prin „Distribuie” din altă aplicație (vezi public/share-target.js)
  useEffect(() => {
    if (!categories.length) return; // așteaptă categoriile, ca produsele să fie puse unde trebuie
    const q = new URLSearchParams(window.location.search).get('shared');
    if (q == null) return;
    window.history.replaceState(null, '', '/bon');
    if (q === '0') { setMsg({ ok: false, text: 'N‑am primit bonul. Deschide aplicația o dată, apoi încearcă din nou „Distribuie” → Money Handler.' }); return; }
    (async () => {
      try {
        const cache = await caches.open('shared-receipt');
        const res = await cache.match('/shared-receipt-file');
        if (!res) { setMsg({ ok: false, text: 'N‑am găsit bonul trimis. Încearcă din nou.' }); return; }
        const blob = await res.blob();
        const name = decodeURIComponent(res.headers.get('x-file-name') || 'bon');
        await cache.delete('/shared-receipt-file');
        await readFile(new File([blob], name, { type: blob.type }));
      } catch (err) { setMsg({ ok: false, text: humanError(err) }); }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.length]);
  const readFile = async (f) => {
    setBusy(true); setMsg(null);
    try {
      const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
      const lines = isPdf ? await extractPdfLines(f) : await extractImageLines(f, setProgress);
      load(parseReceipt(lines));
    }
    catch (err) { setMsg({ ok: false, text: `Nu am putut citi fișierul. Verifică să fie PDF, PNG sau JPG. (${humanError(err)})` }); }
    finally { setBusy(false); setProgress(null); }
  };

  const sum = bon ? round2(bon.items.reduce((a, i) => a + Number(i.price || 0), 0)) : 0;
  const diff = bon?.total != null ? round2(bon.total - sum) : 0;
  const sgrLikely = bon && diff > 0 && Math.abs(diff / 0.5 - Math.round(diff / 0.5)) < 0.001 &&
    bon.items.some((i) => /\b(bere|apa|suc|cola|pepsi|fanta|sprite|vin|energizant|redbull|doza|sticla)\b/i.test(i.name));

  const groups = useMemo(() => {
    if (!bon) return [];
    const m = new Map();
    for (const it of bon.items) {
      const g = m.get(it.categoryId) || { categoryId: it.categoryId, total: 0, names: [] };
      g.total = round2(g.total + Number(it.price || 0));
      g.names.push(cap(it.name));
      m.set(it.categoryId, g);
    }
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [bon]);

  const setItem = (i, patch) => setBon((b) => ({ ...b, items: b.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }));
  const removeItem = (i) => setBon((b) => ({ ...b, items: b.items.filter((_, k) => k !== i) }));
  const addDiff = () => {
    const sup = categories.find((c) => c.name === 'Supermarket')?.id || null;
    setBon((b) => ({ ...b, items: [...b.items, { name: 'Diferență față de totalul bonului', qty: 1, price: diff, categoryId: sup, changed: false }] }));
  };

  const savingRef = useRef(false);
  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setBusy(true); setMsg(null);
    try {
      for (const it of bon.items.filter((x) => x.changed && x.categoryId)) {
        const k = productKey(it.name);
        if (k) await api.learn(k, it.categoryId);
      }
      const store = bon.store.trim() || 'Bon';
      for (const g of groups) {
        if (!(g.total > 0)) continue;
        const names = g.names.join(', ');
        await api.addTransaction({
          type: 'expense',
          amount: g.total,
          category_id: g.categoryId,
          note: `${store}: ${names.length > 120 ? names.slice(0, 117) + '…' : names}`,
          raw_text: `bon ${store} ${bon.date}`,
          occurred_on: bon.date || today(),
          source: 'receipt'
        });
      }
      // plata Apple Pay cu același total e același cumpărături: o înlocuim cu bonul (fără dublură)
      let replaced = null;
      try {
        const tot = bon.total ?? sum;
        const hits = await api.findApplePayFor(bon.date || today(), tot);
        if (hits.length === 1) { await api.deleteTransaction(hits[0].id); replaced = hits[0]; }
      } catch { /* opțional */ }
      if (pendingId.current) { try { await api.deletePendingReceipt(pendingId.current); } catch { /* nimic */ } pendingId.current = null; loadPending(); }
      // bifează din lista de cumpărături comună ce era pe bon
      try {
        const hh = await api.household();
        if (hh) {
          const open = (await api.shopping()).filter((i) => !i.done);
          const hit = matchShopping(open, bon.items.map((i) => i.name));
          for (const i of hit) await api.setShoppingDone(i.id, true);
          if (hit.length) setTimeout(() => fb.info(`Am bifat din lista comună: ${hit.map((i) => i.text).join(', ')}.`), 400);
        }
      } catch { /* lista e un bonus; bonul s‑a salvat oricum */ }
      fb.ok(`Bon salvat: ${lei(sum)} în ${groups.length} ${groups.length === 1 ? 'categorie' : 'categorii'}.${replaced ? ` A înlocuit plata Apple Pay „${replaced.note}”.` : ''}`, { ms: 6000, action: { label: 'Vezi', run: () => navigate('/tranzactii') } });
      setBon(null);
      refresh();
      reloadRefs();
    } catch (err) {
      setMsg({ ok: false, text: humanError(err) });
    } finally { savingRef.current = false; setBusy(false); }
  };

  return (
    <>
      <TopBar title="Bon digital" back="/" hello="Încarci bonul, eu pun fiecare produs la categoria lui." />

      {!bon && pending.length > 0 && (
        <section className="card stack" aria-labelledby="h-pend">
          <h2 id="h-pend" className="sec-title"><Icon name="receipt" /> Bonuri primite de pe iPhone</h2>
          {pending.map((p) => (
            <div key={p.id} className="setrow">
              <span style={{ flex: '1 1 10rem', minWidth: 0 }}><b>{p.name || 'Bon'}</b> <span className="small muted">{new Date(p.created_at).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></span>
              <button type="button" className="btn sm blue" disabled={busy} onClick={() => openPending(p)}>Citește</button>
              <button type="button" className="iconbtn" aria-label="Șterge bonul primit" onClick={() => dropPending(p)}><Icon name="trash" size="1rem" /></button>
            </div>
          ))}
        </section>
      )}
      {!bon && (
        <section className="card stack">
          <input ref={fileRef} type="file" accept="application/pdf,.pdf,image/png,image/jpeg,image/webp" onChange={onFile} style={{ display: 'none' }} />
          <button type="button" className="dashed" style={{ minHeight: '7.5rem', fontSize: '1.0625rem' }} disabled={busy} onClick={() => fileRef.current?.click()}>
            {busy ? <span className="stack" style={{ gap: 8, alignItems: 'center', width: '100%' }}>Citesc bonul…{progress != null ? ` ${progress}%` : ''}<span className="progress" aria-hidden="true"><span style={{ transform: `scaleX(${(progress ?? 15) / 100})` }} /></span></span>
              : <><Icon name="receipt" size="1.75rem" /> Încarcă bonul (PDF sau poză)</>}
          </button>
          <div className="small muted share-hint"><Icon name="share" size="1rem" /><span>Mai repede: în Lidl Plus deschide bonul → <b>Distribuie</b> → <b>Money Handler</b>. (Pe Android, cu aplicația instalată pe ecranul principal.)</span></div>
          <div className="small muted">Bonul rămâne la tine în telefon: îl citesc direct aici, nu‑l trimit nicăieri. În aplicație se salvează doar sumele pe categorii.</div>
          {!pasting && <button type="button" className="chip" style={{ alignSelf: 'flex-start' }} onClick={() => setPasting(true)}>Am bonul ca text (din email)</button>}
          {pasting && (
            <div className="stack" style={{ gap: 8 }}>
              <label className="lbl">Lipește textul bonului
                <textarea className="input" style={{ fontFamily: 'ui-monospace, monospace', fontSize: '1rem' }} value={pasted} onChange={(e) => setPasted(e.target.value)} />
              </label>
              <button type="button" className="btn blue sm" disabled={!pasted.trim()} onClick={() => load(parseReceipt(pasted.split('\n')))}>Citește</button>
            </div>
          )}
        </section>
      )}

      {msg && <div className={msg.ok ? 'tip ok' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div>}

      {bon && (
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <section className="card grow stack">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <label className="lbl" style={{ flex: '2 1 160px' }}>Magazin<input className="input" value={bon.store} placeholder="ex. Lidl" onChange={(e) => setBon({ ...bon, store: e.target.value })} /></label>
              <label className="lbl" style={{ flex: '1 1 140px' }}>Data<input className="input" type="date" value={bon.date} onChange={(e) => setBon({ ...bon, date: e.target.value })} /></label>
            </div>
            <div className="small muted">{bon.items.length} produse · apasă pe categorie ca s‑o schimbi (o țin minte pentru data viitoare)</div>
            <div>
              {bon.items.map((it, i) => {
                const tc = top(it.categoryId);
                const col = tc ? catColors(tc.name, tc.kind) : { bg: '#FFF4E6', fg: '#8A3B00' };
                return (
                  <div key={i} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                        <div className="ellipsis" style={{ fontWeight: 700, fontSize: '0.875rem' }}>{it.corrected && <span className="tag warn" style={{ marginRight: 6 }} title="Preț citit greșit din imagine, corectat după totalul bonului">corectat</span>}{cap(it.name)}{it.qty !== 1 ? (Number.isInteger(it.qty) ? ` · ${it.qty} buc` : ` · ${String(it.qty).replace('.', ',')} kg`) : ''}</div>
                        <button type="button" className="chip" style={{ minHeight: '1.875rem', marginTop: 4, background: col.bg, color: col.fg, maxWidth: '100%' }} onClick={() => setPicking(picking === i ? null : i)}>
                          <span className="ellipsis" style={{ display: 'block' }}>{label(it.categoryId)} ▾</span>
                        </button>
                      </div>
                      <b className="nowrap">{lei(it.price)}</b>
                      <button type="button" className="iconbtn" aria-label={`Scoate ${it.name} de pe listă`} style={{ background: 'var(--bg)' }} onClick={() => removeItem(i)}><Icon name="x" size="1rem" /></button>
                    </div>
                    {picking === i && (
                      <div style={{ paddingTop: 10 }}>
                        <CategoryPicker kind="expense" onPick={(c) => { setItem(i, { categoryId: c.id, changed: true }); setPicking(null); }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="side stack" style={{ gap: 16 }}>
            <section className="hero" style={{ gap: 6, padding: 24 }}>
              <div className="label">Total produse</div>
              <div className="money" style={{ fontSize: '2.125rem', fontWeight: 700 }}>{lei(sum)}</div>
              {bon.total != null && <div className="label">Pe bon: {lei(bon.total)}</div>}
            </section>
            {bon.total != null && Math.abs(diff) >= 0.05 && (
              <div className="tip warn">
                Produsele adunate dau cu {lei(Math.abs(diff))} {diff > 0 ? 'mai puțin' : 'mai mult'} decât totalul de pe bon.
                {diff > 0 && sgrLikely && <> Probabil e garanția SGR pentru sticle/doze <Info term="sgr" /></>}
                {diff > 0 && <> <button type="button" className="chip" style={{ marginTop: 8 }} onClick={addDiff}>Adaug diferența la Supermarket</button></>}
              </div>
            )}
            <section className="card stack" style={{ gap: 10 }}>
              <h2 style={{ fontSize: '1rem' }}>Se salvează așa · {groups.length} {groups.length === 1 ? 'categorie' : 'categorii'}</h2>
              {groups.map((g) => {
                const tc = top(g.categoryId);
                const col = tc ? catColors(tc.name, tc.kind) : { ring: '#F08C00' };
                return (
                  <div key={String(g.categoryId)} className="legend" style={{ justifyContent: 'space-between' }}>
                    <span className="legend" style={{ minWidth: 0 }}><span className="dot" style={{ background: col.ring }} /><span className="ellipsis">{label(g.categoryId)}</span></span>
                    <b className="nowrap">{lei(g.total)}</b>
                  </div>
                );
              })}
              <button type="button" className="btn" disabled={busy || !bon.items.length} onClick={save}>{busy ? 'Salvez…' : 'Salvează bonul'}</button>
              <button type="button" className="btn ghost sm" onClick={async () => { if (await fb.confirm({ title: 'Renunți la bon?', body: `Nu se salvează nimic din cele ${bon.items.length} produse. Poți încărca bonul din nou oricând.`, confirm: 'Renunță la bon', danger: true })) { setBon(null); setMsg(null); } }}>Renunță</button>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
