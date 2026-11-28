import type { Aisle, Day, Ingredient, Meal, Recipe } from '../../../domain/types';
import { AISLES } from '../../../domain/types';
import { mondayOf, isoDate } from '../../../domain/dates';
import { parseEntry } from '../../../domain/parse';
import { formatQuantity } from '../../../domain/quantity';
import { capitalize, fold, itemKey } from '../../../domain/text';

/** Un créneau du menu : un jour, un repas. */
export interface Slot {
  day: Day;
  meal: Meal;
}

export const MEAL_LABEL: Record<Meal, string> = { midi: 'Midi', soir: 'Soir' };

/** « 1 ingrédient », « 3 ingrédients » ; `plural` pour les pluriels irréguliers. */
export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return `${n} ${n > 1 ? pluralForm : singular}`;
}

/** « 25 min », « 1 h », « 1 h 30 ». */
export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

/** Ajoute `n` jours à une date AAAA-MM-JJ (heure locale). */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const x = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  x.setDate(x.getDate() + n);
  return isoDate(x);
}

/**
 * Semaine à ouvrir avec « Nouvelle semaine » : la semaine en cours si le menu porte
 * sur une semaine passée, sinon la semaine qui suit celle du menu.
 */
export function nextWeekOf(planWeekOf: string, now: Date): string {
  const current = mondayOf(now);
  return current > planWeekOf ? current : addDays(planWeekOf, 7);
}

/** Étiquettes proposées dans l'éditeur, même si aucune recette ne les porte encore. */
export const PRESET_TAGS = ['rapide', 'enfants', 'végétarien', 'économique', 'four', 'mijoté', 'hiver', 'été', 'monde', 'dessert'] as const;

/** Étiquettes présentes dans les recettes, des plus fréquentes aux plus rares. */
export function allTags(recipes: readonly Recipe[]): string[] {
  const count = new Map<string, number>();
  for (const r of recipes) for (const t of r.tags) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([t]) => t);
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' });

/**
 * Recherche insensible aux accents et à la casse, sur le nom, les étiquettes et les ingrédients
 * (« poulet » trouve le curry). Toutes les étiquettes choisies doivent être présentes.
 * Les recettes du foyer passent en tête, puis ordre alphabétique.
 */
export function searchRecipes(recipes: readonly Recipe[], query: string, tags: readonly string[]): Recipe[] {
  const q = fold(query);
  return recipes
    .filter((r) => tags.every((t) => r.tags.includes(t)))
    .filter((r) => !q || fold(r.name).includes(q) || r.tags.some((t) => fold(t).includes(q)) || r.ingredients.some((i) => fold(i.name).includes(q)))
    .sort((a, b) => Number(a.builtin) - Number(b.builtin) || collator.compare(a.name, b.name));
}

const PANTRY = new Set(
  ['sel', 'poivre', 'huile', "huile d'olive", 'huile de tournesol', 'farine', 'sucre', 'sucre vanillé', 'vinaigre', 'vinaigre balsamique', 'muscade', 'ail', 'thym', 'laurier', 'cumin', 'paprika', 'curry', 'herbes de provence', 'bouillon cube', 'levure', 'cannelle', 'origan'].map(itemKey),
);

/** Produit de placard présumé (sel, huile, épices…) : décoché par défaut dans la revue. */
export function isPantry(name: string): boolean {
  return PANTRY.has(itemKey(name));
}

/** Ligne de texte qui redonne l'ingrédient une fois analysée : « 500 g de bœuf haché », « 2 oignon ». */
export function ingredientToLine(ing: Ingredient): string {
  const q = ing.quantity;
  if (!q) return ing.name;
  if (q.unit === 'pièce') return `${formatQuantity(q)} ${ing.name}`;
  const de = /^[aeiouyhéèêàâîôœ]/i.test(ing.name) ? "d'" : 'de ';
  return `${formatQuantity(q)} ${de}${ing.name}`;
}

export interface DraftIngredient {
  /** Clé de la ligne saisie (texte replié), stable tant que la ligne ne change pas. */
  key: string;
  line: string;
  ingredient: Ingredient;
}

/**
 * Analyse la saisie libre de l'éditeur, une ligne par ingrédient.
 * Une ligne identique à un ingrédient d'origine le reprend tel quel (rayon et unité « c. à soupe »
 * compris) ; sinon `parseEntry` lit la quantité et `resolve` trouve le rayon.
 */
export function parseIngredientLines(text: string, resolve: (name: string) => Aisle, originals: readonly Ingredient[] = [], pantryOverrides: Readonly<Record<string, boolean>> = {}): DraftIngredient[] {
  const known = new Map(originals.map((i) => [fold(ingredientToLine(i)), i]));
  const out: DraftIngredient[] = [];
  const seen = new Set<string>();
  for (const raw of text.split('\n')) {
    const line = raw.trim().replace(/^[-•*·]\s*/, '');
    if (!line) continue;
    const key = fold(line);
    if (seen.has(key)) continue;
    seen.add(key);
    const orig = known.get(key);
    let base: Ingredient;
    if (orig) {
      base = orig;
    } else {
      const p = parseEntry(line);
      base = { name: p.name, quantity: p.quantity, aisle: resolve(p.name), pantry: isPantry(p.name) };
    }
    const pantry = pantryOverrides[key] ?? !!base.pantry;
    const ingredient: Ingredient = { name: base.name, quantity: base.quantity, aisle: base.aisle, ...(pantry ? { pantry: true } : {}) };
    out.push({ key, line, ingredient });
  }
  return out;
}

/** Regroupe des lignes par rayon, dans l'ordre du magasin, en gardant leur position d'origine. */
export function groupByAisleOrder<T extends { aisle: Aisle }>(lines: readonly T[], order: readonly Aisle[]): { aisle: Aisle; entries: { line: T; index: number }[] }[] {
  const full = [...order, ...AISLES.filter((a) => !order.includes(a))];
  const groups = new Map<Aisle, { line: T; index: number }[]>();
  lines.forEach((line, index) => {
    const arr = groups.get(line.aisle) ?? [];
    arr.push({ line, index });
    groups.set(line.aisle, arr);
  });
  return full.filter((a) => groups.has(a)).map((aisle) => ({ aisle, entries: groups.get(aisle) ?? [] }));
}

export function dayLabel(day: Day): string {
  return capitalize(day);
}
