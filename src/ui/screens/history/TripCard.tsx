import { useState } from 'preact/hooks';
import type { Trip } from '../../../domain/types';
import { relativeDay } from '../../../domain/dates';
import { formatQuantity } from '../../../domain/quantity';
import { AisleBadge, IconChevronDown, IconPlus, IconRefresh, IconTrash } from '../../icons/icons';

const hour = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export type TripItem = Trip['items'][number];

function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Une course passée, repliée par défaut ; dépliée, elle détaille ses articles et permet de les racheter. */
export function TripCard({ trip, now, onRebuyAll, onRebuyOne, onRemove }: { trip: Trip; now: number; onRebuyAll: () => void; onRebuyOne: (item: TripItem) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const panelId = `hist-trip-${trip.id}`;
  const when = capitalize(relativeDay(trip.at, now));
  return (
    <li class={`hist-trip card ${open ? 'open' : ''}`}>
      <button class="hist-trip-head" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}>
        <span class="hist-trip-when">
          <strong>{when}</strong>
          <small>
            {trip.listName} · {hour.format(new Date(trip.at))}
          </small>
        </span>
        <span class="hist-trip-count">{plural(trip.items.length, 'article')}</span>
        <IconChevronDown class="hist-chev" width={20} height={20} />
      </button>
      {open && (
        <div class="hist-trip-body" id={panelId}>
          <ul class="hist-items">
            {trip.items.map((it, i) => {
              const q = formatQuantity(it.quantity);
              return (
                <li key={`${it.key}-${i}`} class="hist-item">
                  <AisleBadge aisle={it.aisle} size={30} />
                  <span class="hist-item-name">{it.name}</span>
                  {q && <span class="hist-item-qty">{q}</span>}
                  <button class="icon-btn hist-add" onClick={() => onRebuyOne(it)} aria-label={`Remettre ${it.name} dans la liste`}>
                    <IconPlus />
                  </button>
                </li>
              );
            })}
          </ul>
          <div class="row-actions hist-trip-actions">
            <button class="btn danger small" onClick={onRemove} aria-label={`Supprimer la course du ${when.toLowerCase()}`}>
              <IconTrash /> Supprimer
            </button>
            <button class="btn primary small" onClick={onRebuyAll}>
              <IconRefresh /> Tout racheter
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
