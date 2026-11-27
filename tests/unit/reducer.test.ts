import { describe, expect, it } from 'vitest';
import { activeList, groupByAisle, mergeQuantity, reducer } from '../../src/domain/reducer';
import { addAction, fresh, run, T0 } from './helpers';

const items = (s: ReturnType<typeof fresh>) => activeList(s).items;

describe('ajout d’articles', () => {
  it('ajoute avec majuscule et clé normalisée', () => {
    const s = run(fresh(), addAction(fresh(), 'pommes', { aisle: 'fruits-legumes' }));
    expect(items(s)).toHaveLength(1);
    expect(items(s)[0]).toMatchObject({ name: 'Pommes', key: 'pomme', aisle: 'fruits-legumes', checked: false });
  });

  it('ignore un nom vide', () => {
    const s0 = fresh();
    expect(run(s0, addAction(s0, '   '))).toBe(s0);
  });

  it('fusionne un doublon en additionnant les quantités', () => {
    const s0 = fresh();
    const s = run(s0, addAction(s0, 'pommes', { quantity: { amount: 500, unit: 'g' } }), addAction(s0, 'Pomme', { quantity: { amount: 1, unit: 'kg' } }));
    expect(items(s)).toHaveLength(1);
    expect(items(s)[0]?.quantity).toEqual({ amount: 1.5, unit: 'kg' });
  });

  it('garde deux lignes si les unités sont inconciliables', () => {
    const s0 = fresh();
    const s = run(s0, addAction(s0, 'lait', { quantity: { amount: 1, unit: 'l' } }), addAction(s0, 'lait', { quantity: { amount: 2, unit: 'bouteille' } }));
    expect(items(s)).toHaveLength(2);
  });

  it('ré-ouvre une ligne cochée au lieu de la dupliquer', () => {
    const s0 = fresh();
    let s = run(s0, addAction(s0, 'pain', { id: 'p1' }));
    s = reducer(s, { type: 'item/toggle', listId: s.activeListId, itemId: 'p1', at: T0 });
    s = run(s, addAction(s, 'pain', { quantity: { amount: 2, unit: 'pièce' } }));
    expect(items(s)).toHaveLength(1);
    expect(items(s)[0]).toMatchObject({ checked: false, quantity: { amount: 2, unit: 'pièce' } });
  });

  it('cumule les recettes d’origine et l’urgence', () => {
    const s0 = fresh();
    const s = run(s0, addAction(s0, 'oignon', { fromRecipe: 'r-a', quantity: { amount: 1, unit: 'pièce' } }), addAction(s0, 'oignon', { fromRecipe: 'r-b', urgent: true, quantity: { amount: 2, unit: 'pièce' } }));
    expect(items(s)[0]).toMatchObject({ fromRecipes: ['r-a', 'r-b'], urgent: true, quantity: { amount: 3, unit: 'pièce' } });
  });

  it('mémorise le rayon choisi', () => {
    const s0 = fresh();
    const s = run(s0, addAction(s0, 'Kinder', { aisle: 'epicerie-sucree' }));
    expect(s.memory['kinder']).toEqual({ name: 'Kinder', aisle: 'epicerie-sucree', unit: null });
  });
});

describe('mergeQuantity', () => {
  it('gère les absences de quantité', () => {
    expect(mergeQuantity(null, null)).toBeNull();
    expect(mergeQuantity({ amount: 1, unit: 'kg' }, null)).toEqual({ amount: 1, unit: 'kg' });
    expect(mergeQuantity(null, { amount: 2, unit: 'pièce' })).toEqual({ amount: 2, unit: 'pièce' });
    expect(mergeQuantity({ amount: 1, unit: 'kg' }, { amount: 1, unit: 'l' })).toBe('incompatible');
  });
});

describe('modification, suppression, annulation', () => {
  it('corrige le rayon et le retient', () => {
    const s0 = fresh();
    let s = run(s0, addAction(s0, 'tofu', { id: 't' }));
    s = reducer(s, { type: 'item/update', listId: s.activeListId, itemId: 't', patch: { aisle: 'traiteur' } });
    expect(items(s)[0]?.aisle).toBe('traiteur');
    expect(s.memory['tofu']?.aisle).toBe('traiteur');
  });

  it('renomme et recalcule la clé', () => {
    const s0 = fresh();
    let s = run(s0, addAction(s0, 'tomate', { id: 't' }));
    s = reducer(s, { type: 'item/update', listId: s.activeListId, itemId: 't', patch: { name: 'tomates cerises' } });
    expect(items(s)[0]).toMatchObject({ name: 'Tomates cerises', key: 'tomate cerise' });
  });

  it('refuse de vider un nom', () => {
    const s0 = fresh();
    let s = run(s0, addAction(s0, 'tomate', { id: 't' }));
    s = reducer(s, { type: 'item/update', listId: s.activeListId, itemId: 't', patch: { name: '  ' } });
    expect(items(s)[0]?.name).toBe('Tomate');
  });

  it('restaure un article supprimé à sa place', () => {
    const s0 = fresh();
    let s = run(s0, addAction(s0, 'a', { id: 'a' }), addAction(s0, 'b', { id: 'b' }), addAction(s0, 'c', { id: 'c' }));
    const removed = items(s)[1]!;
    s = reducer(s, { type: 'item/remove', listId: s.activeListId, itemId: 'b' });
    expect(items(s).map((i) => i.id)).toEqual(['a', 'c']);
    s = reducer(s, { type: 'item/restore', listId: s.activeListId, item: removed, index: 1 });
    expect(items(s).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    // Restaurer deux fois ne duplique pas.
    s = reducer(s, { type: 'item/restore', listId: s.activeListId, item: removed, index: 1 });
    expect(items(s)).toHaveLength(3);
  });
});

describe('courses en magasin', () => {
  it('coche, décoche et termine une course', () => {
    const s0 = fresh();
    let s = run(s0, addAction(s0, 'lait', { id: 'l', aisle: 'cremerie' }), addAction(s0, 'pain', { id: 'p', aisle: 'boulangerie' }));
    s = reducer(s, { type: 'item/toggle', listId: s.activeListId, itemId: 'l', at: T0 + 1 });
    expect(items(s)[0]).toMatchObject({ checked: true, checkedAt: T0 + 1 });
    s = reducer(s, { type: 'trip/finish', listId: s.activeListId, id: 'trip1', at: T0 + 2 });
    expect(items(s).map((i) => i.id)).toEqual(['p']);
    expect(s.trips).toHaveLength(1);
    expect(s.trips[0]).toMatchObject({ id: 'trip1', listName: 'Supermarché', items: [{ key: 'lait', name: 'Lait', aisle: 'cremerie' }] });
  });

  it('ne crée pas de course vide', () => {
    const s0 = fresh();
    const s = run(s0, addAction(s0, 'lait'));
    expect(reducer(s, { type: 'trip/finish', listId: s.activeListId, id: 'x', at: T0 })).toBe(s);
  });

  it('borne l’historique à 120 courses', () => {
    let s = fresh();
    for (let n = 0; n < 130; n++) {
      s = run(s, addAction(s, `x${n}`, { id: `x${n}` }));
      s = reducer(s, { type: 'item/toggle', listId: s.activeListId, itemId: `x${n}`, at: T0 });
      s = reducer(s, { type: 'trip/finish', listId: s.activeListId, id: `t${n}`, at: T0 + n });
    }
    expect(s.trips).toHaveLength(120);
    expect(s.trips[0]?.id).toBe('t129');
  });

  it('tout décocher / retirer les cochés', () => {
    const s0 = fresh();
    let s = run(s0, addAction(s0, 'a', { id: 'a' }), addAction(s0, 'b', { id: 'b' }));
    s = reducer(s, { type: 'item/toggle', listId: s.activeListId, itemId: 'a', at: T0 });
    expect(items(reducer(s, { type: 'list/uncheck-all', listId: s.activeListId })).every((i) => !i.checked)).toBe(true);
    expect(items(reducer(s, { type: 'list/clear-checked', listId: s.activeListId })).map((i) => i.id)).toEqual(['b']);
  });
});

describe('listes multiples', () => {
  it('crée, active, renomme et supprime', () => {
    let s = fresh();
    const first = s.activeListId;
    s = reducer(s, { type: 'list/create', id: 'marche', at: T0, name: ' Marché ', emoji: '🥕' });
    expect(s.activeListId).toBe('marche');
    expect(activeList(s).name).toBe('Marché');
    s = reducer(s, { type: 'list/rename', listId: 'marche', name: '', emoji: '🧺' });
    expect(activeList(s)).toMatchObject({ name: 'Marché', emoji: '🧺' });
    s = reducer(s, { type: 'list/remove', listId: 'marche' });
    expect(s.activeListId).toBe(first);
    expect(reducer(s, { type: 'list/remove', listId: first })).toBe(s); // jamais zéro liste
    expect(reducer(s, { type: 'list/activate', listId: 'inconnue' })).toBe(s);
  });

  it('réordonne les rayons du magasin', () => {
    let s = fresh();
    s = reducer(s, { type: 'list/move-aisle', listId: s.activeListId, aisle: 'boulangerie', delta: -1 });
    expect(activeList(s).aisleOrder.slice(0, 2)).toEqual(['boulangerie', 'fruits-legumes']);
    const same = reducer(s, { type: 'list/move-aisle', listId: s.activeListId, aisle: 'boulangerie', delta: -1 });
    expect(activeList(same).aisleOrder[0]).toBe('boulangerie');
  });
});

describe('groupByAisle', () => {
  it('suit l’ordre du magasin et met les urgences en tête', () => {
    const s0 = fresh();
    const s = run(
      s0,
      addAction(s0, 'shampoing', { aisle: 'hygiene', at: 1 }),
      addAction(s0, 'carottes', { aisle: 'fruits-legumes', at: 2 }),
      addAction(s0, 'poireaux', { aisle: 'fruits-legumes', at: 3, urgent: true }),
    );
    const g = groupByAisle(activeList(s));
    expect(g.map((x) => x.aisle)).toEqual(['fruits-legumes', 'hygiene']);
    expect(g[0]?.items.map((i) => i.name)).toEqual(['Poireaux', 'Carottes']);
  });
});

describe('foyer, recettes, menu, réglages', () => {
  it('gère les membres', () => {
    let s = fresh();
    const me = s.settings.me!;
    s = reducer(s, { type: 'member/add', id: 'm2', name: ' Awa ', color: 2 });
    expect(s.members.map((m) => m.name)).toEqual(['Moi', 'Awa']);
    expect(reducer(s, { type: 'member/add', id: 'm3', name: ' ', color: 1 }).members).toHaveLength(2);
    s = reducer(s, { type: 'member/update', memberId: me, patch: { name: 'Kevin' } });
    expect(s.members[0]?.name).toBe('Kevin');
    s = reducer(s, { type: 'member/remove', memberId: me });
    expect(s.settings.me).toBeNull();
  });

  it('remplace un repas sur le même créneau et borne les portions', () => {
    let s = fresh();
    s = reducer(s, { type: 'plan/set', id: 'a', day: 'lundi', meal: 'soir', recipeId: 'r-x', servings: 4 });
    s = reducer(s, { type: 'plan/set', id: 'b', day: 'lundi', meal: 'soir', recipeId: 'r-y', servings: 0 });
    expect(s.plan.meals).toEqual([{ id: 'b', day: 'lundi', meal: 'soir', recipeId: 'r-y', servings: 1 }]);
    s = reducer(s, { type: 'plan/servings', mealId: 'b', servings: 99 });
    expect(s.plan.meals[0]?.servings).toBe(20);
    s = reducer(s, { type: 'plan/remove', mealId: 'b' });
    expect(s.plan.meals).toHaveLength(0);
  });

  it('supprimer une recette la retire du menu', () => {
    let s = fresh();
    s = reducer(s, { type: 'recipe/save', recipe: { id: 'r-perso', name: 'Perso', emoji: '🍲', servings: 2, minutes: 10, tags: [], ingredients: [], builtin: false } });
    s = reducer(s, { type: 'recipe/save', recipe: { ...s.recipes[0]!, name: 'Perso 2' } });
    expect(s.recipes).toHaveLength(1);
    expect(s.recipes[0]?.name).toBe('Perso 2');
    s = reducer(s, { type: 'plan/set', id: 'a', day: 'mardi', meal: 'midi', recipeId: 'r-perso', servings: 2 });
    s = reducer(s, { type: 'recipe/remove', recipeId: 'r-perso' });
    expect(s.recipes).toHaveLength(0);
    expect(s.plan.meals).toHaveLength(0);
  });

  it('vide le menu pour une nouvelle semaine', () => {
    let s = fresh();
    s = reducer(s, { type: 'plan/set', id: 'a', day: 'lundi', meal: 'soir', recipeId: 'r', servings: 4 });
    s = reducer(s, { type: 'plan/clear', weekOf: '2026-11-30' });
    expect(s.plan).toEqual({ weekOf: '2026-11-30', meals: [] });
  });

  it('met à jour les réglages et remplace l’état', () => {
    const s = reducer(fresh(), { type: 'settings/update', patch: { theme: 'sombre' } });
    expect(s.settings.theme).toBe('sombre');
    const other = fresh();
    expect(reducer(s, { type: 'state/replace', state: other })).toBe(other);
  });
});
