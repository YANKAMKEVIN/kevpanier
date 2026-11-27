import type { Quantity, Unit } from './types';

type Dimension = 'masse' | 'volume' | 'compte';

const BASE: Partial<Record<Unit, { dim: Dimension; factor: number }>> = {
  g: { dim: 'masse', factor: 1 },
  kg: { dim: 'masse', factor: 1000 },
  ml: { dim: 'volume', factor: 1 },
  cl: { dim: 'volume', factor: 10 },
  l: { dim: 'volume', factor: 1000 },
};

/** Arrondi lisible : 0,25 → 0.25 ; 1.3333 → 1.35 (au 0,05 près) ; 12.4 → 12.5. */
export function roundNice(n: number): number {
  if (n >= 100) return Math.round(n / 10) * 10;
  if (n >= 10) return Math.round(n * 2) / 2;
  return Math.round(n * 20) / 20;
}

/** Deux quantités sont-elles additionnables (même unité ou même dimension métrique) ? */
export function compatible(a: Quantity, b: Quantity): boolean {
  if (a.unit === b.unit) return true;
  const ba = BASE[a.unit];
  const bb = BASE[b.unit];
  return !!ba && !!bb && ba.dim === bb.dim;
}

/** Normalise vers l'unité la plus lisible (1500 g → 1,5 kg ; 0,2 l → 20 cl). */
export function simplify(q: Quantity): Quantity {
  const b = BASE[q.unit];
  if (!b) return { amount: roundNice(q.amount), unit: q.unit };
  const base = q.amount * b.factor;
  if (b.dim === 'masse') return base >= 1000 ? { amount: roundNice(base / 1000), unit: 'kg' } : { amount: roundNice(base), unit: 'g' };
  if (base >= 1000) return { amount: roundNice(base / 1000), unit: 'l' };
  if (base >= 100 && base % 10 === 0) return { amount: roundNice(base / 10), unit: 'cl' };
  return { amount: roundNice(base), unit: 'ml' };
}

/** Somme de deux quantités compatibles. Lève une erreur sinon (vérifier `compatible` avant). */
export function add(a: Quantity, b: Quantity): Quantity {
  if (a.unit === b.unit && !BASE[a.unit]) return { amount: roundNice(a.amount + b.amount), unit: a.unit };
  const ba = BASE[a.unit];
  const bb = BASE[b.unit];
  if (!ba || !bb || ba.dim !== bb.dim) throw new Error(`Unités incompatibles : ${a.unit} / ${b.unit}`);
  const unit: Unit = ba.dim === 'masse' ? 'g' : 'ml';
  return simplify({ amount: a.amount * ba.factor + b.amount * bb.factor, unit });
}

export function scale(q: Quantity, factor: number): Quantity {
  const scaled = { amount: q.amount * factor, unit: q.unit };
  // Les pièces se comptent en entiers (au demi près pour les petites quantités).
  if (q.unit === 'pièce' || q.unit === 'botte' || q.unit === 'boîte' || q.unit === 'paquet' || q.unit === 'sachet' || q.unit === 'bouteille' || q.unit === 'pot') {
    return { amount: Math.max(0.5, scaled.amount < 2 ? Math.ceil(scaled.amount * 2) / 2 : Math.ceil(scaled.amount)), unit: q.unit };
  }
  return simplify(scaled);
}

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

const PLURALS: Partial<Record<Unit, string>> = { pièce: 'pièces', paquet: 'paquets', boîte: 'boîtes', bouteille: 'bouteilles', pot: 'pots', tranche: 'tranches', botte: 'bottes', sachet: 'sachets' };

/** « 2 », « 1,5 kg », « 3 paquets », « 20 cl ». Les pièces s'affichent sans unité. */
export function formatQuantity(q: Quantity | null): string {
  if (!q) return '';
  const n = nf.format(q.amount);
  if (q.unit === 'pièce') return n;
  const unit = q.amount >= 2 ? (PLURALS[q.unit] ?? q.unit) : q.unit;
  return `${n} ${unit}`;
}
