import { expect, test } from '@playwright/test';

test('l’appli s’ouvre sans réseau une fois installée', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Le service worker prend le contrôle de la page au rechargement.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.getByRole('combobox', { name: 'Ajouter un article' }).fill('sel');
  await page.getByRole('combobox', { name: 'Ajouter un article' }).press('Enter');
  await page.waitForTimeout(400);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Supermarché');
  await expect(page.getByRole('button', { name: /^Sel/ })).toBeVisible();
  await context.setOffline(false);
});

test('manifeste installable', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.short_name).toBe('Panier');
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
});
