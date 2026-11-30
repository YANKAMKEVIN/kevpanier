import type { Aisle, AppState, Day, Id, Ingredient, Item, Meal, Member, PlannedMeal, Quantity, Recipe, ShoppingList, Trip, Unit } from '../domain/types';
import { AISLES, DAYS, MEALS, UNITS } from '../domain/types';
import { SCHEMA_VERSION } from '../domain/initial';
import { itemKey } from '../domain/text';

/**
 * Validation défensive d'un état venu du disque ou d'un import.
 * Philosophie : on ne jette jamais toute la sauvegarde pour une ligne abîmée —
 * chaque élément invalide est écarté individuellement, et le reste est conservé.
 */

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v.slice(0, 500) : fallback);
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const bool = (v: unknown): boolean => v === true;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const oneOf = <T extends string>(v: unknown, values: readonly T[], fallback: T): T => ((values as readonly unknown[]).includes(v) ? (v as T) : fallback);
const ids = (v: unknown): Id[] => arr(v).filter((x): x is string => typeof x === 'string');

export function quantity(v: unknown): Quantity | null {
  if (!isObj(v)) return null;
  const amount = num(v.amount, NaN);
  if (!(amount > 0) || amount > 100_000) return null;
  return { amount, unit: oneOf<Unit>(v.unit, UNITS, 'pièce') };
}

export function item(v: unknown): Item | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const name = str(v.name).trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    key: str(v.key) || itemKey(name),
    quantity: quantity(v.quantity),
    aisle: oneOf<Aisle>(v.aisle, AISLES, 'autre'),
    note: str(v.note),
    checked: bool(v.checked),
    addedBy: typeof v.addedBy === 'string' ? v.addedBy : null,
    addedAt: num(v.addedAt, 0),
    checkedAt: typeof v.checkedAt === 'number' ? v.checkedAt : null,
    fromRecipes: ids(v.fromRecipes),
    urgent: bool(v.urgent),
  };
}

export function list(v: unknown): ShoppingList | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  if (!id) return null;
  const order = arr(v.aisleOrder).filter((a): a is Aisle => (AISLES as readonly unknown[]).includes(a));
  const seen = new Set<string>();
  return {
    id,
    name: str(v.name, 'Liste') || 'Liste',
    emoji: str(v.emoji, '🛒') || '🛒',
    items: arr(v.items)
      .map(item)
      .filter((i): i is Item => !!i && !seen.has(i.id) && !!seen.add(i.id)),
    aisleOrder: [...new Set([...order, ...AISLES])],
    createdAt: num(v.createdAt, 0),
  };
}

export function trip(v: unknown): Trip | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  if (!id) return null;
  const items = arr(v.items)
    .filter(isObj)
    .map((i) => ({ key: str(i.key) || itemKey(str(i.name)), name: str(i.name), quantity: quantity(i.quantity), aisle: oneOf<Aisle>(i.aisle, AISLES, 'autre') }))
    .filter((i) => i.name);
  return { id, listId: str(v.listId), listName: str(v.listName, 'Liste'), at: num(v.at, 0), items };
}

function ingredient(v: unknown): Ingredient | null {
  if (!isObj(v)) return null;
  const name = str(v.name).trim();
  if (!name) return null;
  const ing: Ingredient = { name, quantity: quantity(v.quantity), aisle: oneOf<Aisle>(v.aisle, AISLES, 'autre') };
  if (v.pantry === true) ing.pantry = true;
  return ing;
}

function recipe(v: unknown): Recipe | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const name = str(v.name).trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    emoji: str(v.emoji, '🍽️') || '🍽️',
    servings: Math.max(1, Math.round(num(v.servings, 4))),
    minutes: Math.max(0, Math.round(num(v.minutes, 30))),
    tags: arr(v.tags).filter((t): t is string => typeof t === 'string'),
    ingredients: arr(v.ingredients).map(ingredient).filter((i): i is Ingredient => !!i),
    builtin: bool(v.builtin),
  };
}

export function member(v: unknown): Member | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const name = str(v.name).trim();
  if (!id || !name) return null;
  return { id, name, color: Math.abs(Math.round(num(v.color, 0))) % 6 };
}

function plannedMeal(v: unknown): PlannedMeal | null {
  if (!isObj(v)) return null;
  const id = str(v.id);
  const recipeId = str(v.recipeId);
  if (!id || !recipeId || !(DAYS as readonly unknown[]).includes(v.day) || !(MEALS as readonly unknown[]).includes(v.meal)) return null;
  return { id, recipeId, day: v.day as Day, meal: v.meal as Meal, servings: Math.min(20, Math.max(1, Math.round(num(v.servings, 4)))) };
}

/** Migrations successives : `MIGRATIONS[n]` transforme un état de version n en version n+1. */
export const MIGRATIONS: Record<number, (s: Json) => Json> = {
  // v0 : prototypes sans numéro de version, où la liste unique s'appelait `items`.
  0: (s) => {
    if (!Array.isArray(s.lists) && Array.isArray(s.items)) {
      return { ...s, lists: [{ id: 'liste', name: 'Courses', emoji: '🛒', items: s.items, aisleOrder: AISLES, createdAt: 0 }], activeListId: 'liste' };
    }
    return s;
  },
};

export function migrate(raw: Json): Json {
  let s = raw;
  let v = typeof s.version === 'number' ? s.version : 0;
  while (v < SCHEMA_VERSION) {
    const step = MIGRATIONS[v];
    if (step) s = step(s);
    v++;
  }
  return { ...s, version: SCHEMA_VERSION };
}

export interface LoadResult {
  state: AppState | null;
  /** Problèmes non bloquants (lignes écartées, version future…). */
  warnings: string[];
}

/**
 * Valide un état brut. `recipesFallback` sert à reconstituer les recettes livrées
 * si l'import n'en contient pas, `makeId`/`now` pour combler une liste manquante.
 */
export function validateState(raw: unknown, ctx: { recipesFallback: readonly Recipe[]; weekOf: string; makeId: () => string }): LoadResult {
  const warnings: string[] = [];
  if (!isObj(raw)) return { state: null, warnings: ['Sauvegarde illisible'] };
  if (typeof raw.version === 'number' && raw.version > SCHEMA_VERSION) warnings.push('Sauvegarde créée par une version plus récente de Panier');
  const s = migrate(raw);

  const rawLists = arr(s.lists);
  let lists = rawLists.map(list).filter((l): l is ShoppingList => !!l);
  if (lists.length < rawLists.length) warnings.push(`${rawLists.length - lists.length} liste(s) abîmée(s) écartée(s)`);
  if (lists.length === 0) lists = [{ id: ctx.makeId(), name: 'Supermarché', emoji: '🛒', items: [], aisleOrder: [...AISLES], createdAt: 0 }];
  const activeListId = lists.some((l) => l.id === s.activeListId) ? (s.activeListId as string) : (lists[0] as ShoppingList).id;

  const recipesRaw = arr(s.recipes).map(recipe).filter((r): r is Recipe => !!r);
  // Les recettes livrées sont toujours présentes (et mises à jour) ; celles du foyer sont conservées.
  const custom = recipesRaw.filter((r) => !r.builtin);
  const recipes = [...ctx.recipesFallback, ...custom.filter((r) => !ctx.recipesFallback.some((b) => b.id === r.id))];
  const recipeIds = new Set(recipes.map((r) => r.id));

  const plan = isObj(s.plan) ? s.plan : {};
  const meals = arr(plan.meals)
    .map(plannedMeal)
    .filter((m): m is PlannedMeal => !!m && recipeIds.has(m.recipeId));

  const members = arr(s.members).map(member).filter((m): m is Member => !!m);
  const settings = isObj(s.settings) ? s.settings : {};
  const me = typeof settings.me === 'string' && members.some((m) => m.id === settings.me) ? settings.me : null;

  const memory: AppState['memory'] = {};
  if (isObj(s.memory)) {
    for (const [k, v] of Object.entries(s.memory)) {
      if (isObj(v) && typeof v.name === 'string') memory[k] = { name: v.name, aisle: oneOf<Aisle>(v.aisle, AISLES, 'autre'), unit: (UNITS as readonly unknown[]).includes(v.unit) ? (v.unit as Unit) : null };
    }
  }

  return {
    state: {
      version: SCHEMA_VERSION,
      lists,
      activeListId,
      members,
      trips: arr(s.trips)
        .map(trip)
        .filter((t): t is Trip => !!t)
        .sort((a, b) => b.at - a.at)
        .slice(0, 120),
      recipes,
      plan: { weekOf: typeof plan.weekOf === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan.weekOf) ? plan.weekOf : ctx.weekOf, meals },
      settings: {
        householdName: str(settings.householdName, 'Notre foyer') || 'Notre foyer',
        defaultServings: Math.min(12, Math.max(1, Math.round(num(settings.defaultServings, 4)))),
        theme: oneOf(settings.theme, ['auto', 'clair', 'sombre'] as const, 'auto'),
        me,
      },
      memory,
    },
    warnings,
  };
}
