import { describe, expect, it } from 'vitest';
import type { MealPlan, Recipe } from '../../src/domain/types';
import { autoFill, planIngredients } from '../../src/domain/menu';
import { dateOfDay, dayOf, isoDate, mondayOf, relativeDay } from '../../src/domain/dates';
import { DAY, T0 } from './helpers';

const pates: Recipe = {
  id: 'r-pates', name: 'Pâtes', emoji: '🍝', servings: 4, minutes: 15, tags: ['rapide'], builtin: true,
  ingredients: [
    { name: 'pâtes', quantity: { amount: 500, unit: 'g' }, aisle: 'epicerie-salee' },
    { name: 'oignon', quantity: { amount: 1, unit: 'pièce' }, aisle: 'fruits-legumes' },
    { name: 'sel', quantity: null, aisle: 'epicerie-salee', pantry: true },
  ],
};
const gratin: Recipe = {
  id: 'r-gratin', name: 'Gratin', emoji: '🧀', servings: 6, minutes: 60, tags: ['four'], builtin: true,
  ingredients: [
    { name: 'pâtes', quantity: { amount: 0.75, unit: 'kg' }, aisle: 'epicerie-salee' },
    { name: 'oignons', quantity: { amount: 2, unit: 'pièce' }, aisle: 'fruits-legumes' },
    { name: 'lait', quantity: { amount: 50, unit: 'cl' }, aisle: 'cremerie' },
    { name: 'sel', quantity: null, aisle: 'epicerie-salee', pantry: true },
  ],
};
const dessert: Recipe = { id: 'r-crepes', name: 'Crêpes', emoji: '🥞', servings: 4, minutes: 30, tags: ['dessert'], builtin: true, ingredients: [] };

describe('planIngredients', () => {
  it('agrège et met à l’échelle', () => {
    const plan: MealPlan = {
      weekOf: '2026-11-23',
      meals: [
        { id: 'a', day: 'mardi', meal: 'soir', recipeId: 'r-gratin', servings: 3 },
        { id: 'b', day: 'lundi', meal: 'soir', recipeId: 'r-pates', servings: 8 },
        { id: 'c', day: 'mercredi', meal: 'soir', recipeId: 'inconnue', servings: 4 },
      ],
    };
    const lines = planIngredients(plan, [pates, gratin]);
    const byKey = Object.fromEntries(lines.map((l) => [l.key, l]));
    expect(byKey['pate']?.quantity).toEqual({ amount: 1.4, unit: 'kg' }); // 1 kg + 375 g → 1,375 → 1,4
    expect(byKey['oignon']?.quantity).toEqual({ amount: 3, unit: 'pièce' }); // 2 + 1
    expect(byKey['oignon']?.recipes).toEqual(['r-pates', 'r-gratin']);
    expect(byKey['lait']?.quantity).toEqual({ amount: 25, unit: 'cl' });
    expect(byKey['sel']).toMatchObject({ pantry: true, quantity: null });
  });

  it('renvoie une liste vide sans repas', () => {
    expect(planIngredients({ weekOf: '2026-11-23', meals: [] }, [pates])).toEqual([]);
  });
});

describe('autoFill', () => {
  it('remplit les créneaux libres sans dessert ni doublon tant que possible', () => {
    const recipes = [pates, gratin, dessert, { ...pates, id: 'r-3' }, { ...pates, id: 'r-4' }];
    const plan: MealPlan = { weekOf: '2026-11-23', meals: [{ id: 'x', day: 'lundi', meal: 'soir', recipeId: 'r-pates', servings: 4 }] };
    const out = autoFill(plan, recipes, 42, 4, ['soir']);
    expect(out).toHaveLength(6);
    expect(out.every((m) => m.recipeId !== 'r-crepes')).toBe(true);
    expect(new Set(out.slice(0, 3).map((m) => m.recipeId)).size).toBe(3);
    expect(autoFill(plan, recipes, 42, 4, ['soir'])).toEqual(out); // déterministe
  });
  it('ne fait rien sans recette', () => {
    expect(autoFill({ weekOf: '', meals: [] }, [dessert], 1, 4)).toEqual([]);
  });
});

describe('dates', () => {
  it('trouve le lundi', () => {
    expect(mondayOf(new Date(2026, 10, 27))).toBe('2026-11-23');
    expect(mondayOf(new Date(2026, 10, 29))).toBe('2026-11-23');
    expect(mondayOf(new Date(2026, 10, 30))).toBe('2026-11-30');
  });
  it('convertit jour ↔ date', () => {
    expect(dayOf(new Date(2026, 10, 27))).toBe('vendredi');
    expect(isoDate(dateOfDay('2026-11-23', 'dimanche'))).toBe('2026-11-29');
  });
  it('formate les dates relatives', () => {
    expect(relativeDay(T0, T0)).toBe('aujourd’hui');
    expect(relativeDay(T0 - DAY, T0)).toBe('hier');
    expect(relativeDay(T0 - 3 * DAY, T0)).toBe('il y a 3 jours');
    expect(relativeDay(T0 - 10 * DAY, T0)).toBe('vendredi 13 novembre');
  });
});
