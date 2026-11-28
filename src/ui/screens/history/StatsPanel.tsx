import type { Stats } from '../../../domain/suggest';

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** Trois chiffres clés et les produits les plus achetés, en petites barres. */
export function StatsPanel({ stats }: { stats: Stats }) {
  const max = stats.top[0]?.count ?? 1;
  return (
    <section class="hist-stats" aria-label="Statistiques">
      <dl class="hist-figures">
        <div class="hist-figure card">
          <dt>Courses</dt>
          <dd>{nf.format(stats.trips)}</dd>
        </div>
        <div class="hist-figure card">
          <dt>Articles achetés</dt>
          <dd>{nf.format(stats.items)}</dd>
        </div>
        <div class="hist-figure card">
          <dt>Par semaine</dt>
          <dd>{nf.format(stats.perWeek)}</dd>
        </div>
      </dl>

      {stats.top.length > 0 && (
        <div class="hist-top card">
          <h2 class="hist-top-title">Vos incontournables</h2>
          <ol class="hist-bars">
            {stats.top.map((t) => (
              <li key={t.name} class="hist-bar">
                <span class="hist-bar-name">{t.name}</span>
                <span class="hist-bar-track" aria-hidden="true">
                  <span class="hist-bar-fill" style={{ width: `${Math.max(8, (t.count / max) * 100)}%` }} />
                </span>
                <span class="hist-bar-count">
                  {t.count}
                  <span class="sr-only"> fois</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
