import { useEffect, useState } from 'preact/hooks';
import { useStore } from './store';
import { Toasts } from './components/Toasts';
import { IconCalendar, IconClock, IconHome, IconList } from './icons/icons';
import { ListScreen } from './screens/ListScreen';
import { MenuScreen } from './screens/MenuScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HouseholdScreen } from './screens/HouseholdScreen';
import { ImportSharedSheet } from './screens/ImportSharedSheet';
import { activeList } from '../domain/reducer';
import { codeFromHash, formatCode } from '../sync/code';
import { JoinSheet } from './screens/household/SyncSection';

export type Tab = 'liste' | 'menus' | 'historique' | 'foyer';
const TABS: { id: Tab; label: string; Icon: typeof IconList }[] = [
  { id: 'liste', label: 'Liste', Icon: IconList },
  { id: 'menus', label: 'Menus', Icon: IconCalendar },
  { id: 'historique', label: 'Historique', Icon: IconClock },
  { id: 'foyer', label: 'Foyer', Icon: IconHome },
];

function tabFromHash(): Tab {
  const h = location.hash.replace('#', '');
  return (TABS.find((t) => t.id === h)?.id ?? 'liste') as Tab;
}

function sharedCode(): string | null {
  const m = location.hash.match(/^#partage=([A-Za-z0-9_-]+)$/);
  return m?.[1] ?? null;
}

export function App() {
  const { state, sync } = useStore();
  const [invite, setInvite] = useState<string | null>(() => codeFromHash(location.hash));
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [shared, setShared] = useState<string | null>(sharedCode);

  useEffect(() => {
    const onHash = () => {
      setShared(sharedCode());
      setInvite(codeFromHash(location.hash));
      if (!sharedCode() && !codeFromHash(location.hash)) setTab(tabFromHash());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const t = state.settings.theme;
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    const meta = document.querySelector('meta[name="theme-color"]');
    const dark = t === 'sombre' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    meta?.setAttribute('content', dark ? '#121814' : '#f7f2e8');
  }, [state.settings.theme]);

  const go = (t: Tab) => {
    setTab(t);
    history.replaceState(null, '', t === 'liste' ? location.pathname + location.search : `#${t}`);
    window.scrollTo({ top: 0 });
  };

  const remaining = activeList(state).items.filter((i) => !i.checked).length;

  return (
    <>
      <main class="app" id="contenu">
        {tab === 'liste' && <ListScreen onOpenMenus={() => go('menus')} />}
        {tab === 'menus' && <MenuScreen onOpenList={() => go('liste')} />}
        {tab === 'historique' && <HistoryScreen />}
        {tab === 'foyer' && <HouseholdScreen />}
      </main>
      <nav class="tabbar" aria-label="Navigation principale">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} class="tab" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon />
            {label}
            {id === 'liste' && remaining > 0 && <span class="badge" aria-label={`${remaining} articles`}>{remaining}</span>}
          </button>
        ))}
      </nav>
      <Toasts />
      {invite && sync.available && (
        <JoinSheet
          initial={formatCode(invite)}
          onClose={() => {
            setInvite(null);
            history.replaceState(null, '', location.pathname + location.search);
          }}
          onJoin={(c) => {
            sync.join(c);
            setInvite(null);
            history.replaceState(null, '', `${location.pathname}${location.search}#foyer`);
            go('foyer');
          }}
        />
      )}
      {shared && (
        <ImportSharedSheet
          code={shared}
          onClose={() => {
            setShared(null);
            history.replaceState(null, '', location.pathname + location.search);
            go('liste');
          }}
        />
      )}
    </>
  );
}
