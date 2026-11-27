import type { Day } from './types';
import { DAYS } from './types';

/** Lundi de la semaine contenant `d`, au format AAAA-MM-JJ (heure locale). */
export function mondayOf(d: Date): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - offset);
  return isoDate(x);
}

export function isoDate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function dayOf(d: Date): Day {
  return DAYS[(d.getDay() + 6) % 7] as Day;
}

/** Date réelle d'un jour de la semaine planifiée. */
export function dateOfDay(weekOf: string, day: Day): Date {
  const [y, m, dd] = weekOf.split('-').map(Number);
  const base = new Date(y ?? 1970, (m ?? 1) - 1, dd ?? 1);
  base.setDate(base.getDate() + DAYS.indexOf(day));
  return base;
}

const rtf = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' });
const dtf = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** « aujourd'hui », « hier », « il y a 3 jours », puis la date complète au-delà d'une semaine. */
export function relativeDay(at: number, now: number): string {
  const a = new Date(at);
  const n = new Date(now);
  const da = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const dn = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  const diff = Math.round((da - dn) / 86_400_000);
  if (diff > -7) return rtf.format(diff, 'day');
  return dtf.format(a);
}

export function shortDate(d: Date): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(d);
}
