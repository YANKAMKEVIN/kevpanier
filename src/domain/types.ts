/**
 * Modèle de données de Panier.
 * Tout ce qui est persisté vit dans `AppState` et passe par les migrations
 * de `storage/schema.ts`. Les identifiants sont des chaînes opaques.
 */

export type Id = string;

/** Rayons du magasin. L'ordre par défaut suit un parcours classique de supermarché français. */
export const AISLES = [
  'fruits-legumes',
  'boulangerie',
  'cremerie',
  'boucherie',
  'poissonnerie',
  'traiteur',
  'epicerie-salee',
  'epicerie-sucree',
  'monde',
  'surgeles',
  'boissons',
  'bebe',
  'hygiene',
  'entretien',
  'animaux',
  'maison',
  'autre',
] as const;

export type Aisle = (typeof AISLES)[number];

export const UNITS = ['pièce', 'g', 'kg', 'ml', 'cl', 'l', 'paquet', 'boîte', 'bouteille', 'pot', 'tranche', 'botte', 'sachet', 'c. à soupe', 'c. à café'] as const;
export type Unit = (typeof UNITS)[number];

export interface Quantity {
  amount: number;
  unit: Unit;
}

export interface Member {
  id: Id;
  name: string;
  /** Teinte de la pastille, index dans la palette `MEMBER_COLORS`. */
  color: number;
}

export interface Item {
  id: Id;
  name: string;
  /** Clé normalisée (minuscules, sans accents, singulier) servant aux fusions et aux statistiques. */
  key: string;
  quantity: Quantity | null;
  aisle: Aisle;
  note: string;
  checked: boolean;
  addedBy: Id | null;
  addedAt: number;
  checkedAt: number | null;
  /** Recettes du menu ayant généré cette ligne (pour l'affichage « pour : lasagnes, crêpes »). */
  fromRecipes: Id[];
  urgent: boolean;
}

export interface ShoppingList {
  id: Id;
  name: string;
  emoji: string;
  items: Item[];
  /** Ordre des rayons propre à ce magasin. */
  aisleOrder: Aisle[];
  createdAt: number;
}

/** Une course terminée : ce qui a été acheté, quand, dans quelle liste. */
export interface Trip {
  id: Id;
  listId: Id;
  listName: string;
  at: number;
  items: { key: string; name: string; quantity: Quantity | null; aisle: Aisle }[];
}

export interface Ingredient {
  name: string;
  /** Quantité pour `Recipe.servings` portions. `null` = « un peu de ». */
  quantity: Quantity | null;
  aisle: Aisle;
  /** Ingrédient de placard (sel, huile…) : proposé mais décoché par défaut. */
  pantry?: boolean;
}

export interface Recipe {
  id: Id;
  name: string;
  emoji: string;
  servings: number;
  minutes: number;
  tags: string[];
  ingredients: Ingredient[];
  /** `true` pour les recettes livrées avec l'appli. */
  builtin: boolean;
}

export const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const;
export type Day = (typeof DAYS)[number];
export const MEALS = ['midi', 'soir'] as const;
export type Meal = (typeof MEALS)[number];

export interface PlannedMeal {
  id: Id;
  day: Day;
  meal: Meal;
  recipeId: Id;
  servings: number;
}

export interface MealPlan {
  /** Lundi de la semaine planifiée, au format AAAA-MM-JJ. */
  weekOf: string;
  meals: PlannedMeal[];
}

export interface Settings {
  householdName: string;
  defaultServings: number;
  theme: 'auto' | 'clair' | 'sombre';
  /** Membre qui utilise cet appareil. */
  me: Id | null;
}

export interface AppState {
  version: number;
  lists: ShoppingList[];
  activeListId: Id;
  members: Member[];
  trips: Trip[];
  recipes: Recipe[];
  plan: MealPlan;
  settings: Settings;
  /** Noms saisis au moins une fois : alimente l'autocomplétion et mémorise le rayon choisi. */
  memory: Record<string, { name: string; aisle: Aisle; unit: Unit | null }>;
}
