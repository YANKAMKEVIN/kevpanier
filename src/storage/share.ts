import type { AppState, Item, ShoppingList } from '../domain/types';
import { AISLE_INFO } from '../domain/aisles';
import { formatQuantity } from '../domain/quantity';
import { groupByAisle } from '../domain/reducer';

/** Fichier d'export complet du foyer (sauvegarde manuelle ou transfert vers un autre téléphone). */
export interface ExportFile {
  app: 'panier';
  exportedAt: number;
  state: AppState;
}

export function toExportFile(state: AppState, now: number): string {
  const file: ExportFile = { app: 'panier', exportedAt: now, state };
  return JSON.stringify(file, null, 1);
}

/** Extrait l'état brut d'un fichier importé (validé ensuite par `validateState`). */
export function fromExportFile(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed === 'object' && parsed !== null && (parsed as { app?: unknown }).app === 'panier') return (parsed as ExportFile).state;
  throw new Error('Ce fichier ne vient pas de Panier');
}

/** Liste lisible à envoyer par SMS / WhatsApp, rangée par rayon. */
export function listAsText(list: ShoppingList, householdName: string): string {
  const lines = [`${list.emoji} ${list.name} — ${householdName}`, ''];
  for (const g of groupByAisle(list)) {
    lines.push(AISLE_INFO[g.aisle].label.toUpperCase());
    for (const i of g.items) lines.push(`☐ ${describe(i)}`);
    lines.push('');
  }
  if (lines.length === 2) lines.push('(liste vide)');
  return lines.join('\n').trim();
}

export function describe(i: Pick<Item, 'name' | 'quantity' | 'note' | 'urgent'>): string {
  const q = formatQuantity(i.quantity);
  return `${q ? q + ' ' : ''}${i.name}${i.note ? ` (${i.note})` : ''}${i.urgent ? ' !' : ''}`;
}

// --- Code de partage d'une liste : compressé et encodé dans un lien. ---

interface SharedList {
  n: string;
  e: string;
  i: [name: string, amount: number | 0, unit: string, aisle: string, note: string][];
}

function b64urlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const body = new Response(bytes).body;
  if (!body) throw new Error('Flux indisponible');
  const res = new Response(body.pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

/** Encode les articles non cochés d'une liste en un code compact pour un lien `#partage=`. */
export async function encodeList(list: ShoppingList): Promise<string> {
  const data: SharedList = {
    n: list.name,
    e: list.emoji,
    i: list.items.filter((i) => !i.checked).map((i) => [i.name, i.quantity?.amount ?? 0, i.quantity?.unit ?? '', i.aisle, i.note]),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return b64urlEncode(await pipe(bytes, new CompressionStream('deflate-raw')));
}

export interface DecodedList {
  name: string;
  emoji: string;
  items: { name: string; quantity: { amount: number; unit: string } | null; aisle: string; note: string }[];
}

export async function decodeList(code: string): Promise<DecodedList> {
  const bytes = await pipe(b64urlDecode(code), new DecompressionStream('deflate-raw'));
  const data = JSON.parse(new TextDecoder().decode(bytes)) as SharedList;
  if (!data || !Array.isArray(data.i)) throw new Error('Code de partage invalide');
  return {
    name: String(data.n ?? 'Liste partagée'),
    emoji: String(data.e ?? '🛒'),
    items: data.i.slice(0, 500).map(([name, amount, unit, aisle, note]) => ({ name: String(name), quantity: amount ? { amount: Number(amount), unit: String(unit) } : null, aisle: String(aisle), note: String(note ?? '') })),
  };
}
