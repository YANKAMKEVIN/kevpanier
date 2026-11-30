/**
 * Code du foyer : 12 caractères sans ambiguïté (ni 0/O, ni 1/I/L), soit ~59 bits d'aléa.
 * Le connaître suffit pour rejoindre le foyer : il se partage comme une clé de maison.
 */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function newCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const out: string[] = [];
  while (out.length < 12) {
    for (const b of random(16)) {
      // Rejet des valeurs hautes pour une distribution uniforme.
      if (b < 248 && out.length < 12) out.push(ALPHABET[b % ALPHABET.length]!);
    }
  }
  return out.join('');
}

/** Tolère espaces, tirets et minuscules ; refuse tout caractère hors alphabet. */
export function normalizeCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[\s-]/g, '');
  return c.length === 12 && [...c].every((ch) => ALPHABET.includes(ch)) ? c : null;
}

export function formatCode(code: string): string {
  return code.replace(/(.{4})(?=.)/g, '$1-');
}

const PARAM = 'rejoindre';

export function inviteLink(base: string, code: string): string {
  const url = new URL(base);
  url.hash = `${PARAM}=${formatCode(code)}`;
  return url.toString();
}

/** Code d'invitation présent dans l'adresse (#rejoindre=XXXX-XXXX-XXXX). */
export function codeFromHash(hash: string): string | null {
  const m = new RegExp(`${PARAM}=([\\w-]+)`).exec(hash);
  return m ? normalizeCode(m[1]!) : null;
}
