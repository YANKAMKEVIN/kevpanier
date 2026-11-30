import type { SyncMeta } from './meta';
import { newer, stable, type Adapter, type Batch, type Change, type Rev, type SyncDoc, type SyncStatus, type Transport } from './types';

export interface EngineOptions<S> {
  adapter: Adapter<S>;
  transport: Transport;
  meta: SyncMeta;
  saveMeta: (m: SyncMeta) => void;
  /** Applique des changements reçus à l'état courant de l'appli. */
  onRemote: (apply: (s: S) => S) => void;
  onStatus: (s: SyncStatus) => void;
  now?: () => number;
}

/**
 * Moteur de synchronisation, indépendant de l'appli et du serveur.
 * - `local(state)` après chaque modification : publie ce qui a changé ;
 * - les documents reçus plus récents que ce qu'on a sont réappliqués à l'état.
 * L'« ombre » mémorise la dernière valeur connue de chaque clé : c'est elle qui
 * distingue une vraie modification locale d'un simple écho de ce qu'on vient de recevoir.
 */
export class SyncEngine<S> {
  private readonly shadow = new Map<string, string>();
  private readonly pending: Set<string>;
  private stop: (() => void) | null = null;
  private status: SyncStatus = 'connexion';
  private readonly now: () => number;
  /** Dernier état connu : pour renvoyer ce qui est en attente au retour du réseau. */
  private latest: Map<string, unknown> = new Map();

  constructor(private readonly o: EngineOptions<S>) {
    this.pending = new Set(o.meta.pending);
    this.now = o.now ?? Date.now;
  }

  get meta(): SyncMeta {
    return this.o.meta;
  }

  start(state: S): void {
    const current = this.o.adapter.extract(state);
    this.latest = current;
    for (const [k, v] of current) this.shadow.set(k, stable(v));
    if (this.o.meta.phase === 'creer') {
      for (const k of current.keys()) {
        this.bump(k);
        this.pending.add(k);
      }
      this.o.meta.phase = 'actif';
      this.persist();
    }
    this.stop = this.o.transport.listen(
      (b) => this.receive(b),
      (s) => this.setStatus(s),
    );
    if (this.o.meta.phase === 'actif') this.flushPending(current);
  }

  dispose(): void {
    this.stop?.();
    this.stop = null;
  }

  /** À appeler avec le nouvel état après chaque modification. */
  local(state: S): void {
    if (this.o.meta.phase !== 'actif' || !this.stop) return;
    const current = this.o.adapter.extract(state);
    this.latest = current;
    const out: SyncDoc[] = [];
    for (const [k, v] of current) {
      const j = stable(v);
      if (this.shadow.get(k) === j) continue;
      this.shadow.set(k, j);
      out.push({ key: k, rev: this.bump(k), data: v });
    }
    for (const k of [...this.shadow.keys()]) {
      if (current.has(k)) continue;
      this.shadow.delete(k);
      out.push({ key: k, rev: this.bump(k), data: null });
    }
    if (out.length > 0) this.send(out);
  }

  private bump(key: string): Rev {
    const prev = this.o.meta.revs[key];
    const rev = { at: Math.max(this.now(), (prev?.at ?? 0) + 1), device: this.o.meta.device };
    this.o.meta.revs[key] = rev;
    return rev;
  }

  private send(docs: SyncDoc[]): void {
    for (const d of docs) this.pending.add(d.key);
    this.persist();
    const sent = new Map(docs.map((d) => [d.key, d.rev.at]));
    this.o.transport.send(docs).then(
      () => {
        // Une clé réécrite entre-temps reste en attente de sa nouvelle version.
        for (const [k, at] of sent) if (this.o.meta.revs[k]?.at === at && this.o.meta.revs[k]?.device === this.o.meta.device) this.pending.delete(k);
        this.persist();
      },
      () => this.setStatus('hors-ligne'),
    );
  }

  private flushPending(current: Map<string, unknown>): void {
    const docs: SyncDoc[] = [];
    for (const k of this.pending) {
      const rev = this.o.meta.revs[k];
      if (rev) docs.push({ key: k, rev, data: current.has(k) ? current.get(k) : null });
    }
    if (docs.length > 0) this.send(docs);
  }

  receive(b: Batch): void {
    if (this.o.meta.phase === 'rejoindre') {
      if (!b.initial) return;
      if (b.docs.length === 0) {
        this.setStatus('introuvable');
        return;
      }
      this.join(b.docs);
      return;
    }
    const accepted = b.docs.filter((d) => newer(d.rev, this.o.meta.revs[d.key]) && (d.data === null || this.o.adapter.accepts(d.key, d.data)));
    if (accepted.length === 0) return;
    this.adopt(accepted);
    this.o.onRemote((s) => this.o.adapter.apply(s, this.ordered(accepted)));
  }

  /** Rejoindre un foyer : on remplace les données partagées de l'appareil par celles du foyer. */
  private join(docs: SyncDoc[]): void {
    const valid = docs.filter((d) => d.data === null || this.o.adapter.accepts(d.key, d.data));
    const remote = new Set(valid.map((d) => d.key));
    const drop: Change[] = [...this.shadow.keys()].filter((k) => !remote.has(k)).map((k) => ({ key: k, data: null }));
    for (const c of drop) this.shadow.delete(c.key);
    this.adopt(valid);
    this.o.meta.phase = 'actif';
    this.persist();
    // Les données du foyer d'abord, puis le ménage : on ne passe jamais par un téléphone sans liste.
    const changes = [...this.ordered(valid), ...drop];
    this.o.onRemote((s) => this.o.adapter.apply(s, changes));
  }

  private adopt(docs: SyncDoc[]): void {
    for (const d of docs) {
      this.o.meta.revs[d.key] = d.rev;
      this.pending.delete(d.key);
      if (d.data === null) this.shadow.delete(d.key);
      else this.shadow.set(d.key, stable(d.data));
    }
    this.persist();
  }

  private ordered(docs: SyncDoc[]): Change[] {
    return docs
      .slice()
      .sort((a, b) => this.o.adapter.rank(a.key) - this.o.adapter.rank(b.key))
      .map((d) => ({ key: d.key, data: d.data }));
  }

  private setStatus(s: SyncStatus): void {
    if (s === this.status) return;
    const back = s === 'en-ligne' && this.status === 'hors-ligne';
    this.status = s;
    if (back && this.o.meta.phase === 'actif') this.flushPending(this.latest);
    this.o.onStatus(s);
  }

  private persist(): void {
    this.o.meta.pending = [...this.pending];
    this.o.saveMeta(this.o.meta);
  }
}
