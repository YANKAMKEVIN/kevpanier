import { useMemo } from 'preact/hooks';
import { useStore } from '../store';
import { activeList } from '../../domain/reducer';
import { stats as computeStats } from '../../domain/suggest';
import { newId } from '../../domain/id';
import type { Trip } from '../../domain/types';
import { ReceiptIllustration } from '../components/Illustrations';
import { StatsPanel } from './history/StatsPanel';
import { TripCard, type TripItem } from './history/TripCard';

/** Historique des courses terminées : quelques chiffres, puis chaque course, rachetable en un geste. */
export function HistoryScreen() {
  const { state, dispatch, toast } = useStore();
  const now = Date.now();
  const trips = useMemo(() => state.trips.slice().sort((a, b) => b.at - a.at), [state.trips]);
  const figures = useMemo(() => computeStats({ trips: state.trips }, Date.now()), [state.trips]);
  const target = activeList(state);

  const add = (it: TripItem, at: number) =>
    dispatch({ type: 'item/add', listId: target.id, id: newId(), at, name: it.name, quantity: it.quantity, aisle: it.aisle, by: state.settings.me });

  const rebuyAll = (trip: Trip) => {
    const at = Date.now();
    for (const it of trip.items) add(it, at);
    const n = trip.items.length;
    toast({ text: `${n} article${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} à « ${target.name} »` });
  };

  const rebuyOne = (it: TripItem) => {
    add(it, Date.now());
    toast({ text: `${it.name} ajouté à « ${target.name} »` });
  };

  const remove = (trip: Trip) => {
    dispatch({ type: 'trip/remove', tripId: trip.id });
    toast({ text: 'Course supprimée de l’historique' });
  };

  return (
    <div class="hist">
      <header class="screen-head">
        <div>
          <p class="eyebrow">Historique</p>
          <h1 class="title">
            Nos <em>courses</em>
          </h1>
        </div>
      </header>

      {trips.length === 0 ? (
        <div class="empty hist-empty">
          <ReceiptIllustration />
          <h3>Pas encore de course</h3>
          <p>Quand vous terminez une liste, la course arrive ici. Elle nourrit aussi les suggestions « À racheter ? ».</p>
        </div>
      ) : (
        <>
          <StatsPanel stats={figures} />
          <h2 class="section-title">
            Courses passées <small>vers « {target.name} »</small>
          </h2>
          <ul class="hist-trips">
            {trips.map((t) => (
              <TripCard key={t.id} trip={t} now={now} onRebuyAll={() => rebuyAll(t)} onRebuyOne={rebuyOne} onRemove={() => remove(t)} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
