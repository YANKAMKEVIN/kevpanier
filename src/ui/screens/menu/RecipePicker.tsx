import { useMemo, useState } from 'preact/hooks';
import type { Id, Recipe } from '../../../domain/types';
import { Sheet } from '../../components/Sheet';
import { IconChevronLeft, IconChevronRight, IconEdit, IconPlus, IconSearch } from '../../icons/icons';
import { RecipeDetail } from './RecipeDetail';
import { MEAL_LABEL, allTags, dayLabel, formatMinutes, searchRecipes, type Slot } from './logic';

interface Props {
  slot: Slot;
  recipes: readonly Recipe[];
  /** Recettes déjà au menu cette semaine (signalées dans la liste). */
  planned: ReadonlySet<Id>;
  servings: number;
  onChoose: (recipe: Recipe) => void;
  /** Ouvre l'éditeur : recette à modifier, à personnaliser (intégrée) ou nouvelle avec un nom proposé. */
  onEdit: (recipe: Recipe | null, presetName: string) => void;
  onClose: () => void;
}

/** Feuille de choix d'une recette pour un créneau : recherche, filtres par étiquette, fiche détaillée. */
export function RecipePicker({ slot, recipes, planned, servings, onChoose, onEdit, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Recipe | null>(null);
  const tagList = useMemo(() => allTags(recipes), [recipes]);
  const results = useMemo(() => searchRecipes(recipes, query, tags), [recipes, query, tags]);
  const slotLabel = `${dayLabel(slot.day)} ${MEAL_LABEL[slot.meal].toLowerCase()}`;

  const toggleTag = (t: string) => setTags((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]));

  if (viewing) {
    return (
      <Sheet title={viewing.name} label={`Recette : ${viewing.name}`} onClose={onClose}>
        <div class="menu-sheet">
          <button type="button" class="btn ghost small menu-back" onClick={() => setViewing(null)} autofocus>
            <IconChevronLeft /> Toutes les recettes
          </button>
          <RecipeDetail recipe={viewing} servings={servings} />
          <div class="row-actions">
            <button type="button" class="btn" onClick={() => onEdit(viewing, '')}>
              <IconEdit /> {viewing.builtin ? 'Personnaliser' : 'Modifier'}
            </button>
            <button type="button" class="btn primary" onClick={() => onChoose(viewing)}>
              Choisir pour {slotLabel.toLowerCase()}
            </button>
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={slotLabel} label={`Choisir une recette pour ${slotLabel.toLowerCase()}`} onClose={onClose}>
      <div class="menu-sheet menu-picker">
        <p class="menu-sheet-lead" tabIndex={-1} autofocus>
          Que mange-t-on ? {countLabel(results.length)}
        </p>
        <label class="menu-search">
          <IconSearch width={20} height={20} />
          <span class="sr-only">Rechercher une recette</span>
          <input class="input" type="search" value={query} placeholder="Lasagnes, poulet, rapide…" onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
        </label>
        <div class="chips menu-tag-filters" role="group" aria-label="Filtrer par étiquette">
          {tagList.map((t) => (
            <button key={t} type="button" class="chip" aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)}>
              {t}
            </button>
          ))}
        </div>

        {results.length === 0 ? (
          <div class="menu-no-result">
            <p>Aucune recette ne correspond{query.trim() ? ` à « ${query.trim()} »` : ''}.</p>
            <button type="button" class="btn" onClick={() => onEdit(null, query.trim())}>
              <IconPlus /> {query.trim() ? `Créer « ${query.trim()} »` : 'Créer une recette'}
            </button>
          </div>
        ) : (
          <ul class="menu-recipe-list" aria-label="Recettes">
            {results.map((r) => (
              <li key={r.id} class="menu-recipe-row">
                <button type="button" class="menu-recipe-pick" onClick={() => onChoose(r)}>
                  <span class="menu-recipe-emoji" aria-hidden="true">
                    {r.emoji}
                  </span>
                  <span class="menu-recipe-text">
                    <span class="menu-recipe-name">
                      {r.name}
                      {!r.builtin && <span class="menu-tag house">Maison</span>}
                    </span>
                    <span class="menu-recipe-sub">
                      {formatMinutes(r.minutes)}
                      {r.tags.length > 0 && ` · ${r.tags.join(' · ')}`}
                    </span>
                    {planned.has(r.id) && <span class="menu-recipe-planned">déjà au menu</span>}
                  </span>
                </button>
                <button type="button" class="icon-btn" aria-label={`Voir la recette ${r.name}`} onClick={() => setViewing(r)}>
                  <IconChevronRight />
                </button>
              </li>
            ))}
          </ul>
        )}
        {results.length > 0 && (
          <button type="button" class="btn ghost block" onClick={() => onEdit(null, '')}>
            <IconPlus /> Créer une recette
          </button>
        )}
      </div>
    </Sheet>
  );
}

function countLabel(n: number): string {
  return n > 1 ? `${n} recettes.` : n === 1 ? '1 recette.' : '';
}
