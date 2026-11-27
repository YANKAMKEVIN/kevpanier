/** Outils de normalisation du texte saisi. */

const PLURAL_EXCEPTIONS = new Set(['ananas', 'avocats', 'brocolis', 'cassis', 'pois', 'radis', 'riz', 'jus', 'mais', 'frais', 'gras', 'anis', 'tapis', 'colis', 'lys', 'houmous', 'couscous', 'mafé', 'os', 'croquettes']);

/** Minuscules, sans accents, espaces compactés. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Singulier approximatif d'un mot français (suffisant pour rapprocher « pommes » et « pomme »). */
export function singularWord(w: string): string {
  if (w.length <= 3 || PLURAL_EXCEPTIONS.has(w)) return w;
  if (w.endsWith('eaux')) return w.slice(0, -1);
  if (w.endsWith('aux') && w.length > 4) return w.slice(0, -3) + 'al';
  if (w.endsWith('s') || w.endsWith('x')) return w.slice(0, -1);
  return w;
}

/**
 * Clé de rapprochement : « Pommes de terre » → « pomme de terre », « Œufs » → « oeuf ».
 * Seuls les mots porteurs (pas « de », « à »…) sont mis au singulier.
 */
export function itemKey(name: string): string {
  return fold(name)
    .split(' ')
    .map((w, i) => (i === 0 || w.length > 3 ? singularWord(w) : w))
    .join(' ');
}

/** Majuscule initiale pour l'affichage. */
export function capitalize(s: string): string {
  const t = s.trim();
  return t ? t.charAt(0).toLocaleUpperCase('fr-FR') + t.slice(1) : t;
}
