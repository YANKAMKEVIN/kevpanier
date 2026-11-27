import { describe, expect, it } from 'vitest';
import type { AppState } from '../../src/domain/types';
import { BACKUP_KEY, KEY, load, save, type KV } from '../../src/storage/persist';
import { MIGRATIONS, migrate, validateState } from '../../src/storage/schema';
import { decodeList, describe as describeItem, encodeList, fromExportFile, listAsText, toExportFile } from '../../src/storage/share';
import { SCHEMA_VERSION } from '../../src/domain/initial';
import { activeList } from '../../src/domain/reducer';
import { addAction, fresh, makeIds, run, T0 } from './helpers';

const ctx = { recipesFallback: [], weekOf: '2026-11-23', makeId: makeIds('v') };

function memKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

function sample(): AppState {
  const s0 = fresh();
  return run(s0, addAction(s0, 'lait', { quantity: { amount: 2, unit: 'l' }, aisle: 'cremerie' }), addAction(s0, 'pain', { aisle: 'boulangerie', urgent: true }));
}

describe('validateState', () => {
  it('accepte un état valide sans perte', () => {
    const s = sample();
    const r = validateState(JSON.parse(JSON.stringify(s)), ctx);
    expect(r.warnings).toEqual([]);
    expect(r.state).toEqual(s);
  });

  it('écarte les lignes abîmées et garde le reste', () => {
    const s = JSON.parse(JSON.stringify(sample()));
    s.lists[0].items.push({ id: '', name: 'sans id' }, null, { id: 'z', name: 'Zèbre', quantity: { amount: -3, unit: 'kg' }, aisle: 'inexistant' });
    s.lists.push('n’importe quoi');
    const r = validateState(s, ctx);
    const items = r.state!.lists[0]!.items;
    expect(items.map((i) => i.name)).toEqual(['Lait', 'Pain', 'Zèbre']);
    expect(items[2]).toMatchObject({ quantity: null, aisle: 'autre' });
    expect(r.warnings).toContain('1 liste(s) abîmée(s) écartée(s)');
  });

  it('reconstitue une liste si aucune n’est valide', () => {
    const r = validateState({ version: 1, lists: [] }, ctx);
    expect(r.state!.lists).toHaveLength(1);
    expect(r.state!.activeListId).toBe(r.state!.lists[0]!.id);
    expect(r.state!.settings).toEqual({ householdName: 'Notre foyer', defaultServings: 4, theme: 'auto', me: null });
  });

  it('refuse ce qui n’est pas un objet', () => {
    expect(validateState('texte', ctx).state).toBeNull();
    expect(validateState([1, 2], ctx).state).toBeNull();
  });

  it('prévient si la sauvegarde vient du futur', () => {
    expect(validateState({ version: SCHEMA_VERSION + 1 }, ctx).warnings[0]).toMatch(/plus récente/);
  });

  it('remet à jour les recettes livrées et garde celles du foyer', () => {
    const builtin = { id: 'r-a', name: 'Nouvelle version', emoji: '🍲', servings: 4, minutes: 10, tags: [], ingredients: [], builtin: true };
    const raw = {
      version: 1,
      recipes: [{ ...builtin, name: 'Ancienne' }, { id: 'r-perso', name: 'Mamie', servings: 4, ingredients: [{ name: 'farine' }] }],
      plan: { weekOf: '2026-11-23', meals: [{ id: 'm', day: 'lundi', meal: 'soir', recipeId: 'r-perso', servings: 4 }, { id: 'n', day: 'lundi', meal: 'midi', recipeId: 'disparue', servings: 4 }] },
    };
    const r = validateState(raw, { ...ctx, recipesFallback: [builtin] });
    expect(r.state!.recipes.map((x) => x.name)).toEqual(['Nouvelle version', 'Mamie']);
    expect(r.state!.plan.meals.map((m) => m.id)).toEqual(['m']);
  });
});

describe('migrations', () => {
  it('migre un prototype v0 à liste unique', () => {
    const m = migrate({ items: [{ id: 'a', name: 'Lait' }] });
    expect(m.version).toBe(SCHEMA_VERSION);
    const r = validateState({ items: [{ id: 'a', name: 'Lait' }] }, ctx);
    expect(activeList(r.state!).items[0]?.name).toBe('Lait');
  });
  it('a une migration pour chaque version passée', () => {
    for (let v = 0; v < SCHEMA_VERSION; v++) expect(MIGRATIONS[v]).toBeTypeOf('function');
  });
});

describe('persistance', () => {
  it('sauvegarde puis recharge', () => {
    const kv = memKV();
    const s = sample();
    expect(save(kv, s)).toBe('ok');
    const r = load(kv, ctx);
    expect(r.source).toBe('principale');
    expect(r.state).toEqual(s);
  });

  it('garde l’état précédent en copie de secours et s’en sert si la principale est corrompue', () => {
    const kv = memKV();
    const s1 = sample();
    save(kv, s1);
    const s2 = run(s1, addAction(s1, 'œufs'));
    save(kv, s2);
    expect(JSON.parse(kv.data.get(BACKUP_KEY)!)).toEqual(s1);
    kv.data.set(KEY, '{tronqué');
    const r = load(kv, ctx);
    expect(r.source).toBe('secours');
    expect(r.state).toEqual(s1);
    expect(r.warnings).toContain('Restauré depuis la copie de secours');
  });

  it('démarre à neuf sans rien', () => {
    expect(load(memKV(), ctx)).toEqual({ state: null, warnings: [], source: 'neuve' });
  });

  it('survit à un stockage qui refuse la lecture', () => {
    const kv: KV = { getItem: () => { throw new Error('bloqué'); }, setItem: () => undefined };
    expect(load(kv, ctx).source).toBe('neuve');
  });

  it('libère la copie de secours si le quota est plein', () => {
    let calls = 0;
    const kv = memKV();
    kv.data.set(KEY, 'ancien');
    const full: KV = {
      getItem: kv.getItem,
      removeItem: (k) => void kv.data.delete(k),
      setItem: (k, v) => {
        calls++;
        if (calls <= 1) throw new DOMException('plein', 'QuotaExceededError');
        kv.setItem(k, v);
      },
    };
    expect(save(full, sample())).toBe('ok');
    expect(kv.data.has(BACKUP_KEY)).toBe(false);
    expect(JSON.parse(kv.data.get(KEY)!).version).toBe(SCHEMA_VERSION);
  });

  it('signale un stockage définitivement plein', () => {
    const kv: KV = { getItem: () => null, setItem: () => { throw new DOMException('plein', 'QuotaExceededError'); } };
    expect(save(kv, sample())).toBe('plein');
    const broken: KV = { getItem: () => null, setItem: () => { throw new Error('autre'); } };
    expect(save(broken, sample())).toBe('erreur');
  });
});

describe('partage', () => {
  it('fichier d’export aller-retour', () => {
    const s = sample();
    const raw = fromExportFile(toExportFile(s, T0));
    expect(validateState(raw, ctx).state).toEqual(s);
    expect(() => fromExportFile('{"app":"autre"}')).toThrow(/Panier/);
  });

  it('liste texte rangée par rayon', () => {
    const txt = listAsText(activeList(sample()), 'Famille Yankam');
    expect(txt).toBe('🛒 Supermarché — Famille Yankam\n\nBOULANGERIE\n☐ Pain !\n\nCRÈMERIE & ŒUFS\n☐ 2 l Lait');
    expect(listAsText(activeList(fresh()), 'X')).toContain('(liste vide)');
    expect(describeItem({ name: 'Pommes', quantity: { amount: 1, unit: 'kg' }, note: 'bio', urgent: false })).toBe('1 kg Pommes (bio)');
  });

  it('code de partage compressé aller-retour', async () => {
    const list = activeList(sample());
    const code = await encodeList(list);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await decodeList(code);
    expect(back.name).toBe('Supermarché');
    expect(back.items).toEqual([
      { name: 'Lait', quantity: { amount: 2, unit: 'l' }, aisle: 'cremerie', note: '' },
      { name: 'Pain', quantity: null, aisle: 'boulangerie', note: '' },
    ]);
    await expect(decodeList('pas-un-code')).rejects.toThrow();
  });
});
