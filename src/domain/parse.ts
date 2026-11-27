import type { Quantity, Unit } from './types';

export interface ParsedEntry {
  name: string;
  quantity: Quantity | null;
  urgent: boolean;
}

const UNIT_WORDS: [RegExp, Unit][] = [
  [/^(kg|kilos?|kilogrammes?)$/i, 'kg'],
  [/^(g|gr|grammes?)$/i, 'g'],
  [/^(l|litres?)$/i, 'l'],
  [/^(cl|centilitres?)$/i, 'cl'],
  [/^(ml|millilitres?)$/i, 'ml'],
  [/^(paquets?|pqts?|pack|packs)$/i, 'paquet'],
  [/^(bo[iî]tes?)$/i, 'boîte'],
  [/^(bouteilles?|btl)$/i, 'bouteille'],
  [/^(pots?)$/i, 'pot'],
  [/^(tranches?)$/i, 'tranche'],
  [/^(bottes?)$/i, 'botte'],
  [/^(sachets?)$/i, 'sachet'],
  [/^(pi[eè]ces?|pcs?)$/i, 'pièce'],
];

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3 };
const NUMBER_WORDS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, demi: 0.5, 'demie': 0.5 };

function toNumber(tok: string): number | null {
  const t = tok.toLowerCase();
  if (t in FRACTIONS) return FRACTIONS[t] ?? null;
  if (t in NUMBER_WORDS) return NUMBER_WORDS[t] ?? null;
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  if (/^\d+\/\d+$/.test(t)) {
    const [a, b] = t.split('/').map(Number);
    return a !== undefined && b ? a / b : null;
  }
  return null;
}

function toUnit(tok: string): Unit | null {
  for (const [re, u] of UNIT_WORDS) if (re.test(tok)) return u;
  return null;
}

/**
 * Comprend une saisie libre :
 * « 2 kg pommes », « pommes 2kg », « 6 œufs », « lait x2 », « 3 paquets de pâtes »,
 * « 1,5 l de lait », « une baguette », « pain ! » (urgent).
 */
export function parseEntry(raw: string): ParsedEntry {
  let s = raw.trim().replace(/\s+/g, ' ');
  let urgent = false;
  if (/!+$/.test(s)) {
    urgent = true;
    s = s.replace(/\s*!+$/, '');
  }
  // Colle les nombres à leurs unités : « 2kg » → « 2 kg ».
  s = s.replace(/(\d)([a-zA-Zéèî]+)\b/g, (m, d: string, u: string) => (toUnit(u) ? `${d} ${u}` : m));

  let amount: number | null = null;
  let unit: Unit | null = null;

  // « x2 », « ×3 », « 2x » en fin ou début.
  const mult = s.match(/(?:^|\s)[x×]\s?(\d+)$/i) ?? s.match(/^(\d+)\s?[x×]\s/i);
  if (mult?.[1]) {
    amount = Number(mult[1]);
    s = s.replace(mult[0], ' ').trim();
  }

  let tokens = s.split(' ').filter(Boolean);

  if (amount === null && tokens.length > 1) {
    const first = toNumber(tokens[0] ?? '');
    if (first !== null && first > 0) {
      amount = first;
      tokens = tokens.slice(1);
      const u = toUnit(tokens[0] ?? '');
      if (u && tokens.length > 1) {
        unit = u;
        tokens = tokens.slice(1);
      }
    } else {
      // Quantité en fin : « pommes 2 kg », « lait 2 ».
      const last = tokens[tokens.length - 1] ?? '';
      const beforeLast = tokens[tokens.length - 2] ?? '';
      const lu = toUnit(last);
      const bn = toNumber(beforeLast);
      if (lu && bn !== null && tokens.length > 2) {
        amount = bn;
        unit = lu;
        tokens = tokens.slice(0, -2);
      } else {
        const ln = toNumber(last);
        if (ln !== null && ln > 0 && !(last.toLowerCase() in NUMBER_WORDS)) {
          amount = ln;
          tokens = tokens.slice(0, -1);
        }
      }
    }
  }

  // « de », « d' » après la quantité : « 3 paquets de pâtes ».
  if (amount !== null && tokens.length > 1 && /^(de|des|du|d')$/i.test(tokens[0] ?? '')) tokens = tokens.slice(1);
  let name = tokens.join(' ');
  if (amount !== null) name = name.replace(/^d'/i, '');

  name = name.trim();
  if (!name) return { name: raw.trim().replace(/!+$/, '').trim(), quantity: null, urgent };
  return { name, quantity: amount !== null ? { amount, unit: unit ?? 'pièce' } : null, urgent };
}
