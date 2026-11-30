import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AppState } from '../domain/types';
import { reducer, type Action } from '../domain/reducer';
import { initialState } from '../domain/initial';
import { buildIndex, type CatalogIndex } from '../domain/aisles';
import { mondayOf } from '../domain/dates';
import { newId } from '../domain/id';
import { CATALOG } from '../data/catalog';
import { BUILTIN_RECIPES } from '../data/recipes';
import { load, save, type KV, type SaveOutcome } from '../storage/persist';
import { useSync, type SyncApi } from './useSync';

export interface Toast {
  id: number;
  text: string;
  undo?: () => void;
  tone?: 'info' | 'alerte';
}

interface Store {
  state: AppState;
  dispatch: (a: Action) => void;
  index: CatalogIndex;
  toast: (t: Omit<Toast, 'id'>) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  saveStatus: SaveOutcome;
  sync: SyncApi;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore hors de <StoreProvider>');
  return s;
}

function storage(): KV {
  try {
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
  }
}

const index = buildIndex(CATALOG);

function boot(kv: KV): { state: AppState; warnings: string[] } {
  const now = new Date();
  const r = load(kv, { recipesFallback: BUILTIN_RECIPES, weekOf: mondayOf(now), makeId: newId });
  return { state: r.state ?? initialState(now, BUILTIN_RECIPES, newId), warnings: r.warnings };
}

export function StoreProvider({ children, kv = storage() }: { children: ComponentChildren; kv?: KV }) {
  const booted = useMemo(() => boot(kv), [kv]);
  // État tenu dans une référence et remplacé de façon synchrone : plusieurs actions d'affilée
  // et les changements reçus des autres téléphones s'enchaînent sans jamais se marcher dessus.
  const [state, setState] = useState(booted.state);
  const ref = useRef(state);
  const onLocal = useRef<(s: AppState) => void>(() => undefined);
  const commit = useCallback((next: AppState) => {
    if (next === ref.current) return;
    ref.current = next;
    setState(next);
    onLocal.current(next);
  }, []);
  const dispatch = useCallback((a: Action) => commit(reducer(ref.current, a)), [commit]);
  const sync = useSync(kv, ref, commit);
  onLocal.current = sync.onLocal;
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveOutcome>('ok');
  const seq = useRef(0);

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++seq.current;
    setToasts((ts) => [...ts.slice(-2), { ...t, id }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), t.undo ? 6000 : 3500);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((ts) => ts.filter((x) => x.id !== id)), []);

  useEffect(() => {
    for (const w of booted.warnings) toast({ text: w, tone: 'alerte' });
  }, [booted, toast]);

  // Sauvegarde différée : regroupe les rafales de modifications, et force l'écriture quand l'appli passe en arrière-plan.
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    const t = window.setTimeout(() => setSaveStatus(save(kv, state)), 250);
    return () => window.clearTimeout(t);
  }, [state, kv]);
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') setSaveStatus(save(kv, latest.current));
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, [kv]);

  useEffect(() => {
    if (saveStatus === 'plein') toast({ text: 'Mémoire du téléphone pleine : exportez une sauvegarde depuis Foyer.', tone: 'alerte' });
  }, [saveStatus, toast]);

  const syncApi = sync.api;
  const value = useMemo(
    () => ({ state, dispatch, index, toast, toasts, dismissToast, saveStatus, sync: syncApi }),
    [state, dispatch, toast, toasts, dismissToast, saveStatus, syncApi.code, syncApi.status, syncApi.available],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
