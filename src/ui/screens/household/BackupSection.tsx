import { useRef, useState } from 'preact/hooks';
import type { AppState } from '../../../domain/types';
import { newId } from '../../../domain/id';
import { toExportFile, fromExportFile } from '../../../storage/share';
import { validateState } from '../../../storage/schema';
import { BUILTIN_RECIPES } from '../../../data/recipes';
import { useStore } from '../../store';
import { Sheet } from '../../components/Sheet';
import { IconCheck, IconDownload, IconUpload } from '../../icons/icons';
import { backupFileName, downloadText, plural, readFileText, summarize } from './backup';

interface Pending {
  state: AppState;
  warnings: string[];
  fileName: string;
}

const SAVE_LABEL = {
  ok: 'Enregistré sur ce téléphone',
  plein: 'Mémoire du téléphone pleine : exportez une sauvegarde',
  erreur: 'Enregistrement automatique impossible',
} as const;

/** Export / import manuels, et état de la sauvegarde automatique. */
export function BackupSection() {
  const { state, dispatch, toast, saveStatus } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  const exportBackup = () => {
    const now = Date.now();
    const ok = downloadText(backupFileName(now), toExportFile(state, now));
    toast(ok ? { text: 'Sauvegarde exportée' } : { text: 'Ce navigateur ne permet pas le téléchargement', tone: 'alerte' });
  };

  const onFile = async (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    try {
      const raw = fromExportFile(await readFileText(file));
      const r = validateState(raw, { recipesFallback: BUILTIN_RECIPES, weekOf: state.plan.weekOf, makeId: newId });
      if (!r.state) throw new Error(r.warnings[0] ?? 'Sauvegarde illisible');
      setPending({ state: r.state, warnings: r.warnings, fileName: file.name });
    } catch (err) {
      const reason = err instanceof SyntaxError ? 'fichier illisible' : err instanceof Error ? err.message.charAt(0).toLowerCase() + err.message.slice(1) : 'fichier illisible';
      toast({ text: `Import impossible : ${reason}`, tone: 'alerte' });
    }
  };

  const confirm = () => {
    if (!pending) return;
    dispatch({ type: 'state/replace', state: pending.state });
    setPending(null);
    toast({ text: 'Sauvegarde importée' });
  };

  return (
    <section class="foyer-section" aria-labelledby="foyer-backup-title">
      <h2 class="section-title" id="foyer-backup-title">
        Sauvegarde
      </h2>
      <div class="card foyer-backup">
        <p class={`foyer-save ${saveStatus === 'ok' ? '' : 'alerte'}`} role="status">
          <span class="foyer-save-dot" aria-hidden="true">
            {saveStatus === 'ok' && <IconCheck width={14} height={14} />}
          </span>
          {SAVE_LABEL[saveStatus]}
        </p>
        <p class="foyer-hint">Exportez un fichier pour garder une copie ou passer vos listes sur un autre téléphone.</p>
        <div class="foyer-backup-actions">
          <button class="btn primary block" onClick={exportBackup}>
            <IconDownload /> Exporter une sauvegarde
          </button>
          <button class="btn block" onClick={() => input.current?.click()}>
            <IconUpload /> Importer une sauvegarde
          </button>
          <input ref={input} class="sr-only" type="file" accept=".json,application/json" aria-label="Fichier de sauvegarde" tabIndex={-1} onChange={onFile} />
        </div>
      </div>

      {pending && <ImportSheet pending={pending} onCancel={() => setPending(null)} onConfirm={confirm} />}
    </section>
  );
}

function ImportSheet({ pending, onCancel, onConfirm }: { pending: Pending; onCancel: () => void; onConfirm: () => void }) {
  const s = summarize(pending.state);
  return (
    <Sheet title="Importer la sauvegarde" onClose={onCancel}>
      <p class="foyer-confirm-q">Remplacer toutes les données de ce téléphone ?</p>
      <p class="foyer-hint">
        « {pending.fileName} » — foyer <strong>{pending.state.settings.householdName}</strong>
      </p>
      <ul class="foyer-summary" aria-label="Contenu de la sauvegarde">
        <li>
          <strong>{s.lists}</strong> {s.lists > 1 ? 'listes' : 'liste'}
        </li>
        <li>
          <strong>{s.items}</strong> {s.items > 1 ? 'articles' : 'article'}
        </li>
        <li>
          <strong>{s.trips}</strong> {s.trips > 1 ? 'courses' : 'course'}
        </li>
      </ul>
      {pending.warnings.length > 0 && (
        <ul class="foyer-warnings">
          {pending.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <p class="foyer-hint">Les listes, l’historique, les menus et les membres actuels seront remplacés ({plural(s.members, 'membre')} dans la sauvegarde).</p>
      <div class="row-actions">
        <button type="button" class="btn" onClick={onCancel}>
          Annuler
        </button>
        <button type="button" class="btn clay" onClick={onConfirm}>
          Remplacer
        </button>
      </div>
    </Sheet>
  );
}
