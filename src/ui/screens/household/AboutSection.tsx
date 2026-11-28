import { version } from '../../../../package.json';

export function AboutSection() {
  return (
    <section class="foyer-section" aria-labelledby="foyer-about-title">
      <h2 class="section-title" id="foyer-about-title">
        À propos
      </h2>
      <div class="card foyer-about">
        <p class="foyer-about-brand">
          <span class="foyer-about-name">Panier</span>
          <span class="foyer-about-version">version {version}</span>
        </p>
        <ul class="foyer-about-list">
          <li>Fonctionne sans connexion, même au fond du magasin.</li>
          <li>Vos données restent sur ce téléphone : aucun compte, aucun serveur.</li>
        </ul>
      </div>
    </section>
  );
}
