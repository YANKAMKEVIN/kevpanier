/**
 * Synchronisation en direct entre les téléphones du foyer.
 *
 * Chaque morceau d'état partagé (une liste, un article, un membre…) est un « document »
 * repéré par une clé. Chaque écriture porte une révision (heure + appareil) : à la
 * réception, la révision la plus récente gagne. Une suppression est un document sans
 * données. Ce modèle ne dépend d'aucun serveur : le transport (Firebase, onglets du
 * navigateur, mémoire pour les tests) ne fait que stocker et diffuser ces documents.
 */

export interface Rev {
  /** Horodatage de l'écriture (ms), strictement croissant pour une même clé sur un appareil. */
  at: number;
  /** Appareil qui a écrit : départage deux écritures à la même milliseconde. */
  device: string;
}

export interface SyncDoc {
  key: string;
  rev: Rev;
  /** `null` = supprimé. */
  data: unknown;
}

export interface Change {
  key: string;
  data: unknown;
}

/** État de la connexion, affiché dans l'appli. */
export type SyncStatus = 'connexion' | 'en-ligne' | 'hors-ligne' | 'introuvable' | 'erreur';

export interface Batch {
  docs: SyncDoc[];
  /** Premier envoi complet venu du serveur (et non d'un cache local). */
  initial: boolean;
}

export interface Transport {
  /** Écrit des documents ; la promesse se résout quand le serveur les a acceptés. */
  send(docs: SyncDoc[]): Promise<void>;
  /** Reçoit les documents (tous au début, puis les changements). Renvoie de quoi arrêter. */
  listen(onBatch: (b: Batch) => void, onStatus: (s: SyncStatus) => void): () => void;
}

/** Ce que chaque appli sait de ses données : comment les découper et les réappliquer. */
export interface Adapter<S> {
  extract(state: S): Map<string, unknown>;
  /** Vérifie un document reçu ; `false` = ignoré (version future, donnée abîmée…). */
  accepts(key: string, data: unknown): boolean;
  /** Ordre d'application dans un même lot (les listes avant leurs articles). */
  rank(key: string): number;
  apply(state: S, changes: Change[]): S;
}

export function newer(a: Rev, b: Rev | undefined): boolean {
  if (!b) return true;
  return a.at !== b.at ? a.at > b.at : a.device > b.device;
}

/** JSON aux clés triées : deux objets égaux donnent la même chaîne. */
export function stable(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).filter(([, y]) => y !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : x,
  );
}
