import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useData, useLoad } from '../context.jsx';
import { lei } from '../lib/format.js';
import { daysLeftInWeek, familyOf, householdChallengeOption, weekEnd, weekStart } from '../lib/engage.js';
import { useFeedback } from './Feedback.jsx';
import { celebrate } from './Burst.jsx';

const EMOJI = ['👍', '😅', '🍕', '💸', '❤️'];

// Reacții pe o cheltuială comună: fiecare pune un emoji, celălalt îl vede
export function Reactions({ tx, mine, all, nameOf, onChange }) {
  const fb = useFeedback();
  const [open, setOpen] = useState(false);
  const others = all.filter((r) => r.transaction_id === tx.id);
  const my = others.find((r) => r.user_id === mine)?.emoji;
  const set = async (e) => {
    try { await api.react(tx.id, my === e ? null : e); setOpen(false); onChange(); if (my !== e) celebrate({ text: e, color: 'transparent' }); }
    catch (er) { fb.err(er); }
  };
  return (
    <span className="react">
      {others.map((r) => <span key={r.user_id} className="react-pill" title={nameOf(r.user_id)}>{r.emoji}</span>)}
      <button type="button" className="react-add" aria-label="Pune o reacție" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{my ? '↺' : '＋'}</button>
      {open && (
        <span className="react-pick fold-in" role="group" aria-label="Alege reacția">
          {EMOJI.map((e) => <button key={e} type="button" aria-pressed={my === e} onClick={() => set(e)}>{e}</button>)}
        </span>
      )}
    </span>
  );
}

// Provocarea comună a săptămânii (ex. „Supermarket sub 400 lei împreună”)
export function HouseholdChallenge({ household, sharedIds, nameOf, colorOf }) {
  const fb = useFeedback();
  const { categories, byId } = useData();
  const week = weekStart();
  const [v, setV] = useState(0);
  const from = weekStart(new Date(), -4);
  const data = useLoad(() => Promise.all([api.householdChallenge(week), api.sharedTransactionsRange ? api.sharedTransactionsRange(from, weekEnd(week), sharedIds) : Promise.resolve([])]), [v, sharedIds.join(',')]);
  const [ch, txs] = data.data || [null, []];
  const opt = useMemo(() => (txs ? householdChallengeOption(txs, sharedIds, byId) : null), [txs, sharedIds, byId]);
  if (!data.data) return null;
  if (!ch && !opt) return null;
  if (!ch) {
    const start = async () => {
      try { await api.saveHouseholdChallenge({ household_id: household.id, week_start: week, ...opt }); setV((x) => x + 1); celebrate({ text: 'Provocare comună pornită 🤝' }); }
      catch (e) { fb.err(e); }
    };
    return (
      <section className="card stack chal" style={{ gap: 8 }}>
        <h2 className="sec-title">🤝 Provocare comună</h2>
        <b>{opt.title}</b>
        <div className="small muted">De obicei cheltuiți împreună ~{lei(opt.baseline)} pe săptămână aici. O vedeți amândoi.</div>
        <button type="button" className="btn sm blue" style={{ alignSelf: 'flex-start' }} onClick={start}>Pornim</button>
      </section>
    );
  }
  const fam = ch.category_id ? familyOf(ch.category_id, categories) : null;
  const inWeek = txs.filter((t) => t.type === 'expense' && t.occurred_on >= week && t.occurred_on <= weekEnd(week) && (!fam || fam.has(t.category_id)));
  const spent = inWeek.reduce((a, t) => a + Number(t.amount), 0);
  const byPerson = household.members.map((m) => ({ ...m, total: inWeek.filter((t) => t.user_id === m.user_id).reduce((a, t) => a + Number(t.amount), 0) }));
  const over = spent > Number(ch.target);
  return (
    <section className="card stack chal" style={{ gap: 8 }}>
      <div className="sec-head"><h2 className="sec-title">🤝 Provocare comună</h2><span className="small muted">{daysLeftInWeek()} zile rămase</span></div>
      <b>{ch.title}</b>
      <div className="bar" aria-hidden="true" style={{ display: 'flex' }}>
        {byPerson.map((p) => <div key={p.user_id} style={{ width: `${Math.min(100, (p.total / Number(ch.target)) * 100)}%`, background: colorOf(p.user_id), borderRadius: 0 }} />)}
      </div>
      <div className="small" style={{ color: over ? 'var(--danger)' : undefined }}>{over ? `Ați trecut de limită: ${lei(spent)} din ${lei(ch.target)}.` : `${lei(spent)} din ${lei(ch.target)} · mai aveți ${lei(Number(ch.target) - spent)}`}</div>
      <div className="small muted">{byPerson.map((p) => `${nameOf(p.user_id)}: ${lei(p.total)}`).join(' · ')}</div>
    </section>
  );
}
