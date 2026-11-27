import type { Aisle, AppState, Day, Id, Item, Meal, Member, Quantity, Recipe, Settings, ShoppingList, Trip, Unit } from './types';
import { AISLES } from './types';
import { add, compatible } from './quantity';
import { capitalize, itemKey } from './text';

/**
 * Toutes les mutations de l'état passent par ce réducteur pur.
 * Les identifiants et horodatages sont fournis par l'appelant (`at`, `id`)
 * pour que chaque transition soit déterministe et testable.
 */
export type Action =
  | { type: 'item/add'; listId: Id; id: Id; at: number; name: string; quantity: Quantity | null; aisle: Aisle; unit?: Unit | null; by: Id | null; urgent?: boolean; fromRecipe?: Id; note?: string }
  | { type: 'item/update'; listId: Id; itemId: Id; patch: Partial<Pick<Item, 'name' | 'quantity' | 'aisle' | 'note' | 'urgent'>> }
  | { type: 'item/toggle'; listId: Id; itemId: Id; at: number }
  | { type: 'item/remove'; listId: Id; itemId: Id }
  | { type: 'item/restore'; listId: Id; item: Item; index: number }
  | { type: 'list/uncheck-all'; listId: Id }
  | { type: 'list/clear-checked'; listId: Id }
  | { type: 'trip/finish'; listId: Id; id: Id; at: number }
  | { type: 'trip/remove'; tripId: Id }
  | { type: 'list/create'; id: Id; at: number; name: string; emoji: string }
  | { type: 'list/rename'; listId: Id; name: string; emoji: string }
  | { type: 'list/remove'; listId: Id }
  | { type: 'list/activate'; listId: Id }
  | { type: 'list/move-aisle'; listId: Id; aisle: Aisle; delta: -1 | 1 }
  | { type: 'member/add'; id: Id; name: string; color: number }
  | { type: 'member/update'; memberId: Id; patch: Partial<Pick<Member, 'name' | 'color'>> }
  | { type: 'member/remove'; memberId: Id }
  | { type: 'recipe/save'; recipe: Recipe }
  | { type: 'recipe/remove'; recipeId: Id }
  | { type: 'plan/set'; id: Id; day: Day; meal: Meal; recipeId: Id; servings: number }
  | { type: 'plan/remove'; mealId: Id }
  | { type: 'plan/servings'; mealId: Id; servings: number }
  | { type: 'plan/clear'; weekOf: string }
  | { type: 'settings/update'; patch: Partial<Settings> }
  | { type: 'state/replace'; state: AppState };

function mapList(state: AppState, listId: Id, f: (l: ShoppingList) => ShoppingList): AppState {
  return { ...state, lists: state.lists.map((l) => (l.id === listId ? f(l) : l)) };
}

function mapItem(state: AppState, listId: Id, itemId: Id, f: (i: Item) => Item): AppState {
  return mapList(state, listId, (l) => ({ ...l, items: l.items.map((i) => (i.id === itemId ? f(i) : i)) }));
}

/** Fusionne une quantité dans une ligne existante. `null` si les unités sont inconciliables. */
export function mergeQuantity(existing: Quantity | null, incoming: Quantity | null): Quantity | null | 'incompatible' {
  if (!incoming) return existing ?? null;
  if (!existing) return incoming;
  return compatible(existing, incoming) ? add(existing, incoming) : 'incompatible';
}

function addItem(state: AppState, a: Extract<Action, { type: 'item/add' }>): AppState {
  const name = capitalize(a.name);
  if (!name) return state;
  const key = itemKey(name);
  const list = state.lists.find((l) => l.id === a.listId);
  if (!list) return state;

  const memory = { ...state.memory, [key]: { name, aisle: a.aisle, unit: a.quantity?.unit ?? a.unit ?? state.memory[key]?.unit ?? null } };
  const fromRecipes = a.fromRecipe ? [a.fromRecipe] : [];

  const existing = list.items.find((i) => i.key === key && !i.checked);
  if (existing) {
    const merged = mergeQuantity(existing.quantity, a.quantity);
    if (merged !== 'incompatible') {
      return {
        ...mapItem(state, a.listId, existing.id, (i) => ({
          ...i,
          quantity: merged,
          urgent: i.urgent || !!a.urgent,
          fromRecipes: [...new Set([...i.fromRecipes, ...fromRecipes])],
          note: a.note && !i.note.includes(a.note) ? (i.note ? `${i.note} · ${a.note}` : a.note) : i.note,
        })),
        memory,
      };
    }
  }

  // Une ligne déjà cochée du même produit est « ré-ouverte » plutôt que dupliquée.
  const checkedTwin = list.items.find((i) => i.key === key && i.checked);
  if (checkedTwin && !existing) {
    return {
      ...mapItem(state, a.listId, checkedTwin.id, (i) => ({ ...i, checked: false, checkedAt: null, quantity: a.quantity, aisle: a.aisle, urgent: !!a.urgent, addedBy: a.by, addedAt: a.at, fromRecipes, note: a.note ?? '' })),
      memory,
    };
  }

  const item: Item = {
    id: a.id,
    name,
    key,
    quantity: a.quantity,
    aisle: a.aisle,
    note: a.note ?? '',
    checked: false,
    addedBy: a.by,
    addedAt: a.at,
    checkedAt: null,
    fromRecipes,
    urgent: !!a.urgent,
  };
  return { ...mapList(state, a.listId, (l) => ({ ...l, items: [...l.items, item] })), memory };
}

function finishTrip(state: AppState, a: Extract<Action, { type: 'trip/finish' }>): AppState {
  const list = state.lists.find((l) => l.id === a.listId);
  if (!list) return state;
  const bought = list.items.filter((i) => i.checked);
  if (bought.length === 0) return state;
  const trip: Trip = {
    id: a.id,
    listId: list.id,
    listName: list.name,
    at: a.at,
    items: bought.map((i) => ({ key: i.key, name: i.name, quantity: i.quantity, aisle: i.aisle })),
  };
  return {
    ...mapList(state, a.listId, (l) => ({ ...l, items: l.items.filter((i) => !i.checked) })),
    // On garde un an d'historique au maximum (≈ 2 courses par semaine) pour borner la sauvegarde.
    trips: [trip, ...state.trips].slice(0, 120),
  };
}

function moveAisle(order: Aisle[], aisle: Aisle, delta: -1 | 1): Aisle[] {
  const full = [...order, ...AISLES.filter((x) => !order.includes(x))];
  const i = full.indexOf(aisle);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= full.length) return full;
  const next = [...full];
  [next[i], next[j]] = [next[j] as Aisle, next[i] as Aisle];
  return next;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'item/add':
      return addItem(state, action);
    case 'item/update': {
      const patch = { ...action.patch };
      if (patch.name !== undefined) {
        patch.name = capitalize(patch.name);
        if (!patch.name) delete patch.name;
      }
      let next = mapItem(state, action.listId, action.itemId, (i) => ({ ...i, ...patch, key: patch.name ? itemKey(patch.name) : i.key }));
      // Le rayon corrigé à la main est retenu pour la prochaine fois.
      const item = next.lists.find((l) => l.id === action.listId)?.items.find((i) => i.id === action.itemId);
      if (item && (patch.aisle || patch.name)) {
        next = { ...next, memory: { ...next.memory, [item.key]: { name: item.name, aisle: item.aisle, unit: item.quantity?.unit ?? null } } };
      }
      return next;
    }
    case 'item/toggle':
      return mapItem(state, action.listId, action.itemId, (i) => ({ ...i, checked: !i.checked, checkedAt: i.checked ? null : action.at }));
    case 'item/remove':
      return mapList(state, action.listId, (l) => ({ ...l, items: l.items.filter((i) => i.id !== action.itemId) }));
    case 'item/restore':
      return mapList(state, action.listId, (l) => {
        if (l.items.some((i) => i.id === action.item.id)) return l;
        const items = [...l.items];
        items.splice(Math.min(action.index, items.length), 0, action.item);
        return { ...l, items };
      });
    case 'list/uncheck-all':
      return mapList(state, action.listId, (l) => ({ ...l, items: l.items.map((i) => ({ ...i, checked: false, checkedAt: null })) }));
    case 'list/clear-checked':
      return mapList(state, action.listId, (l) => ({ ...l, items: l.items.filter((i) => !i.checked) }));
    case 'trip/finish':
      return finishTrip(state, action);
    case 'trip/remove':
      return { ...state, trips: state.trips.filter((t) => t.id !== action.tripId) };
    case 'list/create': {
      const name = action.name.trim() || 'Nouvelle liste';
      const list: ShoppingList = { id: action.id, name, emoji: action.emoji, items: [], aisleOrder: [...AISLES], createdAt: action.at };
      return { ...state, lists: [...state.lists, list], activeListId: list.id };
    }
    case 'list/rename':
      return mapList(state, action.listId, (l) => ({ ...l, name: action.name.trim() || l.name, emoji: action.emoji }));
    case 'list/remove': {
      if (state.lists.length <= 1) return state;
      const lists = state.lists.filter((l) => l.id !== action.listId);
      const activeListId = state.activeListId === action.listId ? (lists[0]?.id ?? state.activeListId) : state.activeListId;
      return { ...state, lists, activeListId };
    }
    case 'list/activate':
      return state.lists.some((l) => l.id === action.listId) ? { ...state, activeListId: action.listId } : state;
    case 'list/move-aisle':
      return mapList(state, action.listId, (l) => ({ ...l, aisleOrder: moveAisle(l.aisleOrder, action.aisle, action.delta) }));
    case 'member/add': {
      const name = action.name.trim();
      if (!name) return state;
      return { ...state, members: [...state.members, { id: action.id, name, color: action.color }] };
    }
    case 'member/update':
      return { ...state, members: state.members.map((m) => (m.id === action.memberId ? { ...m, ...action.patch, name: action.patch.name?.trim() || m.name } : m)) };
    case 'member/remove':
      return {
        ...state,
        members: state.members.filter((m) => m.id !== action.memberId),
        settings: state.settings.me === action.memberId ? { ...state.settings, me: null } : state.settings,
      };
    case 'recipe/save': {
      const exists = state.recipes.some((r) => r.id === action.recipe.id);
      return { ...state, recipes: exists ? state.recipes.map((r) => (r.id === action.recipe.id ? action.recipe : r)) : [...state.recipes, action.recipe] };
    }
    case 'recipe/remove':
      return {
        ...state,
        recipes: state.recipes.filter((r) => r.id !== action.recipeId),
        plan: { ...state.plan, meals: state.plan.meals.filter((m) => m.recipeId !== action.recipeId) },
      };
    case 'plan/set': {
      const meals = state.plan.meals.filter((m) => !(m.day === action.day && m.meal === action.meal));
      return { ...state, plan: { ...state.plan, meals: [...meals, { id: action.id, day: action.day, meal: action.meal, recipeId: action.recipeId, servings: Math.max(1, Math.round(action.servings)) }] } };
    }
    case 'plan/remove':
      return { ...state, plan: { ...state.plan, meals: state.plan.meals.filter((m) => m.id !== action.mealId) } };
    case 'plan/servings':
      return { ...state, plan: { ...state.plan, meals: state.plan.meals.map((m) => (m.id === action.mealId ? { ...m, servings: Math.min(20, Math.max(1, Math.round(action.servings))) } : m)) } };
    case 'plan/clear':
      return { ...state, plan: { weekOf: action.weekOf, meals: [] } };
    case 'settings/update':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'state/replace':
      return action.state;
  }
}

/** Liste active (il en existe toujours au moins une). */
export function activeList(state: AppState): ShoppingList {
  return state.lists.find((l) => l.id === state.activeListId) ?? (state.lists[0] as ShoppingList);
}

export interface AisleGroup {
  aisle: Aisle;
  items: Item[];
}

/** Regroupe les articles non cochés par rayon dans l'ordre du magasin ; urgents en tête de rayon. */
export function groupByAisle(list: ShoppingList): AisleGroup[] {
  const order = [...list.aisleOrder, ...AISLES.filter((a) => !list.aisleOrder.includes(a))];
  const groups = new Map<Aisle, Item[]>();
  for (const item of list.items) {
    if (item.checked) continue;
    const arr = groups.get(item.aisle) ?? [];
    arr.push(item);
    groups.set(item.aisle, arr);
  }
  return order
    .filter((a) => groups.has(a))
    .map((aisle) => ({
      aisle,
      items: (groups.get(aisle) ?? []).slice().sort((x, y) => Number(y.urgent) - Number(x.urgent) || x.addedAt - y.addedAt),
    }));
}
