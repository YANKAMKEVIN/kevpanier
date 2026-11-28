import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import type { AppState } from '../../src/domain/types';
import { initialState } from '../../src/domain/initial';
import { toExportFile } from '../../src/storage/share';
import { StoreProvider, useStore } from '../../src/ui/store';
import { Toasts } from '../../src/ui/components/Toasts';
import { HouseholdScreen } from '../../src/ui/screens/HouseholdScreen';
import type { KV } from '../../src/storage/persist';
import { makeIds } from './helpers';

afterEach(cleanup);

function memoire(state?: AppState): KV {
  const data = new Map<string, string>();
  if (state) data.set('kevpanier:etat', JSON.stringify(state));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

let current: AppState | null = null;
function Probe() {
  current = useStore().state;
  return null;
}

function base(): AppState {
  return initialState(new Date(), [], makeIds('f'));
}

function setup(state: AppState = base()) {
  current = null;
  return render(
    <StoreProvider kv={memoire(state)}>
      <HouseholdScreen />
      <Toasts />
      <Probe />
    </StoreProvider>,
  );
}

function pickFile(content: string, name = 'panier-2026-11-28.json') {
  const input = screen.getByLabelText('Fichier de sauvegarde') as HTMLInputElement;
  const file = new File([content], name, { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
}

describe('HouseholdScreen', () => {
  it('renomme le foyer', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Renommer le foyer' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.input(within(dialog).getByLabelText('Nom'), { target: { value: 'Les Martin' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Les Martin');
  });

  it('ajoute un membre', () => {
    setup();
    fireEvent.input(screen.getByLabelText('Nouveau membre'), { target: { value: 'Léa' } });
    fireEvent.click(screen.getByRole('button', { name: /Ajouter/ }));
    expect(screen.getByText('Léa')).toBeTruthy();
    expect(current?.members.map((m) => m.name)).toEqual(['Moi', 'Léa']);
    // Couleur libre suivante attribuée automatiquement.
    expect(current?.members[1]?.color).toBe(1);
  });

  it('renomme un membre, change sa couleur et désigne « C’est moi »', () => {
    const s = base();
    s.members.push({ id: 'paul', name: 'Paul', color: 2 });
    setup(s);
    fireEvent.click(screen.getByRole('button', { name: 'Modifier Paul' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.input(within(dialog).getByLabelText('Prénom'), { target: { value: 'Paulo' } });
    fireEvent.click(within(dialog).getByRole('radio', { name: 'prune' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /C’est moi/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(current?.members.find((m) => m.id === 'paul')).toEqual({ id: 'paul', name: 'Paulo', color: 4 });
    expect(current?.settings.me).toBe('paul');
    expect(screen.getByText('Paulo').textContent).toContain('Ce téléphone');
  });

  it('réordonne un rayon de la liste active', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /Supermarché/, expanded: false }));
    expect((screen.getByRole('button', { name: 'Monter Fruits & légumes' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Descendre Fruits & légumes' }));
    expect(current?.lists[0]?.aisleOrder.slice(0, 2)).toEqual(['boulangerie', 'fruits-legumes']);
    const rows = within(screen.getByRole('list', { name: /Ordre des rayons/ })).getAllByRole('listitem');
    expect(rows[0]?.textContent).toContain('Boulangerie');
    fireEvent.click(screen.getByRole('button', { name: 'Monter Fruits & légumes' }));
    expect(current?.lists[0]?.aisleOrder.slice(0, 2)).toEqual(['fruits-legumes', 'boulangerie']);
  });

  it('change le thème et les portions par défaut', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Automatique' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Sombre' }));
    expect(current?.settings.theme).toBe('sombre');
    expect(screen.getByRole('button', { name: 'Sombre' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Plus (portions par défaut)' }));
    expect(current?.settings.defaultServings).toBe(5);
  });

  it('indique la sauvegarde automatique et la version', () => {
    setup();
    expect(screen.getByText('Enregistré sur ce téléphone')).toBeTruthy();
    expect(screen.getByText(/^version \d+\.\d+\.\d+/)).toBeTruthy();
  });

  it('importe une sauvegarde valide après confirmation', async () => {
    const other = initialState(new Date(), [], makeIds('o'));
    other.settings.householdName = 'Les Durand';
    other.lists[0]?.items.push({ id: 'x', name: 'Café', key: 'cafe', quantity: null, aisle: 'epicerie-sucree', note: '', checked: false, addedBy: null, addedAt: 0, checkedAt: null, fromRecipes: [], urgent: false });
    other.trips.push({ id: 't', listId: other.activeListId, listName: 'Supermarché', at: 1, items: [] });
    setup();
    pickFile(toExportFile(other, Date.now()));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Remplacer toutes les données de ce téléphone ?')).toBeTruthy();
    const summary = within(dialog).getByRole('list', { name: 'Contenu de la sauvegarde' });
    expect(summary.textContent).toContain('1 liste');
    expect(summary.textContent).toContain('1 article');
    expect(summary.textContent).toContain('1 course');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remplacer' }));
    expect(current?.settings.householdName).toBe('Les Durand');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Les Durand');
    expect(screen.getByText('Sauvegarde importée')).toBeTruthy();
  });

  it('refuse un fichier invalide sans rien changer', async () => {
    setup();
    pickFile(JSON.stringify({ app: 'autre', state: {} }), 'n-importe.json');
    await screen.findByText(/Import impossible/);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(current?.settings.householdName).toBe('Notre foyer');

    pickFile('{pas du json');
    await waitFor(() => expect(screen.getAllByText(/Import impossible : fichier illisible/).length).toBeGreaterThan(0));
  });
});
