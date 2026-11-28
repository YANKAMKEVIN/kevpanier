import { describe, expect, it } from 'vitest';
import type { Ingredient, Recipe } from '../../src/domain/types';
import { addDays, allTags, formatMinutes, groupByAisleOrder, ingredientToLine, nextWeekOf, parseIngredientLines, searchRecipes } from '../../src/ui/screens/menu/logic';
import { T0 } from './helpers';

const r = (id: string, name: string, tags: string[], builtin = true, ingredients: Ingredient[] = []): Recipe => ({ id, name, emoji: '🍽️', servings: 4, minutes: 20, tags, ingredients, builtin });

describe('logique de l’écran Menus', () => {
  it('formate les durées', () => {
    expect(formatMinutes(25)).toBe('25 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(95)).toBe('1 h 35');
  });

  it('choisit la semaine suivante', () => {
    const now = new Date(T0); // lundi 23 nov. 2026
    expect(addDays('2026-11-30', 7)).toBe('2026-12-07');
    expect(nextWeekOf('2026-11-23', now)).toBe('2026-11-30');
    expect(nextWeekOf('2026-11-09', now)).toBe('2026-11-23');
    expect(nextWeekOf('2026-11-30', now)).toBe('2026-12-07');
  });

  it('cherche sans accents, par étiquette et par ingrédient, recettes du foyer en tête', () => {
    const list = [r('a', 'Crêpes', ['dessert']), r('b', 'Curry de poulet', ['monde'], true, [{ name: 'poulet', quantity: null, aisle: 'boucherie' }]), r('c', 'Crumble maison', ['dessert'], false)];
    expect(searchRecipes(list, 'CREPE', []).map((x) => x.id)).toEqual(['a']);
    expect(searchRecipes(list, 'poulet', []).map((x) => x.id)).toEqual(['b']);
    expect(searchRecipes(list, '', ['dessert']).map((x) => x.id)).toEqual(['c', 'a']);
    expect(allTags(list)).toEqual(['dessert', 'monde']);
  });

  it('analyse les lignes d’ingrédients et retrouve les originaux', () => {
    const original: Ingredient = { name: 'sucre', quantity: { amount: 2, unit: 'c. à soupe' }, aisle: 'epicerie-sucree', pantry: true };
    const text = `${ingredientToLine(original)}\n- 3 œufs\n\n250 g de farine\n3 œufs`;
    const out = parseIngredientLines(text, () => 'autre', [original]);
    expect(out.map((o) => o.ingredient)).toEqual([
      original,
      { name: 'œufs', quantity: { amount: 3, unit: 'pièce' }, aisle: 'autre' },
      { name: 'farine', quantity: { amount: 250, unit: 'g' }, aisle: 'autre', pantry: true },
    ]);
    const overridden = parseIngredientLines('250 g de farine', () => 'autre', [], { [out[2]?.key ?? '']: false });
    expect(overridden[0]?.ingredient.pantry).toBeUndefined();
    expect(ingredientToLine({ name: 'huile', quantity: { amount: 1, unit: 'bouteille' }, aisle: 'autre' })).toBe("1 bouteille d'huile");
  });

  it('regroupe par rayon dans l’ordre du magasin', () => {
    const groups = groupByAisleOrder([{ aisle: 'cremerie' as const }, { aisle: 'boucherie' as const }, { aisle: 'cremerie' as const }], ['boucherie', 'cremerie']);
    expect(groups.map((g) => [g.aisle, g.entries.map((e) => e.index)])).toEqual([
      ['boucherie', [1]],
      ['cremerie', [0, 2]],
    ]);
  });
});
