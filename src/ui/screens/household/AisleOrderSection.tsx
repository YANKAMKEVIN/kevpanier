import { useState } from 'preact/hooks';
import type { Aisle, ShoppingList } from '../../../domain/types';
import { AISLES } from '../../../domain/types';
import { AISLE_INFO } from '../../../domain/aisles';
import { activeList } from '../../../domain/reducer';
import { useStore } from '../../store';
import { AisleBadge, IconChevronDown, IconChevronUp, IconStore } from '../../icons/icons';

/** Ordre complet des rayons (ceux qui manqueraient sont ajoutés à la fin, comme dans le réducteur). */
function fullOrder(list: ShoppingList): Aisle[] {
  return [...list.aisleOrder, ...AISLES.filter((a) => !list.aisleOrder.includes(a))];
}

/** Ordre des rayons de la liste active, pour que la liste suive le parcours du magasin. */
export function AisleOrderSection() {
  const { state, dispatch } = useStore();
  const list = activeList(state);
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState('');
  const order = fullOrder(list);

  const move = (aisle: Aisle, delta: -1 | 1) => {
    const to = order.indexOf(aisle) + delta;
    dispatch({ type: 'list/move-aisle', listId: list.id, aisle, delta });
    setAnnounce(`${AISLE_INFO[aisle].label} : position ${to + 1} sur ${order.length}`);
  };

  return (
    <section class="foyer-section" aria-labelledby="foyer-aisles-title">
      <h2 class="section-title" id="foyer-aisles-title">
        Parcours du magasin
      </h2>
      <div class="card foyer-aisles">
        <button class="foyer-disclosure" aria-expanded={open} aria-controls="foyer-aisle-list" onClick={() => setOpen((v) => !v)}>
          <IconStore width={22} height={22} />
          <span class="foyer-disclosure-text">
            <strong>
              {list.emoji} {list.name}
            </strong>
            <small>{order
              .slice(0, 3)
              .map((a) => AISLE_INFO[a].short)
              .join(' → ')}{' '}
              → …</small>
          </span>
          <IconChevronDown class={`foyer-chev ${open ? 'open' : ''}`} width={20} height={20} />
        </button>
        {open && (
          <>
            <p class="foyer-hint foyer-aisles-hint">Rangez les rayons dans l’ordre où vous les traversez : la liste suivra ce parcours.</p>
            <ol class="foyer-aisle-list" id="foyer-aisle-list" aria-label={`Ordre des rayons de ${list.name}`}>
              {order.map((a, i) => (
                <li key={a} class="foyer-aisle">
                  <span class="foyer-aisle-rank" aria-hidden="true">
                    {i + 1}
                  </span>
                  <AisleBadge aisle={a} size={32} />
                  <span class="foyer-aisle-name">{AISLE_INFO[a].label}</span>
                  <button class="icon-btn" disabled={i === 0} onClick={() => move(a, -1)} aria-label={`Monter ${AISLE_INFO[a].label}`}>
                    <IconChevronUp />
                  </button>
                  <button class="icon-btn" disabled={i === order.length - 1} onClick={() => move(a, 1)} aria-label={`Descendre ${AISLE_INFO[a].label}`}>
                    <IconChevronDown />
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
        <p class="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>
      {state.lists.length > 1 && <p class="foyer-hint">Chaque liste a son propre parcours : changez de liste depuis l’onglet Liste.</p>}
    </section>
  );
}
