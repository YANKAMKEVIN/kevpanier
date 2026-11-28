import type { PlannedMeal, Recipe } from '../../../domain/types';
import { useStore } from '../../store';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { IconEdit, IconRefresh, IconTrash } from '../../icons/icons';
import { RecipeDetail } from './RecipeDetail';
import { MEAL_LABEL, dayLabel } from './logic';

interface Props {
  mealId: string;
  onChange: (planned: PlannedMeal) => void;
  onEditRecipe: (recipe: Recipe) => void;
  onClose: () => void;
}

/** Réglage d'un repas planifié : portions, changement de plat, retrait. */
export function MealSheet({ mealId, onChange, onEditRecipe, onClose }: Props) {
  const { state, dispatch, toast } = useStore();
  const planned = state.plan.meals.find((m) => m.id === mealId);
  const recipe = planned ? state.recipes.find((r) => r.id === planned.recipeId) : undefined;
  if (!planned || !recipe) return null;
  const slotLabel = `${dayLabel(planned.day)} ${MEAL_LABEL[planned.meal].toLowerCase()}`;

  const remove = () => {
    dispatch({ type: 'plan/remove', mealId: planned.id });
    toast({
      text: `${recipe.name} retiré du menu`,
      undo: () => dispatch({ type: 'plan/set', id: planned.id, day: planned.day, meal: planned.meal, recipeId: planned.recipeId, servings: planned.servings }),
    });
    onClose();
  };

  return (
    <Sheet title={recipe.name} label={`${recipe.name}, ${slotLabel.toLowerCase()}`} onClose={onClose}>
      <div class="menu-sheet">
        <p class="menu-sheet-lead">{slotLabel}</p>
        <div class="menu-servings card">
          <span>
            <strong>Portions</strong>
            <small>recette prévue pour {recipe.servings}</small>
          </span>
          <Stepper label="portions" value={planned.servings} min={1} max={20} onChange={(n) => dispatch({ type: 'plan/servings', mealId: planned.id, servings: n })} />
        </div>
        <RecipeDetail recipe={recipe} servings={planned.servings} />
        <div class="row-actions">
          <button type="button" class="btn danger" onClick={remove}>
            <IconTrash /> Retirer
          </button>
          <button type="button" class="btn" onClick={() => onChange(planned)}>
            <IconRefresh /> Changer
          </button>
        </div>
        <button type="button" class="btn ghost block menu-edit-recipe" onClick={() => onEditRecipe(recipe)}>
          <IconEdit /> {recipe.builtin ? 'Personnaliser cette recette' : 'Modifier la recette'}
        </button>
      </div>
    </Sheet>
  );
}
