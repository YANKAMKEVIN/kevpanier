import type { Rev } from './types';

/** Ce que l'appareil retient de la synchronisation (hors de l'état de l'appli). */
export interface SyncMeta {
  code: string;
  device: string;
  /** `creer` : on publie tout ; `rejoindre` : on adopte ce que le foyer a déjà ; puis `actif`. */
  phase: 'creer' | 'rejoindre' | 'actif';
  revs: Record<string, Rev>;
  /** Clés écrites ici mais pas encore confirmées par le serveur (renvoyées au prochain démarrage). */
  pending: string[];
}

function isRev(v: unknown): v is Rev {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return typeof r.at === 'number' && Number.isFinite(r.at) && typeof r.device === 'string';
}

/** Lecture défensive : une métadonnée abîmée n'empêche jamais l'appli de démarrer. */
export function parseMeta(raw: string | null): SyncMeta | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (typeof o.code !== 'string' || typeof o.device !== 'string') return null;
    const phase = o.phase === 'creer' || o.phase === 'rejoindre' ? o.phase : 'actif';
    const revs: Record<string, Rev> = {};
    if (o.revs && typeof o.revs === 'object') {
      for (const [k, r] of Object.entries(o.revs as Record<string, unknown>)) if (isRev(r)) revs[k] = { at: r.at, device: r.device };
    }
    const pending = Array.isArray(o.pending) ? o.pending.filter((k): k is string => typeof k === 'string') : [];
    return { code: o.code, device: o.device, phase, revs, pending };
  } catch {
    return null;
  }
}
