/** Identifiant court, unique en pratique (horodatage + aléa). */
export function newId(): string {
  const rnd = typeof crypto !== 'undefined' && 'getRandomValues' in crypto ? crypto.getRandomValues(new Uint32Array(2)) : [Math.random() * 2 ** 32, Math.random() * 2 ** 32];
  return Date.now().toString(36) + Array.from(rnd, (n) => (n >>> 0).toString(36)).join('').slice(0, 10);
}
