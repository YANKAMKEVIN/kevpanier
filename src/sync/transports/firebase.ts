import type { Rev, SyncDoc, SyncStatus, Transport } from '../types';

/**
 * Transport Firebase Realtime Database, sans SDK :
 * - lecture en direct par flux d'événements (EventSource, `text/event-stream`) ;
 * - écriture groupée par une requête PATCH (mise à jour atomique de plusieurs clés).
 * Un nœud par clé : { at, device, data } ; `data` est du JSON en texte, absent si supprimé.
 */
export interface Stored {
  at: number;
  device: string;
  data?: string;
}

export function encode(d: SyncDoc): Stored {
  const s: Stored = { at: d.rev.at, device: d.rev.device };
  if (d.data !== null) s.data = JSON.stringify(d.data);
  return s;
}

export function decode(key: string, v: unknown): SyncDoc | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Stored>;
  if (typeof o.at !== 'number' || typeof o.device !== 'string') return null;
  let data: unknown = null;
  if (typeof o.data === 'string') {
    try {
      data = JSON.parse(o.data);
    } catch {
      return null;
    }
  }
  const rev: Rev = { at: o.at, device: o.device };
  return { key, rev, data };
}

/** La base interdit . $ # [ ] / dans un nom de nœud : on les encode, réversiblement. */
export function nodeName(key: string): string {
  return key.replace(/[.$#[\]/%]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);
}

export function keyOf(node: string): string {
  return node.replace(/%([0-9A-F]{2})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)));
}

/** Documents d'un événement `put` / `patch` du flux. */
export function docsFromEvent(kind: 'put' | 'patch', path: string, data: unknown): SyncDoc[] {
  const out: SyncDoc[] = [];
  const add = (node: string, v: unknown) => {
    const d = decode(keyOf(node), v);
    if (d) out.push(d);
  };
  const segs = path.split('/').filter(Boolean);
  if (segs.length === 0) {
    if (data && typeof data === 'object') for (const [node, v] of Object.entries(data)) add(node, v);
  } else if (segs.length === 1 && kind === 'put') {
    add(segs[0]!, data);
  }
  // Les écritures de l'appli remplacent toujours un nœud entier : pas de mise à jour plus profonde.
  return out;
}

type Fetch = (url: string, init: { method: string; body: string; headers: Record<string, string> }) => Promise<{ ok: boolean; status: number }>;
export interface Source {
  addEventListener(type: string, f: (e: MessageEvent<string>) => void): void;
  close(): void;
  onopen: ((e: Event) => void) | null;
  onerror: ((e: Event) => void) | null;
}

export interface FirebaseDeps {
  fetch?: Fetch;
  eventSource?: (url: string) => Source;
}

export function firebaseTransport(databaseUrl: string, collection: string, code: string, deps: FirebaseDeps = {}): Transport {
  const base = `${databaseUrl.replace(/\/+$/, '')}/${collection}/${code}/docs.json`;
  const doFetch: Fetch = deps.fetch ?? ((u, i) => fetch(u, i));
  const open = deps.eventSource ?? ((u: string) => new EventSource(u) as unknown as Source);

  return {
    async send(docs) {
      const body: Record<string, Stored> = {};
      for (const d of docs) body[nodeName(d.key)] = encode(d);
      const res = await doFetch(base, { method: 'PATCH', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
      if (!res.ok) throw new Error(`Écriture refusée (${res.status})`);
    },
    listen(onBatch, report: (s: SyncStatus) => void) {
      let last: SyncStatus | null = null;
      const onStatus = (s: SyncStatus) => {
        if (s !== last) report((last = s));
      };
      onStatus('connexion');
      const es = open(base);
      let first = true;
      const handle = (kind: 'put' | 'patch') => (e: MessageEvent<string>) => {
        let msg: { path?: unknown; data?: unknown };
        try {
          msg = JSON.parse(e.data) as { path?: unknown; data?: unknown };
        } catch {
          return;
        }
        if (typeof msg.path !== 'string') return;
        const docs = docsFromEvent(kind, msg.path, msg.data);
        // Le premier `put` sur « / » est l'état complet du foyer (null s'il n'existe pas).
        const initial = first && kind === 'put' && msg.path === '/';
        if (initial) first = false;
        onStatus('en-ligne');
        if (initial || docs.length > 0) onBatch({ docs, initial });
      };
      es.addEventListener('put', handle('put'));
      es.addEventListener('patch', handle('patch'));
      es.addEventListener('cancel', () => onStatus('erreur'));
      es.onopen = () => onStatus('en-ligne');
      // EventSource se reconnecte tout seul ; en attendant, l'appli continue hors ligne.
      es.onerror = () => onStatus('hors-ligne');
      return () => es.close();
    },
  };
}
