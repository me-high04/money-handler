import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseReceipt, categorizeItem, productKey } from './receipt.js';

const lidl = `
LIDL DISCOUNT S.R.L.
Str. Exemplu nr. 10, Bucuresti
C.I.F.: RO12345678
LAPTE ZUZU 1.5% 1L 8,98 B
2,000 BUC x 4,49
PAINE TOAST 6,49 B
BANANE 3,99 B
SAMPON HEAD&SHOULDERS 400ML 18,99 A
Reducere Lidl Plus -2,00
DETERGENT ARIEL 2,4L 39,99 A
CROISSANT CU CIOCOLATA 2,49 B
SUBTOTAL 80,93
TOTAL LEI 78,93
CARD 78,93
TVA A 19% 9,22
02.12.2026 18:05
`.split('\n');

const kaufland = `
KAUFLAND ROMANIA SCS
Bon fiscal
IAURT GRECESC
3 x 2,99 = 8,97 B
CAFEA BOABE LAVAZZA 1KG
1 x 64,90 = 64,90 B
HARTIE IGIENICA 10 ROLE
1 x 19,49 = 19,49 A
TOTAL 93,36
DATA: 2026-11-30
`.split('\n');

const cats = [
  { id: 'sup', name: 'Supermarket', kind: 'expense' },
  { id: 'ing', name: 'Îngrijire', kind: 'expense' },
  { id: 'casa', name: 'Casă & curățenie', kind: 'expense' },
  { id: 'pat', name: 'Patiserie', kind: 'expense' },
  { id: 'caf', name: 'Cafea', kind: 'expense' },
  { id: 'anim', name: 'Animale', kind: 'expense' },
  { id: 'tut', name: 'Țigări & tutun', kind: 'expense' },
  { id: 'alc', name: 'Alcool', kind: 'expense' },
  { id: 'alcm', name: 'La magazin', kind: 'expense' }
];

describe('alcool pe bon', () => {
  it('berea, vinul, spirtoasele → Alcool › La magazin', () => {
    for (const n of ['NEUMARKT BERE BL 5,2%', 'BERE CIUCAS 0.5L', 'VIN ROSU JIDVEI', 'ROM KRAKEN 0.7L', 'VODKA STALINSKAYA', 'WHISKY JAMESON', 'LICHIOR DE CAFEA', 'SAMPANIE', 'URSUS 6X0.5L'])
      expect(categorizeItem(n, { categories: cats })).toBe('alcm');
  });
  it('dar nu: fără alcool, oțet, esență, vinete', () => {
    for (const n of ['BERE FARA ALCOOL', 'BERGENBIER 0.0%', 'OTET DE VIN', 'ESENTA DE ROM', 'VINETE', 'CIOCOLATA CU ROM'])
      expect(categorizeItem(n, { categories: cats })).toBe('sup');
  });
});

describe('parseReceipt', () => {
  it('Lidl: produse, cantități, reduceri, total, dată', () => {
    const r = parseReceipt(lidl);
    expect(r.store).toBe('Lidl');
    expect(r.date).toBe('2026-12-02');
    expect(r.total).toBe(78.93);
    expect(r.items.map((i) => i.name)).toEqual([
      'LAPTE ZUZU 1.5% 1L', 'PAINE TOAST', 'BANANE', 'SAMPON HEAD&SHOULDERS 400ML', 'DETERGENT ARIEL 2,4L', 'CROISSANT CU CIOCOLATA'
    ]);
    expect(r.items[0]).toMatchObject({ qty: 2, price: 8.98 });
    expect(r.items[3].price).toBe(16.99); // 18,99 − 2,00 reducere
    const sum = r.items.reduce((a, i) => a + i.price, 0);
    expect(Math.round(sum * 100) / 100).toBe(78.93);
  });

  it('Kaufland: nume pe un rând, cantitate × preț pe următorul', () => {
    const r = parseReceipt(kaufland);
    expect(r.store).toBe('Kaufland');
    expect(r.date).toBe('2026-11-30');
    expect(r.total).toBe(93.36);
    expect(r.items).toEqual([
      { name: 'IAURT GRECESC', qty: 3, price: 8.97 },
      { name: 'CAFEA BOABE LAVAZZA 1KG', qty: 1, price: 64.9 },
      { name: 'HARTIE IGIENICA 10 ROLE', qty: 1, price: 19.49 }
    ]);
  });
});

describe('reduceri scrise în feluri diferite (OCR)', () => {
  const sumOf = (txt) => {
    const r = parseReceipt(txt.split('\n'));
    return { names: r.items.map((i) => i.name), prices: r.items.map((i) => i.price) };
  };
  it('liniuță lungă, minus după sumă, minus despărțit', () => {
    expect(sumOf('Lapte 8,98 B\nReducere Lidl Plus – 1,50\nPaine 6,49 B\nDiscount 0,50-\nUnt 9,99 B\nLidl Plus —2,00\nTOTAL 20,96').prices).toEqual([7.48, 5.99, 7.99]);
  });
  it('reducere pe două rânduri sau fără text', () => {
    expect(sumOf('Cafea 22,99 B\nEconomie Lidl Plus\n3,00\nBanane 3,99 B\n-0,50\nTOTAL 23,48').prices).toEqual([19.99, 3.49]);
  });
  it('reducerea cu text nu devine produs', () => {
    expect(sumOf('Iaurt 4,99 B\nPret redus 1,00\nTOTAL 3,99').names).toEqual(['Iaurt']);
  });
});

describe('bon real Lidl Plus (text OCR din PNG)', () => {
  const r = parseReceipt(readFileSync(new URL('./__fixtures__lidl.txt', import.meta.url), 'utf8').split('\n'));
  it('magazin, dată, total corectat prin Subtotal + CARD', () => {
    expect(r.store).toBe('Lidl');
    expect(r.date).toBe('2026-12-02');
    expect(r.total).toBe(105.31); // OCR a citit TOTAL 103,31
  });
  it('toate produsele, fără rânduri de antet, cu reducerile scăzute', () => {
    expect(r.items.map((i) => i.name)).toEqual([
      'Neumarkt Bere bl 5,2%', 'Gustare pentru pisici', 'Gustare pentru pisici', 'Chipsuri sare', 'Chipsuri BBQ',
      'Prosop bucatarie 2st', '20 Qua S Sol', 'Pufuleti cascaval', 'Ceafa de porc fara os', 'Toast clasic',
      'Hummus cu topping SK', 'Orez bob mediu', 'Sacosa maiou'
    ]);
    const by = Object.fromEntries(r.items.map((i) => [i.name, i]));
    expect(by['Neumarkt Bere bl 5,2%'].qty).toBe(3);
    expect(by['Ceafa de porc fara os']).toMatchObject({ qty: 1.339, price: 25.45 }); // 30,66 − 5,21
    expect(by['Orez bob mediu'].price).toBe(4.79); // 6,49 − 1,70
  });
});

describe('bon real Mega Image (poză mică, cu ștampilă COPY)', () => {
  const r = parseReceipt(readFileSync(new URL('./__fixtures__mega.txt', import.meta.url), 'utf8').split('\n'));
  it('produse, cantitate pe rândul următor, coduri de bare ignorate, an din 2 cifre', () => {
    expect(r.items).toEqual([
      { name: 'PEDRO FRUCTE A0G', qty: 1, price: 7.19 },
      { name: 'TEDI MMZ 200%', qty: 4, price: 10.36 }
    ]);
    expect(r.total).toBe(17.55);
    expect(r.date).toBe('2026-12-02');
  });
  it('cantitatea citită strâmb de OCR („4% 2,53 10,36”) tot ia totalul corect', () => {
    const r2 = parseReceipt(['TEDI MMZ 200ML', '4% 2,53 10,36', '5942289009175', 'TOTAL 10,36']);
    expect(r2.items).toEqual([{ name: 'TEDI MMZ 200ML', qty: 4, price: 10.36 }]);
  });
});

describe('corecție automată când OCR greșește o cifră', () => {
  it('7,19 citit 1,19 se corectează din total', () => {
    const r = parseReceipt(['PEDRO FRUCTE 80G 1,19', 'TEDI MMZ 200ML', '4 X 2,59 10,36', 'TOTAL 17,55']);
    expect(r.items[0]).toMatchObject({ price: 7.19, corrected: true });
  });
  it('nu ghicește când sunt mai multe variante posibile', () => {
    const r = parseReceipt(['A 1,11 B', 'B 1,11 B', 'TOTAL 8,22']);
    expect(r.items.map((i) => i.price)).toEqual([1.11, 1.11]);
  });
});

describe('categorizeItem', () => {
  const c = (n, rules) => categorizeItem(n, { categories: cats, rules });
  it('pune produsele pe categorii', () => {
    expect(c('LAPTE ZUZU 1.5% 1L')).toBe('sup');
    expect(c('SAMPON HEAD&SHOULDERS 400ML')).toBe('ing');
    expect(c('DETERGENT ARIEL 2,4L')).toBe('casa');
    expect(c('HARTIE IGIENICA 10 ROLE')).toBe('casa');
    expect(c('CROISSANT CU CIOCOLATA')).toBe('pat');
    expect(c('CAFEA BOABE LAVAZZA 1KG')).toBe('caf');
    expect(c('Gustare pentru pisici')).toBe('anim');
    expect(c('Prosop bucatarie 2st')).toBe('casa');
    expect(c('Sacosa maiou')).toBe('casa');
    expect(c('KENT NANOTEK 20')).toBe('tut');
    expect(c('HEETS AMBER')).toBe('tut');
    expect(c('Tutun Pueblo 30g')).toBe('tut');
  });
  it('corecturile învățate au prioritate', () => {
    expect(c('BANANE', [{ keyword: productKey('BANANE'), category_id: 'pat' }])).toBe('pat');
    expect(productKey('LAPTE ZUZU 1.5% 1L')).toBe('lapte zuzu');
  });
});

describe('bon Lidl Plus cu cantități citite greșit (2,000 → 2,800) și reduceri', () => {
  const lines = readFileSync(new URL('./__fixtures__lidl2.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
  const r = parseReceipt(lines);
  it('prețul tipărit câștigă, antetul „Lei” nu e produs, totalul iese exact', () => {
    expect(r.items.map((i) => i.name)).not.toContain('Lei');
    expect(r.items.length).toBe(10);
    expect(Math.round(r.items.reduce((a, i) => a + i.price, 0) * 100) / 100).toBe(89.63);
    expect(r.total).toBe(89.63);
  });
  it('reducerile Lidl Plus se scad și cantitatea se reface', () => {
    const by = Object.fromEntries(r.items.map((i) => [i.name, i]));
    expect(by['Servetele cosmetice'].price).toBe(4.49);
    expect(by['Cascaval Dalia'].price).toBe(17.98);
    expect(by['Cascaval Dalia'].qty).toBe(2);
    expect(by['Balsam rufe premium'].qty).toBe(2);
    expect(by['Ardei gras rosu'].price).toBe(3.15);
  });
  it('„Cârnați de bere” e mâncare, nu alcool', () => {
    expect(categorizeItem('Carnati de bere', { categories: cats })).toBe('sup');
    expect(categorizeItem('Bere Ciucas 0,5L', { categories: cats })).toBe('alcm');
  });
});
