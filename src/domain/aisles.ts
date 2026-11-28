import type { Aisle, AppState, Unit } from './types';
import { fold, itemKey } from './text';

export interface AisleInfo {
  label: string;
  short: string;
}

export const AISLE_INFO: Record<Aisle, AisleInfo> = {
  'fruits-legumes': { label: 'Fruits & légumes', short: 'Primeur' },
  boulangerie: { label: 'Boulangerie', short: 'Pain' },
  cremerie: { label: 'Crèmerie & œufs', short: 'Crèmerie' },
  boucherie: { label: 'Boucherie & volaille', short: 'Boucherie' },
  poissonnerie: { label: 'Poissonnerie', short: 'Poisson' },
  traiteur: { label: 'Traiteur & charcuterie', short: 'Traiteur' },
  'epicerie-salee': { label: 'Épicerie salée', short: 'Salé' },
  'epicerie-sucree': { label: 'Épicerie sucrée', short: 'Sucré' },
  monde: { label: 'Saveurs du monde', short: 'Monde' },
  surgeles: { label: 'Surgelés', short: 'Surgelés' },
  boissons: { label: 'Boissons', short: 'Boissons' },
  bebe: { label: 'Bébé', short: 'Bébé' },
  hygiene: { label: 'Hygiène & beauté', short: 'Hygiène' },
  entretien: { label: 'Entretien', short: 'Entretien' },
  animaux: { label: 'Animaux', short: 'Animaux' },
  maison: { label: 'Maison & bazar', short: 'Maison' },
  autre: { label: 'Divers', short: 'Divers' },
};

export interface CatalogLike {
  name: string;
  aisle: Aisle;
  unit: Unit | null;
  aliases?: readonly string[];
}

export interface CatalogIndex {
  exact: Map<string, CatalogLike>;
  entries: readonly CatalogLike[];
}

export function buildIndex(catalog: readonly CatalogLike[]): CatalogIndex {
  const exact = new Map<string, CatalogLike>();
  for (const e of catalog) {
    exact.set(itemKey(e.name), e);
    for (const a of e.aliases ?? []) exact.set(itemKey(a), e);
  }
  return { exact, entries: catalog };
}

export interface Resolution {
  aisle: Aisle;
  unit: Unit | null;
  /** Nom canonique du catalogue si la saisie était une abréviation (« pq » → « papier toilette »). */
  canonical: string | null;
}

/**
 * Trouve le rayon d'un produit : d'abord ce que le foyer a déjà choisi,
 * puis le catalogue (nom exact ou alias), puis le plus long produit du catalogue
 * contenu dans la saisie (« yaourt à la fraise » → yaourt), sinon « Divers ».
 */
export function resolveAisle(name: string, memory: AppState['memory'], index: CatalogIndex): Resolution {
  const key = itemKey(name);
  const remembered = memory[key];
  if (remembered) return { aisle: remembered.aisle, unit: remembered.unit, canonical: null };
  const hit = index.exact.get(key);
  // On ne remplace le mot saisi que pour les abréviations (« pq », « pdt ») : « pain » reste « pain ».
  if (hit) return { aisle: hit.aisle, unit: hit.unit, canonical: itemKey(hit.name) !== key && key.length <= 3 ? hit.name : null };

  // En français le nom principal vient en tête (« yaourt à la fraise ») : on préfère
  // la correspondance la plus tôt dans la saisie, puis la plus longue.
  const words = ` ${key} `;
  let best: CatalogLike | null = null;
  let bestPos = Infinity;
  let bestLen = 0;
  for (const [k, e] of index.exact) {
    if (k.length < 3) continue;
    const pos = words.indexOf(` ${k} `);
    if (pos < 0) continue;
    if (pos < bestPos || (pos === bestPos && k.length > bestLen)) {
      best = e;
      bestPos = pos;
      bestLen = k.length;
    }
  }
  if (best) return { aisle: best.aisle, unit: null, canonical: null };
  return { aisle: 'autre', unit: null, canonical: null };
}

/** Propositions d'autocomplétion : mémoire du foyer d'abord, puis catalogue. */
export function autocomplete(query: string, memory: AppState['memory'], index: CatalogIndex, limit = 6): { name: string; aisle: Aisle }[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const out: { name: string; aisle: Aisle; score: number }[] = [];
  const seen = new Set<string>();
  const consider = (name: string, aisle: Aisle, bonus: number) => {
    const f = fold(name);
    const k = itemKey(name);
    if (seen.has(k)) return;
    let score = -1;
    if (f.startsWith(q)) score = 3;
    else if (f.includes(` ${q}`)) score = 2;
    else if (f.includes(q)) score = 1;
    if (score < 0) return;
    seen.add(k);
    out.push({ name, aisle, score: score + bonus - f.length / 100 });
  };
  for (const m of Object.values(memory)) consider(m.name, m.aisle, 1);
  for (const e of index.entries) consider(e.name, e.aisle, 0);
  return out.sort((a, b) => b.score - a.score).slice(0, limit).map(({ name, aisle }) => ({ name, aisle }));
}
