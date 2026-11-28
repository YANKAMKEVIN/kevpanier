import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import type { AppState } from '../../src/domain/types';
import { StoreProvider } from '../../src/ui/store';
import { Toasts } from '../../src/ui/components/Toasts';
import { MenuScreen } from '../../src/ui/screens/MenuScreen';
import { KEY, type KV } from '../../src/storage/persist';

function memoryKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function saved(kv: { data: Map<string, string> }): AppState {
  const raw = kv.data.get(KEY);
  if (!raw) throw new Error('rien de sauvegardé');
  return JSON.parse(raw) as AppState;
}

function setup() {
  const kv = memoryKV();
  const onOpenList = vi.fn();
  render(
    <StoreProvider kv={kv}>
      <MenuScreen onOpenList={onOpenList} />
      <Toasts />
    </StoreProvider>,
  );
  return { kv, onOpenList };
}

const dialog = () => screen.getByRole('dialog');

function placeLasagnesMondayLunch() {
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter un repas, lundi midi' }));
  const d = dialog();
  fireEvent.input(within(d).getByRole('searchbox'), { target: { value: 'lasagne' } });
  fireEvent.click(within(d).getByRole('button', { name: /^Lasagnes/ }));
}

afterEach(() => cleanup());

describe('MenuScreen', () => {
  it('affiche la semaine, l’état vide et un bouton de revue désactivé', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Semaine du /);
    expect(screen.getByText('Une semaine à inventer')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Ajouter les ingrédients à la liste/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole('button', { name: /^Ajouter un repas/ })).toHaveLength(14);
  });

  it('place une recette sur un créneau avec la recherche insensible aux accents', async () => {
    const { kv } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un repas, mardi soir' }));
    const d = dialog();
    fireEvent.input(within(d).getByRole('searchbox'), { target: { value: 'GRATIN DAUPHINOIS' } });
    const choices = within(d).getAllByRole('button', { name: /Gratin dauphinois/ });
    fireEvent.click(choices[0] as HTMLElement);

    expect(screen.queryByRole('dialog')).toBeNull();
    const slot = screen.getByRole('button', { name: /^Gratin dauphinois, mardi soir, 4 portions/ });
    expect(slot).toBeTruthy();
    expect(screen.queryByText('Une semaine à inventer')).toBeNull();
    await waitFor(() => expect(saved(kv).plan.meals).toEqual([expect.objectContaining({ day: 'mardi', meal: 'soir', recipeId: 'r-gratin-dauphinois', servings: 4 })]));

    // Réglage des portions depuis le créneau.
    fireEvent.click(slot);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Plus (portions)' }));
    await waitFor(() => expect(saved(kv).plan.meals[0]?.servings).toBe(5));
  });

  it('complète les soirs et permet d’annuler', async () => {
    const { kv } = setup();
    fireEvent.click(screen.getByRole('button', { name: /Compléter les soirs/ }));
    expect(screen.getAllByRole('button', { name: /soir, 4 portions/ })).toHaveLength(7);
    expect(screen.getAllByRole('button', { name: /^Ajouter un repas, \w+ midi$/ })).toHaveLength(7);
    expect(screen.getByText('7 soirs complétés')).toBeTruthy();
    await waitFor(() => expect(saved(kv).plan.meals.filter((m) => m.meal === 'soir')).toHaveLength(7));
    const ids = new Set(saved(kv).plan.meals.map((m) => m.recipeId));
    expect(ids.size).toBe(7);

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.getAllByRole('button', { name: /^Ajouter un repas/ })).toHaveLength(14);
  });

  it('passe en revue les ingrédients puis les ajoute à la liste active', async () => {
    const { kv, onOpenList } = setup();
    placeLasagnesMondayLunch();
    fireEvent.click(screen.getByRole('button', { name: /Ajouter les ingrédients à la liste/ }));

    const d = dialog();
    const beef = within(d).getByRole('checkbox', { name: /Bœuf haché/ }) as HTMLInputElement;
    const salt = within(d).getByRole('checkbox', { name: /Sel/ }) as HTMLInputElement;
    expect(beef.checked).toBe(true);
    expect(salt.checked).toBe(false);
    expect(within(d).getByRole('region', { name: 'Boucherie & volaille' })).toBeTruthy();

    // On retire le beurre, on garde l'ail (placard coché à la main).
    fireEvent.click(within(d).getByRole('checkbox', { name: /Beurre/ }));
    fireEvent.click(within(d).getByRole('checkbox', { name: /^Ail/ }));
    const add = within(d).getByRole('button', { name: /^Ajouter \d+ ingrédients$/ });
    const n = Number(/(\d+)/.exec(add.textContent ?? '')?.[1]);
    expect(n).toBe(8);
    fireEvent.click(add);

    expect(onOpenList).toHaveBeenCalledOnce();
    expect(screen.getByText('8 ingrédients ajoutés à Supermarché')).toBeTruthy();
    await waitFor(() => expect(saved(kv).lists[0]?.items).toHaveLength(8));
    const items = saved(kv).lists[0]?.items ?? [];
    const names = items.map((i) => i.name);
    expect(names).toContain('Bœuf haché');
    expect(names).toContain('Ail');
    expect(names).not.toContain('Sel');
    expect(names).not.toContain('Beurre');
    const beefItem = items.find((i) => i.name === 'Bœuf haché');
    expect(beefItem?.quantity).toEqual({ amount: 500, unit: 'g' });
    expect(beefItem?.fromRecipes).toEqual(['r-lasagnes']);
    expect(beefItem?.aisle).toBe('boucherie');
  });

  it('crée une recette du foyer et la place sur le créneau d’origine', async () => {
    const { kv } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Créer une recette' }));
    let d = dialog();
    fireEvent.input(within(d).getByRole('textbox', { name: 'Nom' }), { target: { value: 'hachis de mamie' } });
    fireEvent.click(within(d).getByRole('radio', { name: '🥧' }));
    fireEvent.click(within(d).getByRole('button', { name: 'rapide' }));
    fireEvent.input(within(d).getByRole('textbox', { name: /Ingrédients/ }), { target: { value: '500 g de bœuf haché\n2 oignons\n1 kg de pommes de terre\nsel' } });

    const preview = within(d).getByRole('region', { name: 'Aperçu des ingrédients' });
    expect(within(preview).getByText('500 g')).toBeTruthy();
    expect(within(preview).getByText('1 kg')).toBeTruthy();
    expect((within(preview).getByRole('button', { name: 'Sel : produit de placard' }) as HTMLElement).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(within(d).getByRole('button', { name: 'Enregistrer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const library = screen.getByRole('region', { name: /Nos recettes/ });
    expect(within(library).getByText('Hachis de mamie')).toBeTruthy();

    await waitFor(() => expect(saved(kv).recipes.some((r) => r.name === 'Hachis de mamie')).toBe(true));
    const r = saved(kv).recipes.find((x) => x.name === 'Hachis de mamie');
    expect(r).toMatchObject({ emoji: '🥧', builtin: false, servings: 4, tags: ['rapide'] });
    expect(r?.id.startsWith('r-')).toBe(true);
    expect(r?.ingredients).toEqual([
      { name: 'bœuf haché', quantity: { amount: 500, unit: 'g' }, aisle: 'boucherie' },
      { name: 'oignons', quantity: { amount: 2, unit: 'pièce' }, aisle: 'fruits-legumes' },
      { name: 'pommes de terre', quantity: { amount: 1, unit: 'kg' }, aisle: 'fruits-legumes' },
      { name: 'sel', quantity: null, aisle: 'epicerie-salee', pantry: true },
    ]);

    // Depuis un créneau, la recette trouvée par la recherche se place directement.
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un repas, jeudi soir' }));
    d = dialog();
    fireEvent.input(within(d).getByRole('searchbox'), { target: { value: 'hachis' } });
    fireEvent.click(within(d).getByRole('button', { name: /Hachis de mamie\s*Maison/ }));
    expect(screen.getByRole('button', { name: /^Hachis de mamie, jeudi soir/ })).toBeTruthy();

    // Suppression avec annulation : la recette et son créneau reviennent.
    fireEvent.click(within(library).getByRole('button', { name: 'Supprimer Hachis de mamie' }));
    expect(screen.queryByRole('button', { name: /^Hachis de mamie, jeudi soir/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.getByRole('button', { name: /^Hachis de mamie, jeudi soir/ })).toBeTruthy();
  });

  it('ouvre une nouvelle semaine et restaure l’ancienne sur annulation', () => {
    setup();
    placeLasagnesMondayLunch();
    const before = screen.getByRole('heading', { level: 1 }).textContent;
    fireEvent.click(screen.getByRole('button', { name: /Nouvelle semaine/ }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(before);
    expect(screen.queryByRole('button', { name: /^Lasagnes, lundi midi/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(before);
    expect(screen.getByRole('button', { name: /^Lasagnes, lundi midi/ })).toBeTruthy();
  });
});
