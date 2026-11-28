import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/data/catalog';
import { autocomplete, buildIndex, resolveAisle } from '../../src/domain/aisles';

const index = buildIndex(CATALOG);

describe('resolveAisle', () => {
  it.each([
    ['Pommes', 'fruits-legumes'],
    ['pomme de terre', 'fruits-legumes'],
    ['lait demi-écrémé', 'cremerie'],
    ['papier toilette', 'hygiene'],
    ['banane plantain', 'fruits-legumes'],
    ['yaourt à la fraise', 'cremerie'],
    ['truc inconnu', 'autre'],
  ])('%s → %s', (name, aisle) => {
    expect(resolveAisle(name, {}, index).aisle).toBe(aisle);
  });

  it('traduit les alias en nom canonique', () => {
    const r = resolveAisle('pq', {}, index);
    expect(r.aisle).toBe('hygiene');
    expect(r.canonical).toBe('papier toilette');
  });

  it('garde le mot du foyer quand ce n’est pas une abréviation', () => {
    expect(resolveAisle('sopalin', {}, index).canonical).toBeNull();
  });

  it('préfère le choix mémorisé du foyer', () => {
    expect(resolveAisle('Pommes', { pomme: { name: 'Pommes', aisle: 'autre', unit: null } }, index).aisle).toBe('autre');
  });
});

describe('autocomplete', () => {
  it('propose par préfixe, mémoire d’abord', () => {
    const r = autocomplete('yao', { 'yaourt grec maison': { name: 'Yaourt grec maison', aisle: 'cremerie', unit: null } }, index);
    expect(r[0]?.name).toBe('Yaourt grec maison');
    expect(r.length).toBeGreaterThan(1);
    expect(r.every((x) => x.name.toLowerCase().includes('yao'))).toBe(true);
  });
  it('rien sous deux lettres', () => {
    expect(autocomplete('y', {}, index)).toEqual([]);
  });
  it('insensible aux accents', () => {
    expect(autocomplete('creme', {}, index).some((x) => x.name.startsWith('crème'))).toBe(true);
  });
});
