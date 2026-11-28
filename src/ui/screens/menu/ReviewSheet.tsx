import { useMemo, useState } from 'preact/hooks';
import type { Id } from '../../../domain/types';
import { useStore } from '../../store';
import { planIngredients } from '../../../domain/menu';
import { AISLE_INFO } from '../../../domain/aisles';
import { formatQuantity } from '../../../domain/quantity';
import { capitalize } from '../../../domain/text';
import { newId } from '../../../domain/id';
import { Sheet } from '../../components/Sheet';
import { AisleBadge, IconBasket, IconCheck } from '../../icons/icons';
import { groupByAisleOrder, plural } from './logic';

/**
 * Revue des ingrédients du menu avant l'ajout à la liste : regroupés par rayon,
 * cochables un par un (les produits de placard partent décochés).
 */
export function ReviewSheet({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { state, dispatch, toast } = useStore();
  const lines = useMemo(() => planIngredients(state.plan, state.recipes), [state.plan, state.recipes]);
  const [selected, setSelected] = useState<ReadonlySet<number>>(() => new Set(lines.flatMap((l, i) => (l.pantry ? [] : [i]))));
  const [listId, setListId] = useState<Id>(state.activeListId);
  const list = state.lists.find((l) => l.id === listId) ?? state.lists[0];
  const names = useMemo(() => new Map(state.recipes.map((r) => [r.id, r.name])), [state.recipes]);
  const groups = useMemo(() => groupByAisleOrder(lines, list?.aisleOrder ?? []), [lines, list]);
  const mealCount = state.plan.meals.length;
  const count = selected.size;
  const allOn = count === lines.length;

  const toggle = (i: number) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const confirm = () => {
    if (!list || count === 0) return;
    const at = Date.now();
    lines.forEach((l, i) => {
      if (!selected.has(i)) return;
      const aisle = state.memory[l.key]?.aisle ?? l.aisle;
      const first = l.recipes[0];
      dispatch({ type: 'item/add', listId: list.id, id: newId(), at, name: l.name, quantity: l.quantity, aisle, by: state.settings.me, ...(first ? { fromRecipe: first } : {}) });
    });
    if (list.id !== state.activeListId) dispatch({ type: 'list/activate', listId: list.id });
    toast({ text: `${plural(count, 'ingrédient')} ${count > 1 ? 'ajoutés' : 'ajouté'} à ${list.name}` });
    onDone();
  };

  return (
    <Sheet title="Ingrédients du menu" onClose={onClose}>
      <div class="menu-sheet menu-review">
        <div class="menu-review-top">
          <p class="menu-sheet-lead">
            {plural(mealCount, 'repas', 'repas')} · {plural(lines.length, 'ingrédient')}
          </p>
          {lines.length > 0 && (
            <button type="button" class="btn ghost small" onClick={() => setSelected(allOn ? new Set() : new Set(lines.map((_, i) => i)))}>
              {allOn ? 'Tout décocher' : 'Tout cocher'}
            </button>
          )}
        </div>

        {state.lists.length > 1 && (
          <div class="chips menu-target" role="radiogroup" aria-label="Liste de destination">
            {state.lists.map((l) => (
              <button key={l.id} type="button" class="chip" role="radio" aria-checked={l.id === listId} aria-pressed={l.id === listId} onClick={() => setListId(l.id)}>
                <span aria-hidden="true">{l.emoji}</span>
                {l.name}
              </button>
            ))}
          </div>
        )}

        {groups.map((g) => (
          <section key={g.aisle} class="menu-review-group" aria-label={AISLE_INFO[g.aisle].label}>
            <h3 class="menu-aisle-head">
              <AisleBadge aisle={g.aisle} size={28} />
              <span>{AISLE_INFO[g.aisle].label}</span>
              <small>{g.entries.length}</small>
            </h3>
            <ul class="menu-lines card">
              {g.entries.map(({ line, index }) => {
                const on = selected.has(index);
                const q = formatQuantity(line.quantity);
                const from = line.recipes.map((id) => names.get(id)).filter(Boolean).join(', ');
                return (
                  <li key={index}>
                    <label class={`menu-line${on ? '' : ' off'}`}>
                      <input type="checkbox" class="menu-check-input" checked={on} onChange={() => toggle(index)} />
                      <span class="menu-check" aria-hidden="true">
                        <IconCheck width={16} height={16} />
                      </span>
                      <span class="menu-line-text">
                        <span class="menu-line-name">
                          {capitalize(line.name)}
                          {line.pantry && <span class="menu-pantry">placard</span>}
                        </span>
                        {from && <span class="menu-line-from">pour {from}</span>}
                      </span>
                      {q && <span class="menu-line-qty">{q}</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <div class="menu-review-foot">
          <button type="button" class="btn primary block" disabled={count === 0} onClick={confirm}>
            <IconBasket /> Ajouter {plural(count, 'ingrédient')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
