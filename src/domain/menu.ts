import type { Aisle, Id, MealPlan, Quantity, Recipe } from './types';
import { DAYS, MEALS } from './types';
import { add, compatible, scale } from './quantity';
import { itemKey } from './text';

export interface PlanLine {
  key: string;
  name: string;
  aisle: Aisle;
  quantity: Quantity | null;
  recipes: Id[];
  /** Produit de placard : affiché décoché par défaut. */
  pantry: boolean;
}

/**
 * Agrège les ingrédients de tous les repas du menu, mis à l'échelle du nombre de convives,
 * en additionnant les quantités compatibles (200 g + 0,5 kg → 700 g).
 */
export function planIngredients(plan: MealPlan, recipes: readonly Recipe[]): PlanLine[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const lines: PlanLine[] = [];
  const meals = plan.meals.slice().sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));
  for (const meal of meals) {
    const recipe = byId.get(meal.recipeId);
    if (!recipe) continue;
    const factor = meal.servings / Math.max(1, recipe.servings);
    for (const ing of recipe.ingredients) {
      const key = itemKey(ing.name);
      const q = ing.quantity ? scale(ing.quantity, factor) : null;
      const line = lines.find((l) => l.key === key && (l.quantity === null || q === null || compatible(l.quantity, q)));
      if (line) {
        if (line.quantity && q) line.quantity = add(line.quantity, q);
        else line.quantity = line.quantity ?? q;
        if (!line.recipes.includes(recipe.id)) line.recipes.push(recipe.id);
        line.pantry = line.pantry && !!ing.pantry;
      } else {
        lines.push({ key, name: ing.name, aisle: ing.aisle, quantity: q, recipes: [recipe.id], pantry: !!ing.pantry });
      }
    }
  }
  return lines;
}

/**
 * Propose un menu équilibré pour les repas encore vides : évite de répéter une recette,
 * alterne les tags et privilégie les plats rapides en semaine. Déterministe pour une graine donnée.
 */
export function autoFill(plan: MealPlan, recipes: readonly Recipe[], seed: number, servings: number, slots: readonly (typeof MEALS)[number][] = MEALS): { day: (typeof DAYS)[number]; meal: (typeof MEALS)[number]; recipeId: Id; servings: number }[] {
  const mains = recipes.filter((r) => !r.tags.includes('dessert'));
  if (mains.length === 0) return [];
  let s = seed >>> 0 || 1;
  const rand = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10_000) / 10_000;
  };
  const used = new Set(plan.meals.map((m) => m.recipeId));
  const out: ReturnType<typeof autoFill> = [];
  for (const day of DAYS) {
    for (const meal of slots) {
      if (plan.meals.some((m) => m.day === day && m.meal === meal)) continue;
      const weekday = DAYS.indexOf(day) < 5;
      const pool = mains.filter((r) => !used.has(r.id));
      const candidates = (pool.length ? pool : mains).map((r) => ({
        r,
        w: rand() + (weekday && r.minutes <= 30 ? 0.4 : 0) + (!weekday && r.minutes > 45 ? 0.3 : 0) + (meal === 'soir' && r.tags.includes('rapide') ? 0.2 : 0),
      }));
      candidates.sort((a, b) => b.w - a.w);
      const pick = candidates[0]?.r;
      if (!pick) continue;
      used.add(pick.id);
      out.push({ day, meal, recipeId: pick.id, servings });
    }
  }
  return out;
}
