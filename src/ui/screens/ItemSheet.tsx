import { useState } from 'preact/hooks';
import type { Aisle, Quantity, Unit } from '../../domain/types';
import { AISLES, UNITS } from '../../domain/types';
import { useStore } from '../store';
import { AISLE_INFO } from '../../domain/aisles';
import { Sheet } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { AisleBadge, IconFlag, IconTrash } from '../icons/icons';

const STEP: Partial<Record<Unit, number>> = { g: 50, kg: 0.5, ml: 50, cl: 10, l: 0.5 };

export function ItemSheet({ listId, itemId, onClose }: { listId: string; itemId: string; onClose: () => void }) {
  const { state, dispatch, toast } = useStore();
  const list = state.lists.find((l) => l.id === listId);
  const item = list?.items.find((i) => i.id === itemId);
  const [name, setName] = useState(item?.name ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [qty, setQty] = useState<Quantity | null>(item?.quantity ?? null);
  const [aisle, setAisle] = useState<Aisle>(item?.aisle ?? 'autre');
  const [urgent, setUrgent] = useState(item?.urgent ?? false);
  if (!list || !item) return null;

  const save = () => {
    dispatch({ type: 'item/update', listId, itemId, patch: { name, note: note.trim(), quantity: qty, aisle, urgent } });
    onClose();
  };

  const remove = () => {
    const index = list.items.findIndex((i) => i.id === itemId);
    dispatch({ type: 'item/remove', listId, itemId });
    toast({ text: `${item.name} retiré`, undo: () => dispatch({ type: 'item/restore', listId, item, index }) });
    onClose();
  };

  return (
    <Sheet title="Modifier l’article" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label class="field">
          <span>Nom</span>
          <input class="input" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} required />
        </label>

        <div class="field">
          <span>Quantité</span>
          <div class="qty-row">
            {qty ? (
              <>
                <Stepper label="quantité" value={qty.amount} min={STEP[qty.unit] ?? 0.5} step={STEP[qty.unit] ?? 1} onChange={(n) => setQty({ ...qty, amount: n })} format={(n) => n.toLocaleString('fr-FR')} />
                <select class="input unit-select" value={qty.unit} aria-label="Unité" onChange={(e) => setQty({ ...qty, unit: (e.target as HTMLSelectElement).value as Unit })}>
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <button type="button" class="btn ghost small" onClick={() => setQty(null)}>
                  Sans
                </button>
              </>
            ) : (
              <button type="button" class="btn small" onClick={() => setQty({ amount: 1, unit: 'pièce' })}>
                Préciser une quantité
              </button>
            )}
          </div>
        </div>

        <div class="field">
          <span>Rayon</span>
          <div class="aisle-grid" role="radiogroup" aria-label="Rayon">
            {AISLES.map((a) => (
              <button type="button" key={a} role="radio" aria-checked={a === aisle} class="aisle-choice" onClick={() => setAisle(a)}>
                <AisleBadge aisle={a} size={30} />
                <span>{AISLE_INFO[a].short}</span>
              </button>
            ))}
          </div>
        </div>

        <label class="field">
          <span>Note</span>
          <input class="input" value={note} placeholder="Marque, bio, taille…" onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
        </label>

        <button type="button" class={`toggle-row ${urgent ? 'on' : ''}`} aria-pressed={urgent} onClick={() => setUrgent((u) => !u)}>
          <IconFlag width={20} height={20} />
          <span>Urgent — à ne surtout pas oublier</span>
          <span class="switch" aria-hidden="true" />
        </button>

        <div class="row-actions">
          <button type="button" class="btn danger" onClick={remove}>
            <IconTrash /> Retirer
          </button>
          <button type="submit" class="btn primary">
            Enregistrer
          </button>
        </div>
      </form>
    </Sheet>
  );
}
