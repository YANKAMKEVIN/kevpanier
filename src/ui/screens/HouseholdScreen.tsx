import { useState } from 'preact/hooks';
import { useStore } from '../store';
import { Sheet } from '../components/Sheet';
import { IconEdit } from '../icons/icons';
import { MembersSection } from './household/MembersSection';
import { AisleOrderSection } from './household/AisleOrderSection';
import { PreferencesSection } from './household/PreferencesSection';
import { BackupSection } from './household/BackupSection';
import { AboutSection } from './household/AboutSection';
import { SyncSection } from './household/SyncSection';

/** Réglages du foyer : membres, parcours du magasin, préférences, sauvegarde. */
export function HouseholdScreen() {
  const { state } = useStore();
  const [renaming, setRenaming] = useState(false);
  return (
    <div class="foyer">
      <header class="screen-head">
        <div class="foyer-head">
          <p class="eyebrow">Foyer</p>
          <h1 class="title">
            <em>{state.settings.householdName}</em>
          </h1>
        </div>
        <button class="icon-btn" aria-label="Renommer le foyer" onClick={() => setRenaming(true)}>
          <IconEdit />
        </button>
      </header>

      <SyncSection />
      <MembersSection />
      <AisleOrderSection />
      <PreferencesSection />
      <BackupSection />
      <AboutSection />

      {renaming && <RenameSheet onClose={() => setRenaming(false)} />}
    </div>
  );
}

function RenameSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useStore();
  const [name, setName] = useState(state.settings.householdName);
  return (
    <Sheet title="Nom du foyer" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (n) dispatch({ type: 'settings/update', patch: { householdName: n } });
          onClose();
        }}
      >
        <label class="field">
          <span>Nom</span>
          <input class="input" value={name} maxLength={40} placeholder="Les Martin, La coloc…" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </label>
        <div class="row-actions">
          <button type="submit" class="btn primary" disabled={!name.trim()}>
            Enregistrer
          </button>
        </div>
      </form>
    </Sheet>
  );
}
