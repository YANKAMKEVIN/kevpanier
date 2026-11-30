import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AppState } from '../domain/types';
import { newId } from '../domain/id';
import { newCode } from '../sync/code';
import { COLLECTION, DATABASE_URL } from '../sync/config';
import { SyncEngine } from '../sync/engine';
import { parseMeta, type SyncMeta } from '../sync/meta';
import { panierAdapter } from '../sync/panier';
import type { SyncStatus, Transport } from '../sync/types';
import type { KV } from '../storage/persist';

export const META_KEY = 'kevpanier:partage';
/**
 * Transport fourni par l'environnement (parcours automatisés : un faux serveur relie
 * deux navigateurs). Jamais défini dans l'appli publiée.
 */
type TestHook = { __kevpanierTransport?: (code: string) => Transport };
const testTransport = (): TestHook['__kevpanierTransport'] => (typeof window === 'undefined' ? undefined : (window as TestHook).__kevpanierTransport);

export interface SyncApi {
  /** Le partage en direct est-il proposé sur cette installation ? */
  available: boolean;
  code: string | null;
  status: SyncStatus | 'inactif';
  create(): void;
  join(code: string): void;
  leave(): void;
}

function backend(): 'firebase' | 'test' | null {
  if (testTransport()) return 'test';
  return DATABASE_URL ? 'firebase' : null;
}

async function openTransport(kind: 'firebase' | 'test', code: string): Promise<Transport> {
  const hook = testTransport();
  if (kind === 'test' && hook) return hook(code);
  if (!DATABASE_URL) throw new Error('Base non configurée');
  const { firebaseTransport } = await import('../sync/transports/firebase');
  return firebaseTransport(DATABASE_URL, COLLECTION, code);
}

/**
 * Branche le moteur de synchronisation sur l'état de l'appli.
 * `stateRef` est toujours l'état le plus récent ; `commit` le remplace (et rend l'écran).
 */
export function useSync(kv: KV, stateRef: { current: AppState }, commit: (s: AppState) => void) {
  const kind = useMemo(() => backend(), []);
  const [meta, setMeta] = useState<SyncMeta | null>(() => (kind ? parseMeta(safeGet(kv, META_KEY)) : null));
  const [status, setStatus] = useState<SyncStatus | 'inactif'>(meta ? 'connexion' : 'inactif');
  const engine = useRef<SyncEngine<AppState> | null>(null);
  const code = meta?.code ?? null;

  const saveMeta = useCallback(
    (m: SyncMeta | null) => {
      try {
        if (m) kv.setItem(META_KEY, JSON.stringify(m));
        else kv.removeItem?.(META_KEY);
      } catch {
        /* sans gravité : les clés en attente seront renvoyées en entier au prochain lancement */
      }
    },
    [kv],
  );

  useEffect(() => {
    if (!kind || !meta) return;
    let cancelled = false;
    setStatus('connexion');
    openTransport(kind, meta.code).then(
      (transport) => {
        if (cancelled) return;
        const e = new SyncEngine<AppState>({
          adapter: panierAdapter,
          transport,
          meta,
          saveMeta,
          onRemote: (apply) => commit(apply(stateRef.current)),
          onStatus: setStatus,
        });
        engine.current = e;
        e.start(stateRef.current);
      },
      () => !cancelled && setStatus('erreur'),
    );
    return () => {
      cancelled = true;
      engine.current?.dispose();
      engine.current = null;
    };
    // Le moteur ne redémarre que si l'on change de foyer.
  }, [kind, code]);

  const start = useCallback(
    (c: string, phase: SyncMeta['phase']) => {
      const m: SyncMeta = { code: c, device: newId(), phase, revs: {}, pending: [] };
      saveMeta(m);
      setMeta(m);
    },
    [saveMeta],
  );

  const api: SyncApi = {
    available: kind !== null,
    code,
    status,
    create: () => start(newCode(), 'creer'),
    join: (c) => start(c, 'rejoindre'),
    leave: () => {
      saveMeta(null);
      setMeta(null);
      setStatus('inactif');
    },
  };
  return { api, onLocal: (s: AppState) => engine.current?.local(s) };
}

function safeGet(kv: KV, k: string): string | null {
  try {
    return kv.getItem(k);
  } catch {
    return null;
  }
}
