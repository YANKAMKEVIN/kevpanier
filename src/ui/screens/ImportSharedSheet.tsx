import { useEffect, useState } from 'preact/hooks';
import type { Aisle, Unit } from '../../domain/types';
import { AISLES, UNITS } from '../../domain/types';
import { useStore } from '../store';
import { activeList } from '../../domain/reducer';
import { decodeList, type DecodedList } from '../../storage/share';
import { newId } from '../../domain/id';
import { Sheet } from '../components/Sheet';

/** Ouvert depuis un lien `#partage=…` : importe les articles dans une nouvelle liste ou la liste courante. */
export function ImportSharedSheet({ code, onClose }: { code: string; onClose: () => void }) {
  const { state, dispatch, toast } = useStore();
  const [data, setData] = useState<DecodedList | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    decodeList(code).then(setData, () => setError(true));
  }, [code]);

  const importInto = (target: 'new' | 'current') => {
    if (!data) return;
    let listId = activeList(state).id;
    if (target === 'new') {
      listId = newId();
      dispatch({ type: 'list/create', id: listId, at: Date.now(), name: data.name, emoji: data.emoji });
    }
    for (const it of data.items) {
      const aisle = (AISLES as readonly string[]).includes(it.aisle) ? (it.aisle as Aisle) : 'autre';
      const unit = it.quantity && (UNITS as readonly string[]).includes(it.quantity.unit) ? (it.quantity.unit as Unit) : 'pièce';
      dispatch({ type: 'item/add', listId, id: newId(), at: Date.now(), name: it.name, quantity: it.quantity && it.quantity.amount > 0 ? { amount: it.quantity.amount, unit } : null, aisle, by: null, note: it.note });
    }
    toast({ text: `${data.items.length} article${data.items.length > 1 ? 's' : ''} importé${data.items.length > 1 ? 's' : ''}` });
    onClose();
  };

  return (
    <Sheet title="Liste reçue" onClose={onClose}>
      {error && <p>Ce lien de partage est abîmé ou incomplet. Demandez à la personne de le renvoyer.</p>}
      {!error && !data && <p class="muted">Lecture du lien…</p>}
      {data && (
        <>
          <p>
            <strong>
              {data.emoji} {data.name}
            </strong>{' '}
            — {data.items.length} article{data.items.length > 1 ? 's' : ''}
          </p>
          <ul class="import-preview card">
            {data.items.slice(0, 12).map((i, n) => (
              <li key={n}>{i.name}</li>
            ))}
            {data.items.length > 12 && <li class="muted">… et {data.items.length - 12} autres</li>}
          </ul>
          <div class="row-actions">
            <button class="btn" onClick={() => importInto('current')}>
              Ajouter à « {activeList(state).name} »
            </button>
            <button class="btn primary" onClick={() => importInto('new')}>
              Nouvelle liste
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
