# Panier — les courses du foyer

Panier est la liste de courses de toute la famille, pensée pour le téléphone et qui marche sans réseau au fond du magasin.

- **Saisie naturelle** : « 2 kg pommes », « lait x2 », « 3 paquets de pâtes », « pain ! » (urgent). Panier comprend la quantité, l'unité et devine le rayon parmi 541 produits courants, y compris les produits africains et antillais (plantain, ndolé, attiéké…).
- **Rangée comme le magasin** : les articles sont groupés par rayon (17 rayons illustrés), dans l'ordre du parcours de *votre* magasin, avec les urgences en tête. Un rayon corrigé à la main est retenu.
- **Doublons fusionnés** : ajouter 500 g de pommes à 2 kg donne 2,5 kg.
- **Mode magasin** : écran toujours allumé, gros boutons, une touche met l'article au panier. « Terminer » archive la course.
- **Historique et suggestions** : Panier apprend le rythme du foyer (« lait : tous les 4 jours environ ») et propose ce qu'il faut racheter.
- **Menus de la semaine** : 28 recettes familiales (lasagnes, poulet DG, mafé, ndolé…) et les vôtres ; un menu de la semaine génère la liste des ingrédients, mise à l'échelle des portions et additionnée.
- **Partage en direct** : la même liste sur le téléphone de chaque membre du foyer ; un article ajouté ou coché apparaît aussitôt chez les autres, et ce qui est fait hors ligne part au retour du réseau. Serveur : Firebase Realtime Database en offre gratuite, sans SDK (voir [docs/PARTAGE.md](docs/PARTAGE.md)).
- **Toute la famille** : membres du foyer, plusieurs listes (Supermarché, Marché, Pharmacie…), partage d'une liste par texte (SMS, WhatsApp) ou par lien Panier qui l'importe sur l'autre téléphone — sans serveur.
- **Vos données restent chez vous** : sauvegarde automatique sur l'appareil, copie de secours, export/import de fichier.

## Lancer

```bash
npm install
npm run dev        # développement
npm run build      # build de production (avec budget de performance)
npm run preview    # sert le build sur http://localhost:4173
```

## Qualité

| Commande | Rôle |
| --- | --- |
| `npm run typecheck` | TypeScript strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| `npm run lint` | ESLint strict ; aucun fichier de plus de 450 lignes |
| `npm test` | Tests unitaires et de composants (Vitest + Testing Library) |
| `npm run e2e` | Parcours complets Playwright sur mobile (Pixel 7) et bureau, dont le hors-ligne |
| `npm run check` | Tout ce qui précède, dans l'ordre de la CI |

La CI GitHub (`.github/workflows/ci.yml`) bloque toute fusion si l'une de ces étapes échoue.

Le build échoue si le JavaScript initial dépasse 75 Ko gzip ou le CSS 14 Ko gzip (`scripts/check-budget.mjs`).

## Architecture

```
src/
  domain/     logique pure et testée : types, réducteur, saisie, quantités, rayons, suggestions, menus, dates
  data/       catalogue de produits et recettes livrées
  storage/    schéma versionné + migrations, validation défensive, persistance avec copie de secours, partage
  sync/       partage en direct : moteur (révisions, la plus récente gagne), découpage de l'état, transports
  ui/         Preact : store (contexte), écrans, composants, icônes dessinées
  styles/     jetons de design (clair/sombre) et styles par écran
  sw-template.js  service worker « hors ligne d'abord », généré au build avec la liste exacte des fichiers
```

Toutes les modifications passent par un réducteur pur (`src/domain/reducer.ts`) : identifiants et horodatages sont fournis par l'appelant, ce qui rend chaque transition déterministe et testable.

### Sauvegarde

L'état est validé à chaque chargement (`src/storage/schema.ts`) : une ligne abîmée est écartée sans perdre le reste. Chaque version du format a sa migration (`MIGRATIONS`). Avant chaque écriture, la version précédente devient la copie de secours, utilisée automatiquement si la principale est illisible. En cas de mémoire pleine, la copie de secours est libérée pour sauver l'état courant.

## Direction artistique

« Marché du samedi » : papier crème, encre vert-de-gris, vert feuille, terre cuite et moutarde. Titres en Fraunces, interface en Figtree (polices embarquées, aucune requête externe). Icônes de rayons et illustrations dessinées en SVG pour l'appli. Mode sombre complet.

## Pistes suivantes

- Scan des codes-barres pour ajouter un produit.
- Prix et budget par course.

## Publier

Le dépôt contient deux workflows : `ci.yml` (qualité, bloque les fusions) et `pages.yml` (publication sur GitHub Pages après une CI verte sur `main`). Pour l'activer : *Settings → Pages → Source : GitHub Actions*. Sur le téléphone, ouvrir l'adresse puis « Ajouter à l'écran d'accueil » : Panier s'installe comme une appli et fonctionne hors ligne.
