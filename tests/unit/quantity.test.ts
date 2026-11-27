import { describe, expect, it } from 'vitest';
import { add, compatible, formatQuantity, roundNice, scale, simplify } from '../../src/domain/quantity';

describe('quantités', () => {
  it('additionne dans la même dimension', () => {
    expect(add({ amount: 500, unit: 'g' }, { amount: 1, unit: 'kg' })).toEqual({ amount: 1.5, unit: 'kg' });
    expect(add({ amount: 20, unit: 'cl' }, { amount: 30, unit: 'cl' })).toEqual({ amount: 50, unit: 'cl' });
    expect(add({ amount: 2, unit: 'pièce' }, { amount: 3, unit: 'pièce' })).toEqual({ amount: 5, unit: 'pièce' });
    expect(add({ amount: 1, unit: 'l' }, { amount: 50, unit: 'cl' })).toEqual({ amount: 1.5, unit: 'l' });
  });
  it('refuse les unités incompatibles', () => {
    expect(compatible({ amount: 1, unit: 'kg' }, { amount: 1, unit: 'l' })).toBe(false);
    expect(compatible({ amount: 1, unit: 'paquet' }, { amount: 1, unit: 'g' })).toBe(false);
    expect(() => add({ amount: 1, unit: 'kg' }, { amount: 1, unit: 'pièce' })).toThrow();
  });
  it('simplifie vers une unité lisible', () => {
    expect(simplify({ amount: 1500, unit: 'g' })).toEqual({ amount: 1.5, unit: 'kg' });
    expect(simplify({ amount: 0.2, unit: 'l' })).toEqual({ amount: 20, unit: 'cl' });
    expect(simplify({ amount: 15, unit: 'ml' })).toEqual({ amount: 15, unit: 'ml' });
    expect(simplify({ amount: 0.25, unit: 'kg' })).toEqual({ amount: 250, unit: 'g' });
  });
  it('met à l’échelle en arrondissant les pièces vers le haut', () => {
    expect(scale({ amount: 3, unit: 'pièce' }, 6 / 4)).toEqual({ amount: 5, unit: 'pièce' });
    expect(scale({ amount: 1, unit: 'pièce' }, 0.5)).toEqual({ amount: 0.5, unit: 'pièce' });
    expect(scale({ amount: 400, unit: 'g' }, 1.5)).toEqual({ amount: 600, unit: 'g' });
    expect(scale({ amount: 800, unit: 'g' }, 2)).toEqual({ amount: 1.6, unit: 'kg' });
  });
  it('arrondit joliment', () => {
    expect(roundNice(1.3333)).toBe(1.35);
    expect(roundNice(12.4)).toBe(12.5);
    expect(roundNice(333)).toBe(330);
  });
  it('formate en français', () => {
    expect(formatQuantity(null)).toBe('');
    expect(formatQuantity({ amount: 3, unit: 'pièce' })).toBe('3');
    expect(formatQuantity({ amount: 1.5, unit: 'kg' })).toBe('1,5 kg');
    expect(formatQuantity({ amount: 2, unit: 'paquet' })).toBe('2 paquets');
    expect(formatQuantity({ amount: 1, unit: 'paquet' })).toBe('1 paquet');
  });
});
