import { describe, it, expect } from 'vitest';
import { AISLES, UNITS, type Aisle } from '../../src/domain/types';
import { CATALOG } from '../../src/data/catalog';
import { BUILTIN_RECIPES } from '../../src/data/recipes';

const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

const RECIPE_TAGS = ['rapide', 'végétarien', 'enfants', 'four', 'mijoté', 'été', 'hiver', 'monde', 'dessert', 'économique'];

/** Produits frais exotiques rangés en fruits-légumes. */
const EXOTIC_FRESH = [
  'banane plantain', 'manioc', 'gombo', 'igname', 'taro', 'piment antillais', 'christophine', 'fruit à pain',
  'corossol', 'safou', 'aubergine africaine', 'morelle', 'patate douce', 'mangue', 'papaye', 'goyave',
  'fruit de la passion', 'noix de coco', 'gingembre', 'citronnelle',
];

const byName = new Map(CATALOG.map((e) => [e.name, e]));

describe('catalogue', () => {
  it('utilise des rayons et des unités valides', () => {
    for (const e of CATALOG) {
      expect(AISLES, e.name).toContain(e.aisle);
      expect(e.aisle, e.name).not.toBe('autre');
      if (e.unit !== null) expect(UNITS, e.name).toContain(e.unit);
    }
  });

  it('a des noms en minuscules, non vides', () => {
    for (const e of CATALOG) {
      expect(e.name.trim()).toBe(e.name);
      expect(e.name.length).toBeGreaterThan(0);
      expect(e.name).toBe(e.name.toLowerCase());
    }
  });

  it("n'a aucun doublon de nom ou d'alias", () => {
    const seen = new Map<string, string>();
    const dups: string[] = [];
    for (const e of CATALOG) {
      for (const k of [e.name, ...(e.aliases ?? [])]) {
        const key = norm(k);
        const prev = seen.get(key);
        if (prev !== undefined) dups.push(`${k} (${e.name}) / ${prev}`);
        seen.set(key, e.name);
      }
    }
    expect(dups).toEqual([]);
  });

  it('couvre bien les rayons principaux', () => {
    const count = (a: Aisle): number => CATALOG.filter((e) => e.aisle === a).length;
    for (const a of ['fruits-legumes', 'cremerie', 'epicerie-salee', 'epicerie-sucree', 'hygiene', 'entretien'] as const) {
      expect(count(a), a).toBeGreaterThanOrEqual(15);
    }
    for (const a of AISLES.filter((x) => x !== 'autre')) {
      expect(count(a), a).toBeGreaterThan(0);
    }
  });

  it('propose au moins 20 produits du monde et exotiques', () => {
    for (const n of EXOTIC_FRESH) expect(byName.get(n)?.aisle, n).toBe('fruits-legumes');
    const monde = CATALOG.filter((e) => e.aisle === 'monde').length;
    const exotic = CATALOG.filter((e) => EXOTIC_FRESH.includes(e.name)).length;
    expect(monde + exotic).toBeGreaterThanOrEqual(20);
  });
});

describe('recettes intégrées', () => {
  it('ont des ids uniques préfixés r-', () => {
    const ids = BUILTIN_RECIPES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^r-[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('ont des métadonnées cohérentes', () => {
    for (const r of BUILTIN_RECIPES) {
      expect(r.builtin, r.id).toBe(true);
      expect(r.servings, r.id).toBe(4);
      expect(r.minutes, r.id).toBeGreaterThan(0);
      expect(r.ingredients.length, r.id).toBeGreaterThan(0);
      for (const t of r.tags) expect(RECIPE_TAGS, `${r.id}: ${t}`).toContain(t);
    }
  });

  it('utilisent des ingrédients du catalogue, au même rayon', () => {
    for (const r of BUILTIN_RECIPES) {
      for (const ing of r.ingredients) {
        const entry = byName.get(ing.name);
        expect(entry, `${r.id}: ${ing.name}`).toBeDefined();
        expect(ing.aisle, `${r.id}: ${ing.name}`).toBe(entry?.aisle);
      }
    }
  });

  it('ont des quantités positives et des unités valides', () => {
    for (const r of BUILTIN_RECIPES) {
      for (const ing of r.ingredients) {
        if (ing.quantity === null) continue;
        expect(ing.quantity.amount, `${r.id}: ${ing.name}`).toBeGreaterThan(0);
        expect(UNITS, `${r.id}: ${ing.name}`).toContain(ing.quantity.unit);
      }
    }
  });

  it("n'ont pas d'ingrédient en double dans une même recette", () => {
    for (const r of BUILTIN_RECIPES) {
      const names = r.ingredients.map((i) => i.name);
      expect(new Set(names).size, r.id).toBe(names.length);
    }
  });
});
