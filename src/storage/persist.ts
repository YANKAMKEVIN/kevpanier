import type { AppState, Recipe } from '../domain/types';
import { validateState, type LoadResult } from './schema';

export const KEY = 'kevpanier:etat';
export const BACKUP_KEY = 'kevpanier:secours';

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem?(k: string): void;
}

export interface Ctx {
  recipesFallback: readonly Recipe[];
  weekOf: string;
  makeId: () => string;
}

function parse(raw: string | null, ctx: Ctx): LoadResult {
  if (raw === null) return { state: null, warnings: [] };
  try {
    return validateState(JSON.parse(raw), ctx);
  } catch {
    return { state: null, warnings: ['Sauvegarde principale corrompue'] };
  }
}

/**
 * Charge l'état : sauvegarde principale, sinon copie de secours.
 * Renvoie `source` pour que l'interface puisse prévenir en cas de restauration.
 */
export function load(kv: KV, ctx: Ctx): LoadResult & { source: 'principale' | 'secours' | 'neuve' } {
  const main = parse(safeGet(kv, KEY), ctx);
  if (main.state) return { ...main, source: 'principale' };
  const backup = parse(safeGet(kv, BACKUP_KEY), ctx);
  if (backup.state) return { state: backup.state, warnings: [...main.warnings, 'Restauré depuis la copie de secours'], source: 'secours' };
  return { state: null, warnings: main.warnings, source: 'neuve' };
}

function safeGet(kv: KV, k: string): string | null {
  try {
    return kv.getItem(k);
  } catch {
    return null;
  }
}

export type SaveOutcome = 'ok' | 'plein' | 'erreur';

/**
 * Écrit l'état. L'ancienne version valide devient la copie de secours avant d'être remplacée :
 * une écriture interrompue laisse donc toujours une sauvegarde lisible.
 */
export function save(kv: KV, state: AppState): SaveOutcome {
  const data = JSON.stringify(state);
  try {
    const previous = kv.getItem(KEY);
    if (previous && previous !== data) kv.setItem(BACKUP_KEY, previous);
    kv.setItem(KEY, data);
    return 'ok';
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
      // Dernier recours : libérer la copie de secours pour sauver l'état courant.
      try {
        if (kv.removeItem) kv.removeItem(BACKUP_KEY);
        else kv.setItem(BACKUP_KEY, '');
        kv.setItem(KEY, data);
        return 'ok';
      } catch {
        return 'plein';
      }
    }
    return 'erreur';
  }
}
