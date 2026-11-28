import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Item } from '../../domain/types';
import { useStore } from '../store';
import { activeList, groupByAisle } from '../../domain/reducer';
import { AISLE_INFO } from '../../domain/aisles';
import { formatQuantity } from '../../domain/quantity';
import { suggestions } from '../../domain/suggest';
import { newId } from '../../domain/id';
import { AisleBadge, IconBasket, IconCheck, IconChevronDown, IconPlus, IconShare, IconSparkle, IconStore, IconCalendar } from '../icons/icons';
import { MemberDot } from '../components/MemberDot';
import { BasketIllustration } from '../components/Illustrations';
import { AddBar } from './AddBar';
import { ItemSheet } from './ItemSheet';
import { ListSheet } from './ListSheet';
import { ShareSheet } from './ShareSheet';
import { useWakeLock } from '../useWakeLock';

const longDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export function ListScreen({ onOpenMenus }: { onOpenMenus: () => void }) {
  const { state, dispatch, toast } = useStore();
  const list = activeList(state);
  const groups = useMemo(() => groupByAisle(list), [list]);
  const checked = list.items.filter((i) => i.checked).sort((a, b) => (b.checkedAt ?? 0) - (a.checkedAt ?? 0));
  const total = list.items.length;
  const [editing, setEditing] = useState<Item | null>(null);
  const [listSheet, setListSheet] = useState<'new' | 'edit' | null>(null);
  const [sharing, setSharing] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [storeMode, setStoreMode] = useState(false);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const timers = useRef(new Map<string, number>());
  useWakeLock(storeMode);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const sugg = useMemo(() => suggestions(state, list, Date.now(), 10), [state, list]);
  const members = new Map(state.members.map((m) => [m.id, m]));

  // Un article coché reste barré un instant à sa place avant de rejoindre le panier : on voit ce qu'on a fait.
  const toggle = (item: Item) => {
    if (item.checked) {
      dispatch({ type: 'item/toggle', listId: list.id, itemId: item.id, at: Date.now() });
      return;
    }
    const pending = timers.current.get(item.id);
    if (pending) {
      window.clearTimeout(pending);
      timers.current.delete(item.id);
      setLeaving((s) => {
        const n = new Set(s);
        n.delete(item.id);
        return n;
      });
      return;
    }
    if (navigator.vibrate) navigator.vibrate(12);
    setLeaving((s) => new Set(s).add(item.id));
    timers.current.set(
      item.id,
      window.setTimeout(() => {
        timers.current.delete(item.id);
        dispatch({ type: 'item/toggle', listId: list.id, itemId: item.id, at: Date.now() });
        setLeaving((s) => {
          const n = new Set(s);
          n.delete(item.id);
          return n;
        });
      }, 520),
    );
  };

  const finish = () => {
    const n = checked.length;
    dispatch({ type: 'trip/finish', listId: list.id, id: newId(), at: Date.now() });
    setStoreMode(false);
    toast({ text: `Courses terminées : ${n} article${n > 1 ? 's' : ''} rangé${n > 1 ? 's' : ''} dans l’historique.` });
  };

  const addSuggestion = (s: (typeof sugg)[number]) => {
    dispatch({ type: 'item/add', listId: list.id, id: newId(), at: Date.now(), name: s.name, quantity: s.quantity, aisle: s.aisle, by: state.settings.me });
    toast({ text: `${s.name} ajouté` });
  };

  const progress = total ? checked.length / total : 0;

  return (
    <div class={storeMode ? 'store-mode' : ''}>
      <header class="screen-head">
        <div>
          <p class="eyebrow">{longDate.format(new Date())}</p>
          <h1 class="title">
            {list.emoji} <em>{list.name}</em>
          </h1>
        </div>
        <div class="head-actions">
          <button class="icon-btn" aria-label="Partager la liste" onClick={() => setSharing(true)}>
            <IconShare />
          </button>
          <button class={`icon-btn ${storeMode ? 'on' : ''}`} aria-pressed={storeMode} aria-label="Mode magasin" onClick={() => setStoreMode((v) => !v)}>
            <IconStore />
          </button>
        </div>
      </header>

      <div class="chips" role="tablist" aria-label="Listes">
        {state.lists.map((l) => {
          const n = l.items.filter((i) => !i.checked).length;
          const active = l.id === list.id;
          return (
            <button
              key={l.id}
              class="chip"
              role="tab"
              aria-selected={active}
              aria-pressed={active}
              onClick={() => (active ? setListSheet('edit') : dispatch({ type: 'list/activate', listId: l.id }))}
            >
              <span aria-hidden="true">{l.emoji}</span>
              {l.name}
              {n > 0 && <span class="count">{n}</span>}
            </button>
          );
        })}
        <button class="chip add-chip" onClick={() => setListSheet('new')} aria-label="Nouvelle liste">
          <IconPlus width={18} height={18} />
        </button>
      </div>

      {storeMode && (
        <p class="store-banner">
          <IconStore width={18} height={18} /> Mode magasin : écran toujours allumé, gros boutons. Touchez un article pour le mettre au panier.
        </p>
      )}

      {!storeMode && <AddBar listId={list.id} />}

      {!storeMode && sugg.length > 0 && (
        <section class="suggest" aria-label="Suggestions">
          <h2 class="mini-title">
            <IconSparkle width={16} height={16} /> À racheter ?
          </h2>
          <div class="chips">
            {sugg.map((s) => (
              <button key={s.key} class="chip suggestion" onClick={() => addSuggestion(s)} title={s.reason}>
                <IconPlus width={16} height={16} />
                <span>
                  {s.name}
                  <small>{s.reason}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {total > 0 && (
        <div class="progress card" aria-label="Progression des courses">
          <div class="progress-top">
            <span class="progress-label">
              <IconBasket width={20} height={20} />
              <strong>{checked.length}</strong>&nbsp;/ {total} dans le panier
            </span>
            {checked.length > 0 && (
              <button class="btn primary small" onClick={finish}>
                <IconCheck /> Terminer
              </button>
            )}
          </div>
          <div class="bar">
            <span style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>
      )}

      {groups.length === 0 && checked.length === 0 && (
        <div class="empty">
          <BasketIllustration />
          <h3>Le panier est vide</h3>
          <p>Ajoutez un article ci-dessus — « 2 kg pommes », « lait x2 », « pain ! » pour l’urgent — ou remplissez la liste depuis vos menus.</p>
          <button class="btn ghost" onClick={onOpenMenus} style={{ marginTop: '10px' }}>
            <IconCalendar /> Planifier les menus
          </button>
        </div>
      )}

      {groups.length === 0 && checked.length > 0 && (
        <div class="all-done card">
          <IconCheck width={28} height={28} />
          <div>
            <strong>Tout est dans le panier !</strong>
            <p>Terminez la course pour l’enregistrer dans l’historique.</p>
          </div>
        </div>
      )}

      {groups.map((g) => (
        <section class="aisle" key={g.aisle} aria-label={AISLE_INFO[g.aisle].label}>
          <h2 class="aisle-head">
            <AisleBadge aisle={g.aisle} size={30} />
            <span>{AISLE_INFO[g.aisle].label}</span>
            <small>{g.items.length}</small>
          </h2>
          <ul class="items card">
            {g.items.map((item) => (
              <ItemRow key={item.id} item={item} leaving={leaving.has(item.id)} member={item.addedBy ? members.get(item.addedBy) : undefined} showMember={state.members.length > 1} recipes={state.recipes} onToggle={() => toggle(item)} onEdit={() => setEditing(item)} />
            ))}
          </ul>
        </section>
      ))}

      {checked.length > 0 && (
        <section class="cart">
          <button class="cart-head" aria-expanded={cartOpen} onClick={() => setCartOpen((v) => !v)}>
            <IconBasket width={20} height={20} />
            <span>Dans le panier</span>
            <small>{checked.length}</small>
            <IconChevronDown class={`chev ${cartOpen ? 'open' : ''}`} width={20} height={20} />
          </button>
          {cartOpen && (
            <>
              <ul class="items card checked-list">
                {checked.map((item) => (
                  <ItemRow key={item.id} item={item} leaving={false} member={undefined} showMember={false} recipes={state.recipes} onToggle={() => toggle(item)} onEdit={() => setEditing(item)} />
                ))}
              </ul>
              <div class="row-actions">
                <button class="btn small" onClick={() => dispatch({ type: 'list/uncheck-all', listId: list.id })}>
                  Tout ressortir
                </button>
                <button class="btn primary small" onClick={finish}>
                  <IconCheck /> Terminer les courses
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {editing && <ItemSheet listId={list.id} itemId={editing.id} onClose={() => setEditing(null)} />}
      {listSheet && <ListSheet mode={listSheet} onClose={() => setListSheet(null)} />}
      {sharing && <ShareSheet onClose={() => setSharing(false)} />}
    </div>
  );
}

function ItemRow({ item, leaving, member, showMember, recipes, onToggle, onEdit }: { item: Item; leaving: boolean; member: ReturnType<typeof useStore>['state']['members'][number] | undefined; showMember: boolean; recipes: ReturnType<typeof useStore>['state']['recipes']; onToggle: () => void; onEdit: () => void }) {
  const q = formatQuantity(item.quantity);
  const done = item.checked || leaving;
  const from = item.fromRecipes
    .map((id) => recipes.find((r) => r.id === id)?.name)
    .filter(Boolean)
    .join(', ');
  return (
    <li class={`item ${done ? 'done' : ''} ${leaving ? 'leaving' : ''} ${item.urgent ? 'urgent' : ''}`}>
      <button class="item-main" onClick={onToggle} aria-pressed={done} aria-label={`${item.name}${q ? `, ${q}` : ''}${done ? ', dans le panier' : ''}`}>
        <span class="check" aria-hidden="true">
          <IconCheck width={16} height={16} />
        </span>
        <span class="item-text">
          <span class="item-name">
            {item.name}
            {item.urgent && <span class="urgent-tag">urgent</span>}
          </span>
          {(item.note || from) && <span class="item-note">{[item.note, from && `pour ${from}`].filter(Boolean).join(' · ')}</span>}
        </span>
        {q && <span class="qty">{q}</span>}
      </button>
      {showMember && <MemberDot member={member} size={22} />}
      <button class="item-more" onClick={onEdit} aria-label={`Modifier ${item.name}`}>
        <span aria-hidden="true">•••</span>
      </button>
    </li>
  );
}
