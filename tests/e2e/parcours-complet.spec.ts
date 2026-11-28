import { expect, test } from '@playwright/test';

/**
 * Parcours complet d'une semaine de foyer :
 * menus → liste générée → courses en magasin → historique → suggestion de rachat → membres → sauvegarde.
 */
test('une semaine complète avec Panier', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });

  // 1. Le foyer : on ajoute Awa, et ce téléphone reste celui de « Moi ».
  await nav.getByRole('button', { name: 'Foyer' }).click();
  await page.getByPlaceholder('Prénom d’un nouveau membre').fill('Awa');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByText('Awa rejoint le foyer')).toBeVisible();

  // 2. Les menus : Panier propose les dîners, puis on envoie les ingrédients dans la liste.
  await nav.getByRole('button', { name: 'Menus' }).click();
  await page.getByRole('button', { name: /Compléter les soirs/ }).click();
  await expect(page.getByText('/ 14 repas prévus')).toBeVisible();
  await page.getByRole('button', { name: /Ajouter les ingrédients à la liste/ }).click();
  const review = page.getByRole('dialog', { name: 'Ingrédients du menu' });
  await expect(review).toBeVisible();
  const addBtn = review.getByRole('button', { name: /^Ajouter \d+ ingrédients?$/ });
  const label = (await addBtn.textContent()) ?? '';
  const count = Number(label.match(/\d+/)?.[0]);
  expect(count).toBeGreaterThan(5);
  await addBtn.click();

  // 3. Retour à la liste, remplie et rangée par rayon.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Supermarché');
  await expect(nav.getByLabel(`${count} articles`)).toBeVisible();
  await expect(page.getByText(/^pour /).first()).toBeVisible();

  // On ajoute à la main quelques produits du quotidien.
  const input = page.getByRole('combobox', { name: 'Ajouter un article' });
  for (const t of ['lait x2', 'pain !']) {
    await input.fill(t);
    await input.press('Enter');
  }
  // (+2, ou moins si le menu contenait déjà ces produits : ils sont alors fusionnés)
  const badge = nav.locator('.badge');
  await expect.poll(async () => Number(await badge.textContent())).toBeGreaterThanOrEqual(count + 1);
  const total = Number(await badge.textContent());

  // 4. Au magasin : on coche tout le rayon fruits & légumes, plus le lait et le pain.
  await page.getByRole('button', { name: 'Mode magasin' }).click();
  const fruits = page.getByRole('region', { name: 'Fruits & légumes' });
  const n = await fruits.locator('.item-main').count();
  for (let i = 0; i < n; i++) await fruits.locator('.item-main').first().click().then(() => page.waitForTimeout(600));
  await page.getByRole('button', { name: /^Lait(, 2)?$/ }).first().click();
  await page.getByRole('button', { name: /^Pain(,|$)/ }).first().click();
  await page.waitForTimeout(700);
  await expect(page.locator('.progress-label strong')).toHaveText(String(n + 2));
  await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  await expect(page.getByText(`Courses terminées : ${n + 2} articles`)).toBeVisible();
  await expect(nav.getByLabel(`${total - n - 2} articles`)).toBeVisible();

  // 5. Historique : la course est là, on peut tout racheter.
  await nav.getByRole('button', { name: 'Historique' }).click();
  await expect(page.getByText('Vos incontournables')).toBeVisible();
  await page.locator('.hist-trip-head').first().click();
  await page.getByRole('button', { name: 'Remettre Lait dans la liste' }).click();
  await nav.getByRole('button', { name: 'Liste' }).click();
  await expect(page.getByRole('button', { name: /^Lait(, 2)?$/ }).first()).toBeVisible();

  // 6. Tout survit à un rechargement.
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Lait(, 2)?$/ }).first()).toBeVisible();
  await nav.getByRole('button', { name: 'Menus' }).click();
  await expect(page.getByText('/ 14 repas prévus')).toBeVisible();

  // 7. Sauvegarde exportée dans un fichier.
  await nav.getByRole('button', { name: 'Foyer' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exporter une sauvegarde/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^panier-\d{4}-\d{2}-\d{2}\.json$/);
});
