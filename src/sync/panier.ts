import type { AppState, Item, ShoppingList, Trip } from '../domain/types';
import { item as checkItem, list as checkList, member as checkMember, trip as checkTrip } from '../storage/schema';
import type { Adapter, Change } from './types';

/**
 * Ce que Panier partage entre les téléphones du foyer :
 * - `foyer`                      nom du foyer
 * - `membre:<id>`                membres
 * - `liste:<id>`                 nom, emoji, ordre des rayons (sans les articles)
 * - `article:<liste>:<article>`  chaque article, pour que deux personnes puissent cocher en même temps
 * - `course:<id>`                courses terminées (historique et suggestions)
 * Restent propres à chaque téléphone : liste ouverte, « qui suis-je », thème, recettes, menus, mémoire de saisie.
 */

type ListHead = Omit<ShoppingList, 'items'>;
const MAX_TRIPS = 120;

function head(l: ShoppingList): ListHead {
  return { id: l.id, name: l.name, emoji: l.emoji, aisleOrder: l.aisleOrder, createdAt: l.createdAt };
}

function kind(key: string): string {
  return key.split(':', 1)[0] ?? '';
}

function validate(key: string, data: unknown): unknown {
  switch (kind(key)) {
    case 'foyer':
      return data && typeof data === 'object' && typeof (data as { name?: unknown }).name === 'string' ? { name: (data as { name: string }).name.slice(0, 80) } : null;
    case 'membre':
      return checkMember(data);
    case 'liste': {
      const l = checkList(data && typeof data === 'object' ? { ...data, items: [] } : null);
      return l ? head(l) : null;
    }
    case 'article':
      return checkItem(data);
    case 'course':
      return checkTrip(data);
    default:
      return null;
  }
}

const RANKS: Record<string, number> = { foyer: 0, membre: 1, liste: 2, article: 3, course: 4 };

function upsert<T extends { id: string }>(arr: readonly T[], value: T): T[] {
  return arr.some((x) => x.id === value.id) ? arr.map((x) => (x.id === value.id ? value : x)) : [...arr, value];
}

function applyOne(s: AppState, c: Change): AppState {
  const parts = c.key.split(':');
  switch (parts[0]) {
    case 'foyer': {
      const v = c.data === null ? null : (validate(c.key, c.data) as { name: string } | null);
      return v ? { ...s, settings: { ...s.settings, householdName: v.name } } : s;
    }
    case 'membre': {
      const id = parts[1]!;
      if (c.data === null) return { ...s, members: s.members.filter((m) => m.id !== id), settings: s.settings.me === id ? { ...s.settings, me: null } : s.settings };
      const m = checkMember(c.data);
      return m ? { ...s, members: upsert(s.members, m) } : s;
    }
    case 'liste': {
      const id = parts[1]!;
      if (c.data === null) {
        // On garde toujours au moins une liste sur le téléphone.
        return s.lists.length > 1 ? { ...s, lists: s.lists.filter((l) => l.id !== id) } : s;
      }
      const h = validate(c.key, c.data) as ListHead | null;
      if (!h) return s;
      const existing = s.lists.find((l) => l.id === id);
      return { ...s, lists: upsert(s.lists, { ...h, items: existing?.items ?? [] }) };
    }
    case 'article': {
      const [, listId, itemId] = parts;
      const l = s.lists.find((x) => x.id === listId);
      if (!l) return s;
      const items: Item[] = c.data === null ? l.items.filter((i) => i.id !== itemId) : (() => {
        const it = checkItem(c.data);
        return it ? upsert(l.items, it) : l.items;
      })();
      return { ...s, lists: s.lists.map((x) => (x === l ? { ...l, items } : x)) };
    }
    case 'course': {
      const id = parts[1]!;
      if (c.data === null) return { ...s, trips: s.trips.filter((t) => t.id !== id) };
      const t = checkTrip(c.data);
      if (!t) return s;
      const trips: Trip[] = upsert(s.trips, t).sort((a, b) => b.at - a.at).slice(0, MAX_TRIPS);
      return { ...s, trips };
    }
    default:
      return s;
  }
}

export const panierAdapter: Adapter<AppState> = {
  extract(s) {
    const m = new Map<string, unknown>();
    m.set('foyer', { name: s.settings.householdName });
    for (const x of s.members) m.set(`membre:${x.id}`, x);
    for (const l of s.lists) {
      m.set(`liste:${l.id}`, head(l));
      for (const i of l.items) m.set(`article:${l.id}:${i.id}`, i);
    }
    for (const t of s.trips) m.set(`course:${t.id}`, t);
    return m;
  },
  accepts: (key, data) => validate(key, data) !== null,
  rank: (key) => RANKS[kind(key)] ?? 9,
  apply(s, changes) {
    const next = changes.reduce(applyOne, s);
    const activeListId = next.lists.some((l) => l.id === next.activeListId) ? next.activeListId : (next.lists[0]?.id ?? next.activeListId);
    return activeListId === next.activeListId ? next : { ...next, activeListId };
  },
};
