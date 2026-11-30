import { describe, expect, it } from 'vitest';
import { initialState } from '../../src/domain/initial';
import { reducer, type Action } from '../../src/domain/reducer';
import type { AppState } from '../../src/domain/types';
import { codeFromHash, formatCode, inviteLink, newCode, normalizeCode } from '../../src/sync/code';
import { SyncEngine } from '../../src/sync/engine';
import { parseMeta, type SyncMeta } from '../../src/sync/meta';
import { panierAdapter } from '../../src/sync/panier';
import { decode, docsFromEvent, encode, firebaseTransport, keyOf, nodeName } from '../../src/sync/transports/firebase';
import { MemoryHub } from '../../src/sync/transports/memoire';
import { newer, stable, type SyncStatus } from '../../src/sync/types';

let seq = 0;
const makeId = () => `id${++seq}`;

/** Un téléphone : son état, son moteur, et un réveil réglable pour départager les écritures. */
class Phone {
  state: AppState;
  clock = 1_000;
  statuses: SyncStatus[] = [];
  saved: SyncMeta | null = null;
  readonly engine: SyncEngine<AppState>;

  constructor(hub: MemoryHub, device: string, phase: SyncMeta['phase'], state?: AppState) {
    this.state = state ?? initialState(new Date(2026, 10, 30), [], makeId);
    this.engine = new SyncEngine<AppState>({
      adapter: panierAdapter,
      transport: hub.transport(),
      meta: { code: 'ABCDEFGHJKMN', device, phase, revs: {}, pending: [] },
      saveMeta: (m) => (this.saved = structuredClone(m)),
      onRemote: (apply) => {
        this.state = apply(this.state);
        this.engine.local(this.state);
      },
      onStatus: (s) => this.statuses.push(s),
      now: () => this.clock,
    });
    this.engine.start(this.state);
  }

  do(a: Action): void {
    this.clock += 10;
    this.state = reducer(this.state, a);
    this.engine.local(this.state);
  }

  get list() {
    return this.state.lists.find((l) => l.id === this.state.activeListId)!;
  }

  names(): string[] {
    return this.list.items.map((i) => `${i.name}${i.checked ? ' ✓' : ''}`).sort();
  }
}

function add(p: Phone, name: string): void {
  p.do({ type: 'item/add', listId: p.list.id, id: makeId(), at: p.clock, name, quantity: null, aisle: 'autre', by: null });
}

function pair(): { hub: MemoryHub; a: Phone; b: Phone } {
  const hub = new MemoryHub();
  const a = new Phone(hub, 'tel-a', 'creer');
  a.do({ type: 'settings/update', patch: { householdName: 'Famille Yankam' } });
  const b = new Phone(hub, 'tel-b', 'rejoindre');
  return { hub, a, b };
}

describe('rejoindre un foyer', () => {
  it('adopte les listes, membres et nom du foyer sans garder ses propres listes vides', () => {
    const { a, b } = pair();
    expect(b.state.settings.householdName).toBe('Famille Yankam');
    expect(b.state.lists.map((l) => l.id)).toEqual(a.state.lists.map((l) => l.id));
    expect(b.state.members.map((m) => m.id)).toEqual(a.state.members.map((m) => m.id));
    // « Qui suis-je » reste propre au téléphone : il est à choisir dans le foyer.
    expect(b.state.settings.me).toBeNull();
    expect(b.engine.meta.phase).toBe('actif');
  });

  it('signale un code inconnu sans rien effacer', () => {
    const hub = new MemoryHub();
    const b = new Phone(hub, 'tel-b', 'rejoindre');
    const avant = b.state;
    expect(b.statuses).toContain('introuvable');
    expect(b.state).toBe(avant);
    expect(b.engine.meta.phase).toBe('rejoindre');
  });
});

describe('en direct', () => {
  it('un article ajouté sur un téléphone apparaît sur l’autre, coché aussi', () => {
    const { a, b } = pair();
    add(a, 'lait');
    add(b, 'pain');
    expect(a.names()).toEqual(['Lait', 'Pain']);
    expect(b.names()).toEqual(['Lait', 'Pain']);
    const pain = a.list.items.find((i) => i.name === 'Pain')!;
    a.do({ type: 'item/toggle', listId: a.list.id, itemId: pain.id, at: a.clock });
    expect(b.names()).toEqual(['Lait', 'Pain ✓']);
  });

  it('deux personnes cochent deux articles différents en même temps : les deux restent cochés', () => {
    const { a, b } = pair();
    add(a, 'lait');
    add(a, 'oeufs');
    const [lait, oeufs] = a.list.items;
    a.do({ type: 'item/toggle', listId: a.list.id, itemId: lait!.id, at: 1 });
    b.do({ type: 'item/toggle', listId: b.list.id, itemId: oeufs!.id, at: 1 });
    expect(a.names()).toEqual(['Lait ✓', 'Oeufs ✓']);
    expect(b.names()).toEqual(['Lait ✓', 'Oeufs ✓']);
  });

  it('sur le même article, la modification la plus récente gagne partout', () => {
    const { hub, a, b } = pair();
    add(a, 'lait');
    const id = a.list.items[0]!.id;
    hub.online = false;
    a.clock = 5_000;
    b.clock = 6_000;
    a.do({ type: 'item/update', listId: a.list.id, itemId: id, patch: { note: 'demi-écrémé' } });
    b.do({ type: 'item/update', listId: b.list.id, itemId: id, patch: { note: 'entier' } });
    hub.reconnect();
    expect(a.list.items[0]!.note).toBe('entier');
    expect(b.list.items[0]!.note).toBe('entier');
  });

  it('une suppression se propage, et un article supprimé n’est pas ressuscité par un écho', () => {
    const { a, b } = pair();
    add(a, 'lait');
    const id = a.list.items[0]!.id;
    b.do({ type: 'item/remove', listId: b.list.id, itemId: id });
    expect(a.list.items).toEqual([]);
    a.do({ type: 'settings/update', patch: { theme: 'sombre' } });
    expect(b.list.items).toEqual([]);
  });

  it('terminer la course partage l’historique et vide les articles achetés', () => {
    const { a, b } = pair();
    add(a, 'lait');
    add(a, 'pain');
    a.do({ type: 'item/toggle', listId: a.list.id, itemId: a.list.items[0]!.id, at: a.clock });
    b.do({ type: 'trip/finish', listId: b.list.id, id: makeId(), at: b.clock });
    expect(a.names()).toEqual(['Pain']);
    expect(a.state.trips).toHaveLength(1);
    expect(a.state.trips[0]!.items.map((i) => i.name)).toEqual(['Lait']);
  });

  it('une nouvelle liste et ses articles arrivent ensemble', () => {
    const { a, b } = pair();
    const listId = makeId();
    a.do({ type: 'list/create', id: listId, at: a.clock, name: 'Marché', emoji: '🥕' });
    a.do({ type: 'item/add', listId, id: makeId(), at: a.clock, name: 'plantain', quantity: null, aisle: 'fruits-legumes', by: null });
    const marche = b.state.lists.find((l) => l.id === listId);
    expect(marche?.name).toBe('Marché');
    expect(marche?.items.map((i) => i.name)).toEqual(['Plantain']);
    // La liste ouverte reste un choix de chaque téléphone.
    expect(b.state.activeListId).not.toBe(listId);
  });

  it('ce qui est fait hors ligne est envoyé au retour du réseau, même après redémarrage', () => {
    const { hub, a } = pair();
    hub.online = false;
    add(a, 'café');
    expect(a.saved?.pending.some((k) => k.startsWith('article:'))).toBe(true);
    // Redémarrage de l'appli, toujours hors ligne : le moteur repart des clés en attente.
    a.engine.dispose();
    hub.reconnect();
    const meta = parseMeta(JSON.stringify(a.saved))!;
    const relance = new SyncEngine<AppState>({
      adapter: panierAdapter,
      transport: hub.transport(),
      meta,
      saveMeta: () => undefined,
      onRemote: () => undefined,
      onStatus: () => undefined,
    });
    relance.start(a.state);
    expect([...hub.docs.values()].some((d) => (d.data as { name?: string } | null)?.name === 'Café')).toBe(true);
  });

  it('ignore une donnée abîmée ou inconnue sans s’arrêter', () => {
    const { hub, a } = pair();
    hub.transport().send([
      { key: 'article:x:y', rev: { at: 9e12, device: 'z' }, data: { pas: 'un article' } },
      { key: 'inconnu:1', rev: { at: 9e12, device: 'z' }, data: { a: 1 } },
    ]);
    add(a, 'riz');
    expect(a.names()).toEqual(['Riz']);
  });

  it('ne garde jamais un téléphone sans liste', () => {
    const { hub, a } = pair();
    hub.transport().send([{ key: `liste:${a.list.id}`, rev: { at: 9e12, device: 'z' }, data: null }]);
    expect(a.state.lists).toHaveLength(1);
  });
});

describe('outils', () => {
  it('révisions : la plus récente gagne, l’appareil départage', () => {
    expect(newer({ at: 2, device: 'a' }, { at: 1, device: 'z' })).toBe(true);
    expect(newer({ at: 1, device: 'b' }, { at: 1, device: 'a' })).toBe(true);
    expect(newer({ at: 1, device: 'a' }, { at: 1, device: 'a' })).toBe(false);
    expect(newer({ at: 1, device: 'a' }, undefined)).toBe(true);
  });

  it('JSON stable quel que soit l’ordre des clés', () => {
    expect(stable({ b: 1, a: { d: 2, c: [3, { f: 1, e: 2 }] } })).toBe(stable({ a: { c: [3, { e: 2, f: 1 }], d: 2 }, b: 1 }));
    expect(stable({ a: undefined, b: 1 })).toBe('{"b":1}');
  });

  it('code du foyer : alphabet sans ambiguïté, saisie tolérante, lien d’invitation', () => {
    const code = newCode();
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{12}$/);
    expect(normalizeCode(` ${formatCode(code).toLowerCase()} `)).toBe(code);
    expect(normalizeCode('ABCD-EFGH-IJK0')).toBeNull();
    const lien = inviteLink('https://exemple.fr/kevpanier/?x=1', code);
    expect(codeFromHash(new URL(lien).hash)).toBe(code);
    expect(codeFromHash('#/liste')).toBeNull();
  });

  it('métadonnées : lecture défensive', () => {
    expect(parseMeta(null)).toBeNull();
    expect(parseMeta('{oups')).toBeNull();
    expect(parseMeta('{"code":"A"}')).toBeNull();
    expect(parseMeta('{"code":"A","device":"d","revs":{"k":{"at":"x"},"j":{"at":1,"device":"d"}},"pending":["k",3]}')).toEqual({
      code: 'A',
      device: 'd',
      phase: 'actif',
      revs: { j: { at: 1, device: 'd' } },
      pending: ['k'],
    });
  });

  it('format de la base : aller-retour et noms de nœuds sûrs', () => {
    const d = { key: 'article:a:b', rev: { at: 3, device: 'x' }, data: { name: 'Lait' } };
    expect(decode(d.key, encode(d))).toEqual(d);
    const suppression = { key: 'k', rev: { at: 1, device: 'x' }, data: null };
    expect(encode(suppression)).toEqual({ at: 1, device: 'x' });
    expect(decode('k', encode(suppression))).toEqual(suppression);
    expect(decode('k', { at: 1 })).toBeNull();
    expect(decode('k', { at: 1, device: 'x', data: '{oups' })).toBeNull();
    expect(decode('k', 'texte')).toBeNull();
    const bizarre = 'a.b$c#d[e]f/g%h';
    expect(nodeName(bizarre)).not.toMatch(/[.$#[\]/]/);
    expect(keyOf(nodeName(bizarre))).toBe(bizarre);
  });
});

describe('Firebase Realtime Database (sans SDK)', () => {
  class FausseSource {
    static derniere: FausseSource | null = null;
    onopen: ((e: Event) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    fermee = false;
    readonly ecoutes = new Map<string, (e: MessageEvent<string>) => void>();
    constructor(readonly url: string) {
      FausseSource.derniere = this;
    }
    addEventListener(type: string, f: (e: MessageEvent<string>) => void) {
      this.ecoutes.set(type, f);
    }
    close() {
      this.fermee = true;
    }
    emettre(type: string, data: unknown) {
      this.ecoutes.get(type)?.({ data: JSON.stringify(data) } as MessageEvent<string>);
    }
  }

  it('lit le flux : état complet, ajouts, mises à jour groupées', () => {
    const batches: { docs: { key: string }[]; initial: boolean }[] = [];
    const statuts: string[] = [];
    const t = firebaseTransport('https://kevfamille.europe-west1.firebasedatabase.app/', 'panier', 'ABCDEFGHJKMN', {
      eventSource: (u) => new FausseSource(u),
    });
    const stop = t.listen((b) => batches.push(b), (s) => statuts.push(s));
    const src = FausseSource.derniere!;
    expect(src.url).toBe('https://kevfamille.europe-west1.firebasedatabase.app/panier/ABCDEFGHJKMN/docs.json');
    src.emettre('put', { path: '/', data: null });
    src.emettre('put', { path: `/${nodeName('article:l:1')}`, data: { at: 2, device: 'a', data: '{"name":"Lait"}' } });
    src.emettre('patch', { path: '/', data: { 'membre:m': { at: 3, device: 'b', data: '{"id":"m"}' }, abime: 4 } });
    src.emettre('put', { path: '/x/at', data: 5 });
    src.onerror?.(new Event('error'));
    expect(batches).toEqual([
      { docs: [], initial: true },
      { docs: [{ key: 'article:l:1', rev: { at: 2, device: 'a' }, data: { name: 'Lait' } }], initial: false },
      { docs: [{ key: 'membre:m', rev: { at: 3, device: 'b' }, data: { id: 'm' } }], initial: false },
    ]);
    expect(statuts).toEqual(['connexion', 'en-ligne', 'hors-ligne']);
    stop();
    expect(src.fermee).toBe(true);
    expect(docsFromEvent('patch', '/x', { at: 1 })).toEqual([]);
  });

  it('écrit en un seul PATCH, et signale un refus', async () => {
    const appels: { url: string; method: string; body: string }[] = [];
    let ok = true;
    const t = firebaseTransport('https://base.example', 'panier', 'ABCDEFGHJKMN', {
      fetch: (url, init) => {
        appels.push({ url, method: init.method, body: init.body });
        return Promise.resolve({ ok, status: ok ? 200 : 401 });
      },
    });
    await t.send([
      { key: 'liste:1', rev: { at: 1, device: 'a' }, data: { name: 'Marché' } },
      { key: 'article:1:2', rev: { at: 1, device: 'a' }, data: null },
    ]);
    expect(appels[0]!.method).toBe('PATCH');
    expect(appels[0]!.url).toBe('https://base.example/panier/ABCDEFGHJKMN/docs.json');
    expect(JSON.parse(appels[0]!.body)).toEqual({ 'liste:1': { at: 1, device: 'a', data: '{"name":"Marché"}' }, 'article:1:2': { at: 1, device: 'a' } });
    ok = false;
    await expect(t.send([{ key: 'k', rev: { at: 1, device: 'a' }, data: 1 }])).rejects.toThrow('401');
  });
});

describe('retour du réseau', () => {
  it('renvoie ce qui attendait dès que la connexion revient, sans redémarrer', () => {
    const hub = new MemoryHub();
    const statuts: ((s: SyncStatus) => void)[] = [];
    const base = hub.transport();
    let echoue = true;
    const transport = {
      send: (docs: Parameters<typeof base.send>[0]) => (echoue ? Promise.reject(new Error('hors ligne')) : base.send(docs)),
      listen: (onBatch: Parameters<typeof base.listen>[0], onStatus: (s: SyncStatus) => void) => {
        statuts.push(onStatus);
        return base.listen(onBatch, onStatus);
      },
    };
    let state = initialState(new Date(2026, 10, 30), [], makeId);
    const engine = new SyncEngine<AppState>({ adapter: panierAdapter, transport, meta: { code: 'C', device: 'd', phase: 'creer', revs: {}, pending: [] }, saveMeta: () => undefined, onRemote: () => undefined, onStatus: () => undefined });
    engine.start(state);
    state = reducer(state, { type: 'item/add', listId: state.activeListId, id: 'x1', at: 1, name: 'thé', quantity: null, aisle: 'autre', by: null });
    engine.local(state);
    return Promise.resolve().then(async () => {
      await new Promise((r) => setTimeout(r, 0));
      echoue = false;
      statuts[0]!('hors-ligne');
      statuts[0]!('en-ligne');
      await new Promise((r) => setTimeout(r, 0));
      expect(hub.docs.has(`article:${state.activeListId}:x1`)).toBe(true);
    });
  });
});
