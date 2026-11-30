import { expect, test } from '@playwright/test';

const input = (page: import('@playwright/test').Page) => page.getByRole('combobox', { name: 'Ajouter un article' });


test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('comprend la saisie libre et range par rayon', async ({ page }) => {
  for (const t of ['2 kg pommes', 'pq', 'pain !', '250 g de beurre']) {
    await input(page).fill(t);
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  }
  const fruits = page.getByRole('region', { name: 'Fruits & légumes' });
  await expect(fruits.getByRole('button', { name: 'Pommes, 2 kg' })).toBeVisible();
  // L'alias « pq » devient « Papier toilette » au rayon hygiène.
  await expect(page.getByRole('region', { name: 'Hygiène & beauté' }).getByText('Papier toilette')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Boulangerie' }).getByText('urgent')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Crèmerie & œufs' }).getByText('250 g')).toBeVisible();
  // Doublon : les quantités s'additionnent.
  await input(page).fill('500 g pommes');
  await input(page).press('Enter');
  await expect(fruits.getByRole('button', { name: 'Pommes, 2,5 kg' })).toBeVisible();
  await expect(page.getByRole('navigation').getByLabel('4 articles')).toBeVisible();
});

test('autocomplétion au clavier', async ({ page }) => {
  await input(page).fill('yaou');
  await expect(page.getByRole('listbox')).toBeVisible();
  await input(page).press('ArrowDown');
  await input(page).press('Enter');
  await expect(page.getByRole('region', { name: 'Crèmerie & œufs' })).toBeVisible();
});

test('modifier, retirer puis annuler', async ({ page }) => {
  await input(page).fill('tofu fumé');
  await input(page).press('Enter');
  await page.getByRole('button', { name: 'Modifier Tofu fumé' }).click();
  const sheet = page.getByRole('dialog', { name: 'Modifier l’article' });
  await sheet.getByRole('radio', { name: 'Traiteur' }).click();
  await sheet.getByRole('button', { name: 'Préciser une quantité' }).click();
  await sheet.getByRole('button', { name: 'Plus (quantité)' }).click();
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('region', { name: 'Traiteur & charcuterie' }).getByRole('button', { name: 'Tofu fumé, 2' })).toBeVisible();

  await page.getByRole('button', { name: 'Modifier Tofu fumé' }).click();
  await sheet.getByRole('button', { name: 'Retirer' }).click();
  await expect(page.getByText('Le panier est vide')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByText('Tofu fumé')).toBeVisible();

  // Le rayon corrigé est retenu pour la prochaine fois.
  await page.getByRole('button', { name: 'Modifier Tofu fumé' }).click();
  await sheet.getByRole('button', { name: 'Retirer' }).click();
  await input(page).fill('tofu fumé');
  await expect(page.getByRole('option', { name: /Tofu fumé/ })).toContainText('Traiteur');
});

test('faire les courses en mode magasin et terminer', async ({ page }) => {
  for (const t of ['lait', 'pain', 'carottes']) {
    await input(page).fill(t);
    await input(page).press('Enter');
  }
  await page.getByRole('button', { name: 'Mode magasin' }).click();
  await expect(page.getByText('Mode magasin : écran toujours allumé')).toBeVisible();
  await expect(input(page)).toBeHidden();
  await page.getByRole('button', { name: /^Lait/ }).click();
  await page.getByRole('button', { name: /^Pain/ }).click();
  await expect(page.getByText('/ 3 dans le panier')).toBeVisible();
  await expect(page.locator('.progress-label strong')).toHaveText('2');
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(page.getByText('Courses terminées : 2 articles')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Carottes/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Lait/ })).toHaveCount(0);
});

test('plusieurs listes', async ({ page }) => {
  await page.getByRole('button', { name: 'Nouvelle liste' }).click();
  const sheet = page.getByRole('dialog', { name: 'Nouvelle liste' });
  await sheet.getByLabel('Nom').fill('Pharmacie');
  await sheet.getByRole('radio', { name: '💊' }).click();
  await sheet.getByRole('button', { name: 'Créer la liste' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Pharmacie');
  await input(page).fill('doliprane');
  await input(page).press('Enter');
  await page.getByRole('tab', { name: /Supermarché/ }).click();
  await expect(page.getByText('doliprane', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /Pharmacie/ })).toContainText('1');
});

test('la liste survit au rechargement', async ({ page }) => {
  await input(page).fill('3 avocats');
  await input(page).press('Enter');
  await page.waitForTimeout(400); // sauvegarde différée
  await page.reload();
  await expect(page.getByRole('button', { name: 'Avocats, 3' })).toBeVisible();
});

test('partager la liste en texte', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await input(page).fill('2 l lait');
  await input(page).press('Enter');
  await page.getByRole('button', { name: 'Partager la liste' }).click();
  const sheet = page.getByRole('dialog', { name: 'Partager la liste' });
  await expect(sheet.getByLabel('Aperçu du texte')).toContainText('☐ 2 l Lait');
});

test('ouvrir un lien de partage importe la liste', async ({ page }) => {
  await input(page).fill('6 œufs');
  await input(page).press('Enter');
  await input(page).fill('farine');
  await input(page).press('Enter');
  await page.getByRole('button', { name: 'Partager la liste' }).click();
  // Le lien est compressé en tâche de fond : le bouton reste inactif jusque-là.
  await expect(page.getByRole('button', { name: 'Envoyer un lien Panier' })).toBeEnabled();
  const code = await page.evaluate(async () => {
    // Récupère le lien construit par la feuille de partage via le presse-papiers simulé.
    return new Promise<string>((resolve) => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => (resolve(t), Promise.resolve()) } });
      (document.querySelector('.share-actions .btn:not(.primary)') as HTMLButtonElement).click();
    });
  });
  expect(code).toMatch(/#partage=[A-Za-z0-9_-]+$/);
  // Nouveau téléphone : stockage vide.
  await page.evaluate(() => localStorage.clear());
  await page.goto('/' + code.slice(code.indexOf('#')));
  const sheet = page.getByRole('dialog', { name: 'Liste reçue' });
  await expect(sheet).toContainText('2 articles');
  await sheet.getByRole('button', { name: 'Nouvelle liste' }).click();
  await expect(page.getByText('2 articles importés')).toBeVisible();
  await expect(page.getByRole('tab', { name: /Supermarché/ })).toHaveCount(2);
});
