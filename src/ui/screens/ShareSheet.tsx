import { useEffect, useState } from 'preact/hooks';
import { useStore } from '../store';
import { activeList } from '../../domain/reducer';
import { encodeList, listAsText } from '../../storage/share';
import { Sheet } from '../components/Sheet';
import { IconShare } from '../icons/icons';

/**
 * Partage d'une liste avec le foyer : texte lisible (SMS, WhatsApp) ou lien
 * qui ouvre Panier sur l'autre téléphone et propose d'importer les articles.
 */
export function ShareSheet({ onClose }: { onClose: () => void }) {
  const { state, toast } = useStore();
  const list = activeList(state);
  const text = listAsText(list, state.settings.householdName);
  const [link, setLink] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    encodeList(list)
      .then((code) => {
        if (alive) setLink(`${location.origin}${location.pathname}#partage=${code}`);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [list]);

  const share = async (payload: string, what: string) => {
    try {
      if (navigator.share) {
        await navigator.share({ title: list.name, text: payload });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(payload);
      toast({ text: `${what} copié dans le presse-papiers` });
    } catch {
      toast({ text: 'Impossible de copier automatiquement', tone: 'alerte' });
    }
  };

  return (
    <Sheet title="Partager la liste" onClose={onClose}>
      <pre class="share-preview card" aria-label="Aperçu du texte">{text}</pre>
      <div class="share-actions">
        <button class="btn primary block" onClick={() => void share(text, 'Texte')}>
          <IconShare /> Envoyer le texte
        </button>
        <button class="btn block" disabled={!link} onClick={() => link && void share(link, 'Lien')}>
          Envoyer un lien Panier
        </button>
      </div>
      <p class="muted small-print">Le lien contient la liste elle-même (aucun serveur) : sur l’autre téléphone, Panier propose de l’importer.</p>
    </Sheet>
  );
}
