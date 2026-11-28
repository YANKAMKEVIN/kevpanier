import { useCallback, useMemo, useState } from 'preact/hooks';
import type { Day, Id, Meal, PlannedMeal, Recipe } from '../../domain/types';
import { DAYS, MEALS } from '../../domain/types';
import { useStore } from '../store';
import { autoFill } from '../../domain/menu';
import { dateOfDay, isoDate, shortDate } from '../../domain/dates';
import { newId } from '../../domain/id';
import { PlateIllustration } from '../components/Illustrations';
import { IconBasket, IconRefresh, IconSparkle } from '../icons/icons';
import { DayCard } from './menu/DayCard';
import { RecipePicker } from './menu/RecipePicker';
import { MealSheet } from './menu/MealSheet';
import { ReviewSheet } from './menu/ReviewSheet';
import { RecipeEditor } from './menu/RecipeEditor';
import { RecipeLibrary } from './menu/RecipeLibrary';
import { nextWeekOf, plural, type Slot } from './menu/logic';

type SheetState =
  | { kind: 'picker'; slot: Slot; replacing: PlannedMeal | null }
  | { kind: 'meal'; mealId: Id }
  | { kind: 'review' }
  | { kind: 'editor'; recipe: Recipe | null; presetName: string; slot: Slot | null; replacing: PlannedMeal | null };

const SLOTS_PER_WEEK = DAYS.length * MEALS.length;

/** Menus de la semaine : grille des repas, sélecteur de recettes et passage vers la liste de courses. */
export function MenuScreen({ onOpenList }: { onOpenList: () => void }) {
  const { state, dispatch, toast } = useStore();
  const { plan, recipes, settings } = state;
  const [sheet, setSheet] = useState<SheetState | null>(null);
  // Fermeture stable : la feuille ne doit pas reprendre le focus à chaque modification de l'état.
  const close = useCallback(() => setSheet(null), []);

  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const plannedIds = useMemo(() => new Set(plan.meals.map((m) => m.recipeId)), [plan.meals]);
  const mealCount = plan.meals.filter((m) => byId.has(m.recipeId)).length;
  const todayIso = isoDate(new Date());
  const weekStart = dateOfDay(plan.weekOf, 'lundi');

  const place = (slot: Slot, recipe: Recipe, replacing: PlannedMeal | null) => {
    dispatch({ type: 'plan/set', id: replacing?.id ?? newId(), day: slot.day, meal: slot.meal, recipeId: recipe.id, servings: replacing?.servings ?? settings.defaultServings });
    setSheet(null);
  };

  const openSlot = (day: Day, meal: Meal, planned: PlannedMeal | null) => setSheet(planned ? { kind: 'meal', mealId: planned.id } : { kind: 'picker', slot: { day, meal }, replacing: null });

  const fillEvenings = () => {
    const proposals = autoFill(plan, recipes, Date.now() & 0x7fffffff, settings.defaultServings, ['soir']);
    if (proposals.length === 0) {
      toast({ text: 'Tous les soirs sont déjà prévus.' });
      return;
    }
    const ids = proposals.map((p) => {
      const id = newId();
      dispatch({ type: 'plan/set', id, ...p });
      return id;
    });
    toast({
      text: `${plural(ids.length, 'soir')} ${ids.length > 1 ? 'complétés' : 'complété'}`,
      undo: () => ids.forEach((mealId) => dispatch({ type: 'plan/remove', mealId })),
    });
  };

  const newWeek = () => {
    const previous = plan;
    const weekOf = nextWeekOf(plan.weekOf, new Date());
    dispatch({ type: 'plan/clear', weekOf });
    toast({
      text: `Nouvelle semaine du ${shortDate(dateOfDay(weekOf, 'lundi'))}`,
      undo: () => {
        dispatch({ type: 'plan/clear', weekOf: previous.weekOf });
        for (const m of previous.meals) dispatch({ type: 'plan/set', id: m.id, day: m.day, meal: m.meal, recipeId: m.recipeId, servings: m.servings });
      },
    });
  };

  const openEditor = (recipe: Recipe | null, presetName = '', slot: Slot | null = null, replacing: PlannedMeal | null = null) => setSheet({ kind: 'editor', recipe, presetName, slot, replacing });

  return (
    <div class="menu-screen">
      <header class="screen-head">
        <div>
          <p class="eyebrow">Menus de la semaine</p>
          <h1 class="title">
            Semaine du <em>{shortDate(weekStart)}</em>
          </h1>
        </div>
        <button type="button" class="btn small menu-new-week" onClick={newWeek}>
          <IconRefresh /> Nouvelle semaine
        </button>
      </header>

      {mealCount === 0 && (
        <div class="empty menu-empty">
          <PlateIllustration />
          <h3>Une semaine à inventer</h3>
          <p>Touchez un créneau pour choisir un plat, ou laissez Panier proposer les dîners. Les ingrédients rejoindront la liste en un geste.</p>
        </div>
      )}

      <div class="menu-summary card">
        <div class="menu-summary-top">
          <span class="menu-summary-count">
            <strong>{mealCount}</strong> / {SLOTS_PER_WEEK} repas prévus
          </span>
          <button type="button" class="btn small clay menu-fill" onClick={fillEvenings}>
            <IconSparkle /> Compléter les soirs
          </button>
        </div>
        <div class="menu-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${mealCount / SLOTS_PER_WEEK})` }} />
        </div>
        <button type="button" class="btn primary block" disabled={mealCount === 0} onClick={() => setSheet({ kind: 'review' })}>
          <IconBasket /> Ajouter les ingrédients à la liste
        </button>
      </div>

      <div class="menu-week">
        {DAYS.map((day) => {
          const date = dateOfDay(plan.weekOf, day);
          const iso = isoDate(date);
          return <DayCard key={day} day={day} date={date} today={iso === todayIso} past={iso < todayIso} meals={plan.meals.filter((m) => m.day === day)} recipes={byId} onSlot={openSlot} />;
        })}
      </div>

      <RecipeLibrary onCreate={() => openEditor(null)} onEdit={(r) => openEditor(r)} />

      {sheet?.kind === 'picker' && (
        <RecipePicker
          slot={sheet.slot}
          recipes={recipes}
          planned={plannedIds}
          servings={sheet.replacing?.servings ?? settings.defaultServings}
          onChoose={(r) => place(sheet.slot, r, sheet.replacing)}
          onEdit={(r, name) => openEditor(r, name, sheet.slot, sheet.replacing)}
          onClose={close}
        />
      )}
      {sheet?.kind === 'meal' && (
        <MealSheet
          mealId={sheet.mealId}
          onChange={(m) => setSheet({ kind: 'picker', slot: { day: m.day, meal: m.meal }, replacing: m })}
          onEditRecipe={(r) => {
            const m = plan.meals.find((x) => x.id === sheet.mealId) ?? null;
            openEditor(r, '', m ? { day: m.day, meal: m.meal } : null, m);
          }}
          onClose={close}
        />
      )}
      {sheet?.kind === 'review' && (
        <ReviewSheet
          onClose={close}
          onDone={() => {
            setSheet(null);
            onOpenList();
          }}
        />
      )}
      {sheet?.kind === 'editor' && (
        <RecipeEditor
          initial={sheet.recipe}
          presetName={sheet.presetName}
          onClose={close}
          onSaved={(r) => {
            // Créée ou personnalisée depuis un créneau : elle y prend place directement.
            if (sheet.slot && (sheet.replacing === null || sheet.replacing.recipeId !== r.id)) place(sheet.slot, r, sheet.replacing);
            else setSheet(null);
          }}
        />
      )}
    </div>
  );
}
