import type { Settings } from '../../../domain/types';
import { useStore } from '../../store';
import { Stepper } from '../../components/Stepper';

const THEMES: { id: Settings['theme']; label: string }[] = [
  { id: 'auto', label: 'Automatique' },
  { id: 'clair', label: 'Clair' },
  { id: 'sombre', label: 'Sombre' },
];

export function PreferencesSection() {
  const { state, dispatch } = useStore();
  const { defaultServings, theme } = state.settings;
  return (
    <section class="foyer-section" aria-labelledby="foyer-prefs-title">
      <h2 class="section-title" id="foyer-prefs-title">
        Préférences
      </h2>
      <div class="card foyer-prefs">
        <div class="foyer-pref">
          <span class="foyer-pref-text">
            <strong id="foyer-servings-label">Portions par défaut</strong>
            <small>Pour les recettes ajoutées au menu</small>
          </span>
          <Stepper label="portions par défaut" value={defaultServings} min={1} max={12} onChange={(n) => dispatch({ type: 'settings/update', patch: { defaultServings: n } })} />
        </div>
        <div class="foyer-pref foyer-pref-col">
          <span class="foyer-pref-text">
            <strong id="foyer-theme-label">Apparence</strong>
            <small>Automatique suit le réglage du téléphone</small>
          </span>
          <div class="foyer-theme" role="group" aria-labelledby="foyer-theme-label">
            {THEMES.map((t) => (
              <button key={t.id} type="button" class="chip" aria-pressed={theme === t.id} onClick={() => dispatch({ type: 'settings/update', patch: { theme: t.id } })}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
