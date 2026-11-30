import type { Batch, SyncDoc, SyncStatus, Transport } from '../types';

/**
 * « Serveur » en mémoire : garde la dernière version de chaque document et la diffuse
 * à tous les abonnés. Sert aux tests et de modèle de référence pour les vrais transports.
 */
export class MemoryHub {
  readonly docs = new Map<string, SyncDoc>();
  private readonly subs = new Set<(b: Batch) => void>();
  online = true;
  private readonly queue: SyncDoc[][] = [];

  transport(): Transport {
    return {
      send: (docs) => {
        if (!this.online) {
          this.queue.push(docs);
          return new Promise(() => undefined);
        }
        this.write(docs);
        return Promise.resolve();
      },
      listen: (onBatch, onStatus: (s: SyncStatus) => void) => {
        this.subs.add(onBatch);
        onStatus(this.online ? 'en-ligne' : 'hors-ligne');
        onBatch({ docs: [...this.docs.values()], initial: true });
        return () => this.subs.delete(onBatch);
      },
    };
  }

  private write(docs: SyncDoc[]): void {
    // Le serveur ne fait que stocker : c'est chaque appareil qui décide quelle révision gagne.
    for (const d of docs) this.docs.set(d.key, d);
    for (const s of this.subs) s({ docs, initial: false });
  }

  reconnect(): void {
    this.online = true;
    for (const docs of this.queue.splice(0)) this.write(docs);
  }
}
