import { describe, it, expect } from 'vitest';
import { parseEntry, parseAmount, learnKeyword } from './parser.js';
import { planGoals, freeMonthly, changes } from './recommend.js';

const cats = [
  { id: 'food', name: 'Mâncare', kind: 'expense', parent_id: null, keywords: [] },
  { id: 'coffee', name: 'Cafea', kind: 'expense', parent_id: 'food', keywords: ['cafea', 'coffee', 'starbucks'] },
  { id: 'super', name: 'Supermarket', kind: 'expense', parent_id: 'food', keywords: ['lidl', 'kaufland'] },
  { id: 'deliv', name: 'Livrări', kind: 'expense', parent_id: 'food', keywords: ['glovo', 'bolt food'] },
  { id: 'taxi', name: 'Taxi', kind: 'expense', parent_id: 'tr', keywords: ['bolt', 'uber'] },
  { id: 'sal', name: 'Salariu', kind: 'income', parent_id: null, keywords: ['salariu'] },
  { id: 'tips', name: 'Tips', kind: 'income', parent_id: null, keywords: ['tips', 'tip', 'bacsis', 'bacsisuri'] },
  { id: 'don', name: 'Donații', kind: 'expense', parent_id: null, keywords: ['donatie', 'donatii', 'caritate', 'crucea rosie'] }
];

describe('parseAmount', () => {
  it('reads plain, decimal and thousands', () => {
    expect(parseAmount('45 cafea').value).toBe(45);
    expect(parseAmount('12,5 cafea').value).toBe(12.5);
    expect(parseAmount('1.500 chirie').value).toBe(1500);
    expect(parseAmount('cafea')).toBe(null);
  });
});

describe('parseEntry', () => {
  it('maps keywords to subcategories', () => {
    const r = parseEntry('45 cafea', { categories: cats });
    expect(r).toMatchObject({ type: 'expense', amount: 45, categoryId: 'coffee' });
  });
  it('handles diacritics and inflection', () => {
    expect(parseEntry('cafele 30', { categories: cats }).categoryId).toBe('coffee');
    expect(parseEntry('30 cafeaua de dimineață', { categories: cats }).categoryId).toBe('coffee');
  });
  it('prefers the longer keyword', () => {
    expect(parseEntry('60 bolt food', { categories: cats }).categoryId).toBe('deliv');
    expect(parseEntry('32 bolt', { categories: cats }).categoryId).toBe('taxi');
  });
  it('detects income', () => {
    expect(parseEntry('+5200 salariu', { categories: cats })).toMatchObject({ type: 'income', categoryId: 'sal' });
    expect(parseEntry('salariu 5200', { categories: cats }).type).toBe('income');
    expect(parseEntry('+300 ceva', { categories: cats })).toMatchObject({ type: 'income', categoryId: null });
  });
  it('learned rules win', () => {
    const r = parseEntry('80 piese', { categories: cats, rules: [{ keyword: 'piese', category_id: 'taxi' }] });
    expect(r.categoryId).toBe('taxi');
  });
  it('unknown word stays uncategorized and is learnable', () => {
    const r = parseEntry('80 piese bicicleta', { categories: cats });
    expect(r.categoryId).toBe(null);
    expect(learnKeyword(r.description)).toBe('piese');
  });
  it('understands ieri', () => {
    expect(parseEntry('ieri 20 cafea', { categories: cats }).dateHint).toBe('ieri');
  });
});

describe('tips și donații', () => {
  it('tips e venit, chiar fără +', () => {
    expect(parseEntry('120 tips', { categories: cats })).toMatchObject({ type: 'income', categoryId: 'tips', amount: 120 });
    expect(parseEntry('+85 bacșiș', { categories: cats })).toMatchObject({ type: 'income', categoryId: 'tips' });
  });
  it('donațiile sunt cheltuieli', () => {
    expect(parseEntry('50 donație Crucea Roșie', { categories: cats })).toMatchObject({ type: 'expense', categoryId: 'don' });
    expect(parseEntry('100 donatii', { categories: cats }).categoryId).toBe('don');
  });
});

describe('mâncare pe subcategorii', () => {
  const food = [
    { id: 'man', name: 'Mâncare', kind: 'expense', parent_id: null, keywords: [] },
    { id: 'caf', name: 'Cafea', kind: 'expense', parent_id: 'man', keywords: ['cafea', 'cafele', 'espresso', 'latte', 'flat white', '5 to go'] },
    { id: 'pat', name: 'Patiserie', kind: 'expense', parent_id: 'man', keywords: ['patiserie', 'covrig', 'covrigi', 'croissant', 'placinta'] },
    { id: 'oras', name: 'Mâncat în oraș', kind: 'expense', parent_id: 'man', keywords: ['restaurant', 'fast food', 'kfc', 'mcdonalds', 'shaorma', 'pizza'] },
    { id: 'ies', name: 'Ieșiri în oraș', kind: 'expense', parent_id: 'dis', keywords: ['bar', 'bere', 'club', 'cocktail'] }
  ];
  const cat = (t) => parseEntry(t, { categories: food }).categoryId;
  it('le pune unde trebuie', () => {
    expect(cat('18 cafea')).toBe('caf');
    expect(cat('22 flat white')).toBe('caf');
    expect(cat('15 5 to go')).toBe('caf');
    expect(cat('8 covrigi')).toBe('pat');
    expect(cat('12 patiserie')).toBe('pat');
    expect(cat('120 restaurant')).toBe('oras');
    expect(cat('45 fast food')).toBe('oras');
    expect(cat('38 kfc')).toBe('oras');
    expect(cat('90 bar')).toBe('ies');
    expect(cat('60 bere cu baietii')).toBe('ies');
  });
});

describe('bonus bani și datorii', () => {
  const c2 = [
    { id: 'bonus', name: 'Bonus bani', kind: 'income', parent_id: null, keywords: ['bonus bani', 'bani primiti'] },
    { id: 'bjob', name: 'Bonus job', kind: 'income', parent_id: 'bonus', keywords: ['bonus', 'bonus job', 'prima'] },
    { id: 'brude', name: 'Bonus rude', kind: 'income', parent_id: 'bonus', keywords: ['de la mama', 'bunica', 'parinti', 'primit'] },
    { id: 'extra', name: 'Extra job', kind: 'income', parent_id: 'bonus', keywords: ['extra', 'extra job', 'ture extra'] },
    { id: 'dprim', name: 'Datorii primite', kind: 'income', parent_id: 'bonus', keywords: ['primit inapoi', 'mi a dat inapoi', 'returnat', 'datorie', 'datorii'] },
    { id: 'dtrim', name: 'Datorii trimise', kind: 'expense', parent_id: null, keywords: ['imprumut', 'imprumutat', 'dat inapoi', 'inapoiat', 'datorie', 'datorii'] }
  ];
  const p = (t) => parseEntry(t, { categories: c2 });
  it('venituri: bonus job, rude, extra', () => {
    expect(p('500 bonus')).toMatchObject({ type: 'income', categoryId: 'bjob' });
    expect(p('200 de la mama')).toMatchObject({ type: 'income', categoryId: 'brude' });
    expect(p('300 ture extra')).toMatchObject({ type: 'income', categoryId: 'extra' });
  });
  it('datorii: cu + e primită, fără + e trimisă', () => {
    expect(p('+100 datorie Andrei')).toMatchObject({ type: 'income', categoryId: 'dprim' });
    expect(p('100 mi-a dat inapoi Andrei')).toMatchObject({ type: 'income', categoryId: 'dprim' });
    expect(p('100 datorie Andrei')).toMatchObject({ type: 'expense', categoryId: 'dtrim' });
    expect(p('150 imprumut lui Vlad')).toMatchObject({ type: 'expense', categoryId: 'dtrim' });
    expect(p('80 dat inapoi lui Vlad')).toMatchObject({ type: 'expense', categoryId: 'dtrim' });
  });
});

describe('țigări', () => {
  const t = [{ id: 'tut', name: 'Țigări & tutun', kind: 'expense', parent_id: null, keywords: ['tigari', 'tutun', 'iqos', 'heets', 'kent', 'marlboro', 'vape'] }];
  it('le recunoaște', () => {
    for (const x of ['28 țigări', '30 kent', '27 heets', '45 tutun', '35 marlboro gold']) expect(parseEntry(x, { categories: t }).categoryId).toBe('tut');
  });
});

describe('alcool', () => {
  const a = [
    { id: 'alc', name: 'Alcool', kind: 'expense', parent_id: null, keywords: ['alcool', 'bauturi'] },
    { id: 'alcm', name: 'La magazin', kind: 'expense', parent_id: 'alc', keywords: ['bere', 'beri', 'vin', 'rom', 'vodka', 'neumarkt', 'ciucas', 'whisky'] },
    { id: 'alcb', name: 'La bar', kind: 'expense', parent_id: 'alc', keywords: ['bar', 'la bar', 'pub', 'cocktail', 'bere la bar'] },
    { id: 'ies', name: 'Ieșiri în oraș', kind: 'expense', parent_id: 'dis', keywords: ['club', 'concert'] },
    { id: 'veg', name: 'Supermarket', kind: 'expense', parent_id: null, keywords: ['lidl'] }
  ];
  const c = (x) => parseEntry(x, { categories: a }).categoryId;
  it('de la magazin', () => { for (const x of ['12 bere', '30 neumarkt', '45 vin', '80 vodka', '9 ciucas', '120 whisky']) expect(c(x)).toBe('alcm'); });
  it('la bar', () => { for (const x of ['60 bar', '45 bere la bar', '90 pub', '40 cocktail']) expect(c(x)).toBe('alcb'); });
  it('clubul rămâne la ieșiri; vinetele nu sunt vin', () => { expect(c('100 club')).toBe('ies'); expect(c('12 vinete')).toBe(null); });
});

describe('recommendations', () => {
  const now = new Date(2026, 11, 1); // 1 dec 2026
  it('free monthly averages last 3 closed months without savings', () => {
    const s = [
      // economiile nu mai sunt în „expenses”
      { month: '2026-09-01', income: 5000, expenses: 3500, savings: 500 },
      { month: '2026-10-01', income: 5000, expenses: 3800, savings: 400 },
      { month: '2026-11-01', income: 5200, expenses: 3270, savings: 600 },
      { month: '2026-12-01', income: 5200, expenses: 100, savings: 0 }
    ];
    expect(freeMonthly(s, '2026-12-01')).toBe(Math.round((1500 + 1200 + 1930) / 3));
  });
  it('flags goals that do not fit', () => {
    const goals = [
      { id: 'a', name: 'Audio', target_amount: 2000, saved: 1100, deadline: '2027-03-01', priority: 3 },
      { id: 'l', name: 'Laptop', target_amount: 5000, saved: 600, deadline: '2027-02-01', priority: 3 }
    ];
    const p = planGoals(goals, 1250, now);
    expect(p.l.status).toBe('nu_incape');
    expect(p.l.allocated).toBe(1250);
    expect(p.a.status).toBe('fara_bani');
  });
  it('finds biggest increase', () => {
    const c = changes([{ category: 'Mâncare', total: 820 }], [{ category: 'Mâncare', total: 695 }]);
    expect(c.up.category).toBe('Mâncare');
  });
});
