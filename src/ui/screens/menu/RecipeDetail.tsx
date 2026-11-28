import type { Recipe } from '../../../domain/types';
import { formatQuantity, scale } from '../../../domain/quantity';
import { capitalize } from '../../../domain/text';
import { AisleBadge, IconTimer, IconUsers } from '../../icons/icons';
import { formatMinutes, plural } from './logic';

/** En-tête compact d'une recette : emoji, durée, portions, étiquettes. */
export function RecipeMeta({ recipe, servings }: { recipe: Recipe; servings?: number | undefined }) {
  return (
    <div class="menu-recipe-meta">
      <span>
        <IconTimer width={16} height={16} /> {formatMinutes(recipe.minutes)}
      </span>
      <span>
        <IconUsers width={16} height={16} /> {plural(servings ?? recipe.servings, 'portion')}
      </span>
      {!recipe.builtin && <span class="menu-tag house">Maison</span>}
      {recipe.tags.map((t) => (
        <span class="menu-tag" key={t}>
          {t}
        </span>
      ))}
    </div>
  );
}

/** Liste des ingrédients, mise à l'échelle du nombre de portions demandé. */
export function RecipeDetail({ recipe, servings }: { recipe: Recipe; servings?: number | undefined }) {
  const factor = (servings ?? recipe.servings) / Math.max(1, recipe.servings);
  return (
    <div class="menu-detail">
      <div class="menu-detail-hero">
        <span class="menu-detail-emoji" aria-hidden="true">
          {recipe.emoji}
        </span>
        <RecipeMeta recipe={recipe} servings={servings} />
      </div>
      <h3 class="menu-mini-title">Ingrédients</h3>
      <ul class="menu-ing-list card">
        {recipe.ingredients.map((ing, i) => (
          <li key={`${ing.name}-${i}`} class="menu-ing">
            <AisleBadge aisle={ing.aisle} size={28} />
            <span class="menu-ing-name">
              {capitalize(ing.name)}
              {ing.pantry && <span class="menu-pantry">placard</span>}
            </span>
            <span class="menu-ing-qty">{ing.quantity ? formatQuantity(scale(ing.quantity, factor)) : 'un peu'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
