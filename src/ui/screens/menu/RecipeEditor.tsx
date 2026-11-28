import { useMemo, useState } from 'preact/hooks';
import type { Recipe } from '../../../domain/types';
import { useStore } from '../../store';
import { resolveAisle } from '../../../domain/aisles';
import { formatQuantity } from '../../../domain/quantity';
import { capitalize, fold } from '../../../domain/text';
import { newId } from '../../../domain/id';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { AisleBadge, IconPlus } from '../../icons/icons';
import { PRESET_TAGS, allTags, formatMinutes, ingredientToLine, parseIngredientLines, plural } from './logic';

export const RECIPE_EMOJIS = ['🍝', '🍲', '🥗', '🍛', '🥘', '🍕', '🌮', '🍗', '🐟', '🥧', '🍳', '🥞'] as const;

interface Props {
  /** Recette à modifier. Une recette intégrée est copiée en recette du foyer (« personnaliser »). */
  initial: Recipe | null;
  presetName: string;
  onSaved: (recipe: Recipe) => void;
  onClose: () => void;
}

/** Éditeur de recette du foyer : ingrédients en texte libre, analysés et prévisualisés en direct. */
export function RecipeEditor({ initial, presetName, onSaved, onClose }: Props) {
  const { state, dispatch, index, toast } = useStore();
  const editing = initial && !initial.builtin ? initial : null;
  const [name, setName] = useState(initial ? (initial.builtin ? `${initial.name} maison` : initial.name) : presetName);
  const [emoji, setEmoji] = useState<string>(initial?.emoji ?? RECIPE_EMOJIS[0]);
  const [servings, setServings] = useState(initial?.servings ?? state.settings.defaultServings);
  const [minutes, setMinutes] = useState(initial?.minutes ?? 30);
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [customTag, setCustomTag] = useState('');
  const [text, setText] = useState(() => (initial?.ingredients ?? []).map(ingredientToLine).join('\n'));
  const [pantry, setPantry] = useState<Record<string, boolean>>({});
  const [tried, setTried] = useState(false);

  const emojiChoices: readonly string[] = initial && !(RECIPE_EMOJIS as readonly string[]).includes(initial.emoji) ? [initial.emoji, ...RECIPE_EMOJIS] : RECIPE_EMOJIS;
  const tagChoices = useMemo(() => [...new Set([...PRESET_TAGS, ...allTags(state.recipes), ...tags])], [state.recipes, tags]);
  const parsed = useMemo(
    () => parseIngredientLines(text, (n) => resolveAisle(n, state.memory, index).aisle, initial?.ingredients ?? [], pantry),
    [text, state.memory, index, initial, pantry],
  );
  const nameError = tried && !name.trim() ? 'Donnez un nom à la recette.' : '';
  const ingError = tried && parsed.length === 0 ? 'Ajoutez au moins un ingrédient.' : '';

  const toggleTag = (t: string) => setTags((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]));
  const addCustomTag = () => {
    const t = fold(customTag);
    if (t && !tags.includes(t)) setTags((ts) => [...ts, t]);
    setCustomTag('');
  };

  const save = () => {
    setTried(true);
    if (!name.trim() || parsed.length === 0) return;
    const recipe: Recipe = {
      id: editing?.id ?? `r-${newId()}`,
      name: capitalize(name.trim()),
      emoji,
      servings,
      minutes,
      tags,
      ingredients: parsed.map((p) => p.ingredient),
      builtin: false,
    };
    dispatch({ type: 'recipe/save', recipe });
    toast({ text: `Recette « ${recipe.name} » enregistrée` });
    onSaved(recipe);
  };

  return (
    <Sheet title={editing ? 'Modifier la recette' : 'Nouvelle recette'} onClose={onClose}>
      <form
        class="menu-sheet menu-editor"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label class="field">
          <span>Nom</span>
          <input class="input" value={name} placeholder="Hachis parmentier de mamie" aria-invalid={!!nameError} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          {nameError && <small class="menu-error">{nameError}</small>}
        </label>

        <div class="field">
          <span id="menu-emoji-label">Illustration</span>
          <div class="menu-emoji-grid" role="radiogroup" aria-labelledby="menu-emoji-label">
            {emojiChoices.map((e) => (
              <button key={e} type="button" role="radio" aria-checked={e === emoji} aria-label={e} class="menu-emoji" onClick={() => setEmoji(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>

        <div class="menu-editor-steppers">
          <div class="field">
            <span>Portions</span>
            <Stepper label="portions de la recette" value={servings} min={1} max={20} onChange={setServings} />
          </div>
          <div class="field">
            <span>Durée</span>
            <Stepper label="durée" value={minutes} min={5} max={480} step={5} onChange={setMinutes} format={formatMinutes} />
          </div>
        </div>

        <div class="field">
          <span>Étiquettes</span>
          <div class="menu-tag-wrap" role="group" aria-label="Étiquettes">
            {tagChoices.map((t) => (
              <button key={t} type="button" class="chip" aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)}>
                {t}
              </button>
            ))}
          </div>
          <div class="menu-custom-tag">
            <input
              class="input"
              value={customTag}
              placeholder="Autre étiquette"
              aria-label="Nouvelle étiquette"
              onInput={(e) => setCustomTag((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomTag();
                }
              }}
            />
            <button type="button" class="btn small" onClick={addCustomTag} disabled={!customTag.trim()}>
              <IconPlus /> Ajouter
            </button>
          </div>
        </div>

        <label class="field">
          <span>Ingrédients — un par ligne</span>
          <textarea
            class="input menu-ing-input"
            rows={6}
            value={text}
            aria-invalid={!!ingError}
            placeholder={'500 g de bœuf haché\n2 oignons\n1 kg de pommes de terre\nsel'}
            onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
          />
          {ingError && <small class="menu-error">{ingError}</small>}
        </label>

        {parsed.length > 0 && (
          <section class="menu-preview" aria-label="Aperçu des ingrédients">
            <h3 class="menu-mini-title">
              Aperçu <small>{plural(parsed.length, 'ingrédient')} pour {servings}</small>
            </h3>
            <ul class="menu-ing-list card">
              {parsed.map((p) => (
                <li key={p.key} class="menu-ing">
                  <AisleBadge aisle={p.ingredient.aisle} size={28} />
                  <span class="menu-ing-name">{capitalize(p.ingredient.name)}</span>
                  {p.ingredient.quantity && <span class="menu-ing-qty">{formatQuantity(p.ingredient.quantity)}</span>}
                  <button
                    type="button"
                    class="menu-pantry-toggle"
                    aria-pressed={!!p.ingredient.pantry}
                    aria-label={`${capitalize(p.ingredient.name)} : produit de placard`}
                    onClick={() => setPantry((o) => ({ ...o, [p.key]: !p.ingredient.pantry }))}
                  >
                    placard
                  </button>
                </li>
              ))}
            </ul>
            <p class="menu-hint">« Placard » : déjà à la maison d’habitude, décoché par défaut au moment des courses.</p>
          </section>
        )}

        <div class="row-actions">
          <button type="button" class="btn" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" class="btn primary">
            Enregistrer
          </button>
        </div>
      </form>
    </Sheet>
  );
}
