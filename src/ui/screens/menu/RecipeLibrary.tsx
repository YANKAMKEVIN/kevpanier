import type { Recipe } from '../../../domain/types';
import { useStore } from '../../store';
import { IconEdit, IconPlus, IconTrash } from '../../icons/icons';
import { formatMinutes, plural } from './logic';

/** Supprime une recette du foyer, avec annulation (y compris les repas qu'elle occupait au menu). */
export function useRemoveRecipe(): (r: Recipe) => void {
  const { state, dispatch, toast } = useStore();
  return (r: Recipe) => {
    const affected = state.plan.meals.filter((m) => m.recipeId === r.id);
    dispatch({ type: 'recipe/remove', recipeId: r.id });
    toast({
      text: `Recette « ${r.name} » supprimée`,
      undo: () => {
        dispatch({ type: 'recipe/save', recipe: r });
        for (const m of affected) dispatch({ type: 'plan/set', id: m.id, day: m.day, meal: m.meal, recipeId: m.recipeId, servings: m.servings });
      },
    });
  };
}

/** Section « Nos recettes » : les recettes propres au foyer, modifiables. */
export function RecipeLibrary({ onCreate, onEdit }: { onCreate: () => void; onEdit: (r: Recipe) => void }) {
  const { state } = useStore();
  const remove = useRemoveRecipe();
  const mine = state.recipes.filter((r) => !r.builtin).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const builtinCount = state.recipes.length - mine.length;

  return (
    <section class="menu-library" aria-labelledby="menu-library-title">
      <h2 class="section-title" id="menu-library-title">
        Nos recettes <small>{mine.length > 0 ? plural(mine.length, 'recette') : ''}</small>
      </h2>
      {mine.length === 0 ? (
        <div class="menu-library-empty card">
          <span class="menu-library-emoji" aria-hidden="true">
            📒
          </span>
          <p>Le hachis de mamie, les crêpes du dimanche… Notez vos recettes de famille : leurs ingrédients rejoindront la liste en un geste.</p>
        </div>
      ) : (
        <ul class="menu-library-list">
          {mine.map((r) => (
            <li key={r.id} class="menu-library-row card">
              <span class="menu-recipe-emoji" aria-hidden="true">
                {r.emoji}
              </span>
              <span class="menu-recipe-text">
                <span class="menu-recipe-name">{r.name}</span>
                <span class="menu-recipe-sub">
                  {formatMinutes(r.minutes)} · {plural(r.ingredients.length, 'ingrédient')}
                  {r.tags.length > 0 && ` · ${r.tags.join(' · ')}`}
                </span>
              </span>
              <button type="button" class="icon-btn" aria-label={`Modifier ${r.name}`} onClick={() => onEdit(r)}>
                <IconEdit />
              </button>
              <button type="button" class="icon-btn menu-danger" aria-label={`Supprimer ${r.name}`} onClick={() => remove(r)}>
                <IconTrash />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" class="btn block menu-create" onClick={onCreate}>
        <IconPlus /> Créer une recette
      </button>
      {builtinCount > 0 && <p class="menu-hint center">Et {plural(builtinCount, 'recette')} de Panier à piocher depuis chaque créneau.</p>}
    </section>
  );
}
