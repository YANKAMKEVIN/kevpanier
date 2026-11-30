import { useState } from 'preact/hooks';
import { formatCode, inviteLink, normalizeCode } from '../../../sync/code';
import { useStore } from '../../store';
import { Sheet } from '../../components/Sheet';
import { IconRefresh, IconShare, IconUsers } from '../../icons/icons';
import type { SyncApi } from '../../useSync';

export const STATUS_LABEL: Record<SyncApi['status'], string> = {
  inactif: 'Pas de partage',
  connexion: 'Connexion…',
  'en-ligne': 'En direct',
  'hors-ligne': 'Hors ligne : vos changements partiront au retour du réseau',
  introuvable: 'Aucun foyer avec ce code',
  erreur: 'Partage indisponible pour le moment',
};

/** Partage en direct : la même liste sur le téléphone de chaque membre du foyer. */
export function SyncSection() {
  const { sync, toast, state } = useStore();
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (!sync.available) return null;

  const invite = async () => {
    if (!sync.code) return;
    const link = inviteLink(location.href, sync.code);
    const text = `Rejoins « ${state.settings.householdName} » sur Panier : ${link}\nCode du foyer : ${formatCode(sync.code)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Panier', text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ text: 'Invitation copiée dans le presse-papiers' });
    } catch {
      toast({ text: 'Impossible de copier automatiquement', tone: 'alerte' });
    }
  };

  const tone = sync.status === 'en-ligne' ? '' : sync.status === 'connexion' || sync.status === 'hors-ligne' ? 'attente' : 'alerte';

  return (
    <section class="foyer-section" aria-labelledby="foyer-sync-title">
      <h2 class="section-title" id="foyer-sync-title">
        Partage en direct
      </h2>
      <div class="card foyer-sync">
        {!sync.code ? (
          <>
            <p class="foyer-hint">Chaque membre du foyer voit la même liste sur son téléphone : un article ajouté ou coché apparaît aussitôt chez les autres, même en magasin.</p>
            <div class="foyer-backup-actions">
              <button class="btn primary block" onClick={sync.create}>
                <IconUsers /> Partager les listes du foyer
              </button>
              <button class="btn block" onClick={() => setJoining(true)}>
                Rejoindre avec un code
              </button>
            </div>
          </>
        ) : (
          <>
            <p class={`foyer-save sync-status ${tone}`} role="status" data-testid="sync-status" data-status={sync.status}>
              <span class="foyer-save-dot sync-dot" aria-hidden="true" />
              {STATUS_LABEL[sync.status]}
            </p>
            <p class="foyer-hint">
              Code du foyer : <strong class="sync-code" data-testid="sync-code">{formatCode(sync.code)}</strong>
              <br />
              Gardez-le pour la famille : il suffit pour voir et modifier les listes.
            </p>
            <div class="foyer-backup-actions">
              <button class="btn primary block" onClick={() => void invite()}>
                <IconShare /> Inviter un membre
              </button>
              {sync.status === 'introuvable' && (
                <button class="btn block" onClick={() => setJoining(true)}>
                  <IconRefresh /> Corriger le code
                </button>
              )}
              <button class="btn block" onClick={() => setLeaving(true)}>
                Arrêter le partage sur ce téléphone
              </button>
            </div>
          </>
        )}
      </div>
      {joining && (
        <JoinSheet
          onClose={() => setJoining(false)}
          onJoin={(c) => {
            sync.join(c);
            setJoining(false);
          }}
        />
      )}
      {leaving && (
        <Sheet title="Arrêter le partage" onClose={() => setLeaving(false)}>
          <p class="foyer-hint">Les listes restent sur ce téléphone, mais ne seront plus mises à jour avec celles du foyer. Vous pourrez le rejoindre à nouveau avec le code.</p>
          <div class="row-actions">
            <button type="button" class="btn" onClick={() => setLeaving(false)}>
              Annuler
            </button>
            <button
              type="button"
              class="btn clay"
              onClick={() => {
                sync.leave();
                setLeaving(false);
              }}
            >
              Arrêter
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

export function JoinSheet({ initial = '', onClose, onJoin }: { initial?: string; onClose: () => void; onJoin: (code: string) => void }) {
  const [value, setValue] = useState(initial);
  const code = normalizeCode(value);
  return (
    <Sheet title="Rejoindre un foyer" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code) onJoin(code);
        }}
      >
        <label class="field">
          <span>Code du foyer</span>
          <input
            class="input sync-input"
            value={value}
            placeholder="XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            spellcheck={false}
            data-testid="sync-join-code"
            onInput={(e) => setValue((e.target as HTMLInputElement).value)}
          />
        </label>
        <p class="foyer-hint">Les listes de ce téléphone seront remplacées par celles du foyer. Vos recettes et menus restent ici.</p>
        <div class="row-actions">
          <button type="button" class="btn" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" class="btn primary" disabled={!code}>
            Rejoindre
          </button>
        </div>
      </form>
    </Sheet>
  );
}
