import type { Day, Id, Meal, PlannedMeal, Recipe } from '../../../domain/types';
import { MEALS } from '../../../domain/types';
import { shortDate } from '../../../domain/dates';
import { IconPlus, IconTimer, IconUsers } from '../../icons/icons';
import { MEAL_LABEL, dayLabel, formatMinutes } from './logic';

interface Props {
  day: Day;
  date: Date;
  today: boolean;
  past: boolean;
  meals: readonly PlannedMeal[];
  recipes: ReadonlyMap<Id, Recipe>;
  onSlot: (day: Day, meal: Meal, planned: PlannedMeal | null) => void;
}

/** Carte d'un jour : date réelle et créneaux midi / soir côte à côte. */
export function DayCard({ day, date, today, past, meals, recipes, onSlot }: Props) {
  const label = `${dayLabel(day)} ${shortDate(date)}`;
  return (
    <section class={`menu-day card${today ? ' is-today' : ''}${past ? ' is-past' : ''}`} aria-label={today ? `${label}, aujourd’hui` : label}>
      <header class="menu-day-head">
        <h3>
          <span class="menu-day-name">{dayLabel(day)}</span>
          <span class="menu-day-date">{shortDate(date)}</span>
        </h3>
        {today && <span class="menu-today">Aujourd’hui</span>}
      </header>
      <div class="menu-slots">
        {MEALS.map((meal) => {
          const planned = meals.find((m) => m.meal === meal) ?? null;
          const recipe = planned ? recipes.get(planned.recipeId) : undefined;
          if (!planned || !recipe) {
            return (
              <button key={meal} type="button" class="menu-slot empty" onClick={() => onSlot(day, meal, null)} aria-label={`Ajouter un repas, ${day} ${meal}`}>
                <span class="menu-slot-label">{MEAL_LABEL[meal]}</span>
                <span class="menu-slot-add">
                  <IconPlus width={18} height={18} /> Ajouter
                </span>
              </button>
            );
          }
          return (
            <button key={meal} type="button" class="menu-slot filled" onClick={() => onSlot(day, meal, planned)} aria-label={`${recipe.name}, ${day} ${meal}, ${planned.servings} portions. Modifier`}>
              <span class="menu-slot-label">{MEAL_LABEL[meal]}</span>
              <span class="menu-slot-body">
                <span class="menu-slot-emoji" aria-hidden="true">
                  {recipe.emoji}
                </span>
                <span class="menu-slot-name">{recipe.name}</span>
              </span>
              <span class="menu-slot-meta" aria-hidden="true">
                <span>
                  <IconTimer width={14} height={14} />
                  {formatMinutes(recipe.minutes)}
                </span>
                <span>
                  <IconUsers width={14} height={14} />
                  {planned.servings}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
