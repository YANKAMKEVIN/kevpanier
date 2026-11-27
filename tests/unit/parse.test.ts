import { describe, expect, it } from 'vitest';
import { parseEntry } from '../../src/domain/parse';

describe('parseEntry', () => {
  it.each([
    ['pommes', 'pommes', null],
    ['2 kg pommes', 'pommes', { amount: 2, unit: 'kg' }],
    ['2kg de pommes', 'pommes', { amount: 2, unit: 'kg' }],
    ['pommes 2 kg', 'pommes', { amount: 2, unit: 'kg' }],
    ['6 œufs', 'œufs', { amount: 6, unit: 'pièce' }],
    ['lait x2', 'lait', { amount: 2, unit: 'pièce' }],
    ['3x yaourts', 'yaourts', { amount: 3, unit: 'pièce' }],
    ['3 paquets de pâtes', 'pâtes', { amount: 3, unit: 'paquet' }],
    ['1,5 l de lait', 'lait', { amount: 1.5, unit: 'l' }],
    ['une baguette', 'baguette', { amount: 1, unit: 'pièce' }],
    ['deux avocats', 'avocats', { amount: 2, unit: 'pièce' }],
    ['½ pastèque', 'pastèque', { amount: 0.5, unit: 'pièce' }],
    ['250 g de beurre', 'beurre', { amount: 250, unit: 'g' }],
    ["200 g d'emmental", 'emmental', { amount: 200, unit: 'g' }],
    ['lait 2', 'lait', { amount: 2, unit: 'pièce' }],
    ['7up', '7up', null],
    ['2', '2', null],
  ])('« %s »', (raw, name, quantity) => {
    const r = parseEntry(raw);
    expect(r.name).toBe(name);
    expect(r.quantity).toEqual(quantity);
  });

  it('repère les urgences', () => {
    expect(parseEntry('pain !')).toEqual({ name: 'pain', quantity: null, urgent: true });
    expect(parseEntry('2 couches!!').urgent).toBe(true);
  });

  it('ne confond pas un nom contenant un chiffre', () => {
    expect(parseEntry('piles AA x4')).toEqual({ name: 'piles AA', quantity: { amount: 4, unit: 'pièce' }, urgent: false });
  });

  it('ne garde pas « deux » final comme quantité', () => {
    expect(parseEntry('pain deux').name).toBe('pain deux');
  });
});
