import type { Aisle, AppState, Quantity, ShoppingList } from './types';

export interface Suggestion {
  key: string;
  name: string;
  aisle: Aisle;
  quantity: Quantity | null;
  /** Explication montrée à l'utilisateur : « tous les 6 jours environ », « acheté 4 fois ». */
  reason: string;
  score: number;
}

const DAY = 86_400_000;

function plural(n: number, s: string): string {
  return `${n} ${s}${n > 1 ? 's' : ''}`;
}

/**
 * Suggère les produits « à racheter » à partir de l'historique :
 * pour chaque produit acheté au moins deux fois, on estime l'intervalle moyen entre deux achats ;
 * s'il s'est écoulé au moins 85 % de cet intervalle depuis le dernier achat, il est suggéré.
 * Complète avec les habitués (achetés souvent) si la liste de suggestions est courte.
 */
export function suggestions(state: Pick<AppState, 'trips'>, list: ShoppingList, now: number, limit = 8): Suggestion[] {
  const inList = new Set(list.items.filter((i) => !i.checked).map((i) => i.key));
  const byKey = new Map<string, { name: string; aisle: Aisle; quantity: Quantity | null; dates: number[] }>();
  // Les courses sont stockées de la plus récente à la plus ancienne.
  for (const trip of state.trips) {
    for (const it of trip.items) {
      const e = byKey.get(it.key);
      if (e) {
        if (!e.dates.some((d) => Math.abs(d - trip.at) < DAY / 2)) e.dates.push(trip.at);
      } else byKey.set(it.key, { name: it.name, aisle: it.aisle, quantity: it.quantity, dates: [trip.at] });
    }
  }

  const due: Suggestion[] = [];
  const regulars: Suggestion[] = [];
  for (const [key, e] of byKey) {
    if (inList.has(key)) continue;
    const dates = e.dates.slice().sort((a, b) => a - b);
    const last = dates[dates.length - 1] ?? 0;
    const since = (now - last) / DAY;
    if (dates.length >= 2) {
      const span = (last - (dates[0] ?? last)) / DAY;
      const interval = Math.max(1, span / (dates.length - 1));
      const ratio = since / interval;
      if (ratio >= 0.85) {
        const every = Math.round(interval);
        due.push({ key, name: e.name, aisle: e.aisle, quantity: e.quantity, reason: every <= 1 ? 'acheté presque chaque jour' : `tous les ${plural(every, 'jour').replace(/^1 jour$/, 'jours')} environ`, score: ratio + dates.length / 10 });
        continue;
      }
    }
    if (dates.length >= 2 && since >= 1) regulars.push({ key, name: e.name, aisle: e.aisle, quantity: e.quantity, reason: `acheté ${dates.length} fois`, score: dates.length / 10 });
  }
  due.sort((a, b) => b.score - a.score);
  regulars.sort((a, b) => b.score - a.score);
  return [...due, ...regulars].slice(0, limit);
}

export interface Stats {
  trips: number;
  items: number;
  top: { name: string; count: number }[];
  perWeek: number;
}

/** Petites statistiques pour l'écran Historique. */
export function stats(state: Pick<AppState, 'trips'>, now: number): Stats {
  const counts = new Map<string, { name: string; count: number }>();
  let items = 0;
  for (const t of state.trips) {
    for (const i of t.items) {
      items++;
      const c = counts.get(i.key);
      if (c) c.count++;
      else counts.set(i.key, { name: i.name, count: 1 });
    }
  }
  const oldest = state.trips[state.trips.length - 1]?.at ?? now;
  const weeks = Math.max(1, (now - oldest) / (7 * DAY));
  return {
    trips: state.trips.length,
    items,
    top: [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr')).slice(0, 5),
    perWeek: Math.round((state.trips.length / weeks) * 10) / 10,
  };
}
