import { describe, expect, it } from 'vitest';
import type { Trip } from '../../src/domain/types';
import { stats, suggestions } from '../../src/domain/suggest';
import { activeList } from '../../src/domain/reducer';
import { addAction, DAY, fresh, run, T0 } from './helpers';

function trip(at: number, ...names: string[]): Trip {
  return { id: `t${at}`, listId: 'l', listName: 'Supermarché', at, items: names.map((n) => ({ key: n, name: n, quantity: null, aisle: 'cremerie' })) };
}

// Historique : lait tous les 4 jours, pain tous les 2 jours, café une seule fois, beurre 3 fois espacé de 10 jours.
const trips = [
  trip(T0 - 1 * DAY, 'pain'),
  trip(T0 - 3 * DAY, 'pain'),
  trip(T0 - 5 * DAY, 'lait', 'pain'),
  trip(T0 - 9 * DAY, 'lait', 'cafe'),
  trip(T0 - 13 * DAY, 'lait', 'beurre'),
  trip(T0 - 23 * DAY, 'beurre'),
  trip(T0 - 33 * DAY, 'beurre'),
].sort((a, b) => b.at - a.at);

describe('suggestions', () => {
  it('suggère ce qui arrive à échéance', () => {
    const s = suggestions({ trips }, activeList(fresh()), T0);
    const names = s.map((x) => x.name);
    expect(names).toContain('lait'); // 5 jours depuis, intervalle 4
    expect(names).toContain('beurre'); // 13 jours depuis, intervalle 10
    expect(names).not.toContain('cafe'); // une seule fois
    expect(s.find((x) => x.name === 'lait')?.reason).toBe('tous les 4 jours environ');
  });

  it('ne suggère pas ce qui est déjà sur la liste', () => {
    const s0 = fresh();
    const s1 = run(s0, addAction(s0, 'lait'));
    expect(suggestions({ trips }, activeList(s1), T0).map((x) => x.key)).not.toContain('lait');
  });

  it('propose les habitués pas encore à échéance', () => {
    const s = suggestions({ trips }, activeList(fresh()), T0);
    const pain = s.find((x) => x.name === 'pain');
    expect(pain?.reason).toBe('acheté 3 fois');
  });

  it('ignore les doublons le même jour et respecte la limite', () => {
    const many = Array.from({ length: 20 }, (_, i) => [trip(T0 - 10 * DAY, `p${i}`), trip(T0 - 20 * DAY, `p${i}`)]).flat();
    expect(suggestions({ trips: many }, activeList(fresh()), T0, 5)).toHaveLength(5);
    expect(suggestions({ trips: [] }, activeList(fresh()), T0)).toEqual([]);
  });
});

describe('stats', () => {
  it('compte courses, articles et favoris', () => {
    const st = stats({ trips }, T0);
    expect(st.trips).toBe(7);
    expect(st.items).toBe(10);
    expect(st.top[0]).toEqual({ name: 'beurre', count: 3 });
    expect(st.perWeek).toBeGreaterThan(1);
  });
  it('fonctionne sans historique', () => {
    expect(stats({ trips: [] }, T0)).toEqual({ trips: 0, items: 0, top: [], perWeek: 0 });
  });
});
