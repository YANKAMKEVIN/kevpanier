import { useState } from 'preact/hooks';
import { useStore } from '../store';
import { activeList } from '../../domain/reducer';
import { LIST_EMOJIS } from '../../domain/initial';
import { newId } from '../../domain/id';
import { Sheet } from '../components/Sheet';
import { IconTrash } from '../icons/icons';

/** Création ou modification d'une liste (Supermarché, Marché, Pharmacie…). */
export function ListSheet({ mode, onClose }: { mode: 'new' | 'edit'; onClose: () => void }) {
  const { state, dispatch, toast } = useStore();
  const current = activeList(state);
  const [name, setName] = useState(mode === 'edit' ? current.name : '');
  const [emoji, setEmoji] = useState<string>(mode === 'edit' ? current.emoji : '🥕');

  const submit = () => {
    if (mode === 'new') dispatch({ type: 'list/create', id: newId(), at: Date.now(), name: name || 'Marché', emoji });
    else dispatch({ type: 'list/rename', listId: current.id, name, emoji });
    onClose();
  };

  return (
    <Sheet title={mode === 'new' ? 'Nouvelle liste' : 'Modifier la liste'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label class="field">
          <span>Nom</span>
          <input class="input" value={name} placeholder="Marché, Pharmacie, Anniversaire…" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </label>
        <div class="field">
          <span>Icône</span>
          <div class="emoji-row" role="radiogroup" aria-label="Icône">
            {LIST_EMOJIS.map((e) => (
              <button type="button" key={e} role="radio" aria-checked={e === emoji} class="emoji-choice" onClick={() => setEmoji(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <div class="row-actions">
          {mode === 'edit' && state.lists.length > 1 && (
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                dispatch({ type: 'list/remove', listId: current.id });
                toast({ text: `Liste « ${current.name} » supprimée` });
                onClose();
              }}
            >
              <IconTrash /> Supprimer
            </button>
          )}
          <button type="submit" class="btn primary">
            {mode === 'new' ? 'Créer la liste' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
