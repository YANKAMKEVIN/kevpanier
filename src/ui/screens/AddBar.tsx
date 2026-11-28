import { useMemo, useRef, useState } from 'preact/hooks';
import type { Aisle } from '../../domain/types';
import { useStore } from '../store';
import { parseEntry } from '../../domain/parse';
import { AISLE_INFO, autocomplete, resolveAisle } from '../../domain/aisles';
import { formatQuantity } from '../../domain/quantity';
import { capitalize } from '../../domain/text';
import { newId } from '../../domain/id';
import { AisleBadge, IconPlus } from '../icons/icons';

/** Champ d'ajout rapide : comprend la quantité, devine le rayon et propose des produits. */
export function AddBar({ listId }: { listId: string }) {
  const { state, dispatch, index } = useStore();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const input = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseEntry(text), [text]);
  const resolution = useMemo(() => (parsed.name ? resolveAisle(parsed.name, state.memory, index) : null), [parsed.name, state.memory, index]);
  const options = useMemo(() => (focused ? autocomplete(parsed.name, state.memory, index, 5) : []), [focused, parsed.name, state.memory, index]);

  const submit = (name: string, aisle?: Aisle) => {
    const entry = name === parsed.name ? parsed : { ...parsed, name };
    if (!entry.name.trim()) return;
    const r = resolveAisle(entry.name, state.memory, index);
    dispatch({
      type: 'item/add',
      listId,
      id: newId(),
      at: Date.now(),
      name: r.canonical ?? entry.name,
      quantity: entry.quantity,
      aisle: aisle ?? r.aisle,
      unit: r.unit,
      by: state.settings.me,
      urgent: entry.urgent,
    });
    setText('');
    setCursor(-1);
    input.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault();
      setCursor((c) => (c + 1) % options.length);
    } else if (e.key === 'ArrowUp' && options.length) {
      e.preventDefault();
      setCursor((c) => (c <= 0 ? options.length - 1 : c - 1));
    } else if (e.key === 'Escape') {
      setText('');
    }
  };

  const showPreview = parsed.name.length > 0 && resolution && options.length === 0;

  return (
    <form
      class="addbar"
      onSubmit={(e) => {
        e.preventDefault();
        const pick = cursor >= 0 ? options[cursor] : undefined;
        if (pick) submit(pick.name, pick.aisle);
        else submit(parsed.name);
      }}
    >
      <div class={`add-field ${focused ? 'focused' : ''}`}>
        <IconPlus class="add-icon" width={22} height={22} />
        <input
          ref={input}
          class="add-input"
          value={text}
          onInput={(e) => {
            setText((e.target as HTMLInputElement).value);
            setCursor(-1);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), 150)}
          onKeyDown={onKey}
          placeholder="Ajouter un article…"
          aria-label="Ajouter un article"
          autocomplete="off"
          enterKeyHint="done"
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls="suggestions-ajout"
          aria-activedescendant={cursor >= 0 ? `opt-${cursor}` : undefined}
        />
        <button class="btn primary small add-btn" type="submit" disabled={!parsed.name.trim()}>
          Ajouter
        </button>
      </div>
      {showPreview && (
        <p class="add-preview" aria-live="polite">
          <AisleBadge aisle={resolution.aisle} size={22} />
          <span>
            {parsed.quantity && <strong>{formatQuantity(parsed.quantity)} · </strong>}
            {capitalize(resolution.canonical ?? parsed.name)} → {AISLE_INFO[resolution.aisle].label}
            {parsed.urgent && <span class="urgent-tag">urgent</span>}
          </span>
        </p>
      )}
      {options.length > 0 && (
        <ul class="autocomplete card" id="suggestions-ajout" role="listbox">
          {options.map((o, i) => (
            <li key={o.name} id={`opt-${i}`} role="option" aria-selected={i === cursor}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => submit(o.name, o.aisle)}>
                <AisleBadge aisle={o.aisle} size={26} />
                <span class="ac-name">{capitalize(o.name)}</span>
                <small>{AISLE_INFO[o.aisle].short}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
