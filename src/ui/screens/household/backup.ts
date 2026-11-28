import type { AppState } from '../../../domain/types';
import { isoDate } from '../../../domain/dates';

/** Nom du fichier d'export : `panier-AAAA-MM-JJ.json` (date locale). */
export function backupFileName(now: number): string {
  return `panier-${isoDate(new Date(now))}.json`;
}

/** Déclenche le téléchargement d'un texte. Renvoie `false` si le navigateur ne sait pas le faire. */
export function downloadText(fileName: string, text: string, type = 'application/json'): boolean {
  if (typeof URL.createObjectURL !== 'function') return false;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** Lit un fichier choisi par l'utilisateur (avec repli FileReader pour les navigateurs anciens). */
export function readFileText(file: Blob): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error ?? new Error('Lecture impossible'));
    r.readAsText(file);
  });
}

export interface BackupSummary {
  lists: number;
  items: number;
  trips: number;
  members: number;
}

export function summarize(state: AppState): BackupSummary {
  return {
    lists: state.lists.length,
    items: state.lists.reduce((n, l) => n + l.items.length, 0),
    trips: state.trips.length,
    members: state.members.length,
  };
}

export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return `${n} ${n > 1 ? pluralForm : singular}`;
}
