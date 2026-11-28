import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import type { AppState } from '../../src/domain/types';
import { initialState } from '../../src/domain/initial';
import { StoreProvider, useStore } from '../../src/ui/store';
import { Toasts } from '../../src/ui/components/Toasts';
import { HistoryScreen } from '../../src/ui/screens/HistoryScreen';
import type { KV } from '../../src/storage/persist';
import { DAY, makeIds } from './helpers';

afterEach(cleanup);

function memoire(state?: AppState): KV {
  const data = new Map<string, string>();
  if (state) data.set('kevpanier:etat', JSON.stringify(state));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function seeded(): AppState {
  const now = Date.now();
  const s = initialState(new Date(now), [], makeIds('h'));
  return {
    ...s,
    trips: [
      {
        id: 'old',
        listId: s.activeListId,
        listName: 'Marché',
        at: now - 10 * DAY,
        items: [{ key: 'pomme', name: 'Pommes', quantity: { amount: 2, unit: 'kg' }, aisle: 'fruits-legumes' }],
      },
      {
        id: 'recent',
        listId: s.activeListId,
        listName: 'Supermarché',
        at: now - DAY,
        items: [
          { key: 'lait', name: 'Lait', quantity: { amount: 2, unit: 'l' }, aisle: 'cremerie' },
          { key: 'pain', name: 'Pain', quantity: null, aisle: 'boulangerie' },
          { key: 'pomme', name: 'Pommes', quantity: { amount: 1, unit: 'kg' }, aisle: 'fruits-legumes' },
        ],
      },
    ],
  };
}

let current: AppState | null = null;
function Probe() {
  current = useStore().state;
  return null;
}

function setup(state?: AppState) {
  current = null;
  return render(
    <StoreProvider kv={memoire(state)}>
      <HistoryScreen />
      <Toasts />
      <Probe />
    </StoreProvider>,
  );
}

const activeItems = () => current?.lists.find((l) => l.id === current?.activeListId)?.items ?? [];

describe('HistoryScreen', () => {
  it('affiche un état vide explicatif sans course', () => {
    setup();
    expect(screen.getByText('Pas encore de course')).toBeTruthy();
    expect(screen.getByText(/nourrit aussi les suggestions/)).toBeTruthy();
  });

  it('montre les statistiques et les courses, la plus récente d’abord', () => {
    setup(seeded());
    expect(screen.getByText('Vos incontournables')).toBeTruthy();
    const figures = screen.getByText('Articles achetés').parentElement as HTMLElement;
    expect(within(figures).getByText('4')).toBeTruthy();
    const heads = screen.getAllByRole('button', { expanded: false });
    expect(heads[0]?.textContent).toMatch(/Hier/);
    expect(heads[0]?.textContent).toMatch(/3 articles/);
  });

  it('« Tout racheter » remet les articles dans la liste active', () => {
    setup(seeded());
    fireEvent.click(screen.getAllByRole('button', { expanded: false })[0] as HTMLElement);
    const card = screen.getByRole('button', { expanded: true }).closest('li') as HTMLElement;
    expect(within(card).getByText('Lait')).toBeTruthy();
    expect(within(card).getByText('2 l')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tout racheter/ }));
    expect(activeItems().map((i) => i.name)).toEqual(['Lait', 'Pain', 'Pommes']);
    expect(activeItems()[0]?.addedBy).toBe(current?.settings.me);
    expect(screen.getByText('3 articles ajoutés à « Supermarché »')).toBeTruthy();
  });

  it('« + » ajoute un seul article', () => {
    setup(seeded());
    fireEvent.click(screen.getAllByRole('button', { expanded: false })[0] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: 'Remettre Pain dans la liste' }));
    expect(activeItems().map((i) => i.name)).toEqual(['Pain']);
  });

  it('supprime une course', () => {
    setup(seeded());
    fireEvent.click(screen.getAllByRole('button', { expanded: false })[0] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: /Supprimer la course/ }));
    expect(current?.trips.map((t) => t.id)).toEqual(['old']);
    expect(screen.getByText('Course supprimée de l’historique')).toBeTruthy();
    expect(screen.queryByText(/Hier/)).toBeNull();
  });
});
