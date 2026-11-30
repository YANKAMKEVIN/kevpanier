import { devices, expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Deux téléphones (deux navigateurs séparés, chacun sa mémoire) reliés par un faux serveur
 * tenu par le test : il stocke les documents comme Firestore et les rediffuse à l'autre.
 * L'appli publiée n'a pas ce crochet : elle passe par Firebase.
 */
type Doc = { key: string; rev: { at: number; device: string }; data: unknown };

class FauxServeur {
  readonly docs = new Map<string, Doc>();
  readonly pages = new Set<Page>();
  enPanne = new Set<Page>();

  async telephone(browser: Browser): Promise<Page> {
    const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'fr-FR' });
    const page = await context.newPage();
    await page.exposeBinding('__kpEnvoyer', async ({ page: source }, docs: Doc[]) => {
      if (this.enPanne.has(source)) throw new Error('hors ligne');
      for (const d of docs) this.docs.set(d.key, d);
      for (const p of this.pages) if (p !== source && !this.enPanne.has(p)) await p.evaluate((ds) => window.__kpRecevoir?.(ds, false), docs).catch(() => undefined);
    });
    await page.exposeBinding('__kpTout', () => [...this.docs.values()]);
    await page.addInitScript(() => {
      window.__kevpanierTransport = () => ({
        send: (docs) => window.__kpEnvoyer(docs),
        listen(onBatch, onStatus) {
          window.__kpRecevoir = (docs, initial) => onBatch({ docs, initial });
          onStatus('en-ligne');
          void window.__kpTout().then((docs) => onBatch({ docs, initial: true }));
          return () => (window.__kpRecevoir = undefined);
        },
      });
    });
    this.pages.add(page);
    return page;
  }
}

declare global {
  interface Window {
    __kevpanierTransport?: (code: string) => {
      send(docs: Doc[]): Promise<void>;
      listen(onBatch: (b: { docs: Doc[]; initial: boolean }) => void, onStatus: (s: string) => void): () => void;
    };
    __kpEnvoyer(docs: Doc[]): Promise<void>;
    __kpTout(): Promise<Doc[]>;
    __kpRecevoir?: ((docs: Doc[], initial: boolean) => void) | undefined;
  }
}

const saisie = (page: Page) => page.getByRole('combobox', { name: 'Ajouter un article' });

async function ajouter(page: Page, texte: string) {
  await saisie(page).fill(texte);
  await saisie(page).press('Enter');
}

test('la même liste en direct sur deux téléphones', async ({ browser }) => {
  const serveur = new FauxServeur();
  const awa = await serveur.telephone(browser);
  const kevin = await serveur.telephone(browser);

  // Awa crée le partage depuis Foyer.
  await awa.goto('/#foyer');
  await awa.getByRole('button', { name: 'Partager les listes du foyer' }).click();
  await expect(awa.getByTestId('sync-status')).toHaveAttribute('data-status', 'en-ligne');
  const code = (await awa.getByTestId('sync-code').textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  await awa.goto('/');
  await ajouter(awa, '2 kg pommes');

  // Kevin ouvre le lien d'invitation.
  await kevin.goto(`/#rejoindre=${code}`);
  await expect(kevin.getByTestId('sync-join-code')).toHaveValue(code);
  await kevin.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(kevin.getByTestId('sync-status')).toHaveAttribute('data-status', 'en-ligne');
  await kevin.getByRole('button', { name: /^Liste/ }).click();
  await expect(kevin.getByRole('button', { name: 'Pommes, 2 kg' })).toBeVisible();

  // Chacun ajoute, l'autre voit aussitôt.
  await ajouter(kevin, 'pain !');
  await expect(awa.getByRole('region', { name: 'Boulangerie' }).getByText('Pain')).toBeVisible();
  await ajouter(awa, 'lait x2');
  await expect(kevin.getByRole('region', { name: 'Crèmerie & œufs' }).getByText('Lait')).toBeVisible();

  // En magasin : Kevin coche, Awa le voit dans le panier.
  await kevin.getByRole('button', { name: 'Pommes, 2 kg' }).click();
  await expect(awa.getByRole('button', { name: /Dans le panier/ })).toContainText('1');
  await expect(awa.getByRole('button', { name: 'Pommes, 2 kg', exact: true })).toHaveCount(0);

  // Hors ligne : Awa continue, tout part au retour du réseau.
  serveur.enPanne.add(awa);
  await ajouter(awa, 'café');
  await expect(kevin.getByText('Café')).toHaveCount(0);
  serveur.enPanne.delete(awa);
  await awa.reload();
  await expect(kevin.getByText('Café')).toBeVisible();

  // Après rechargement, chacun retrouve la liste partagée.
  await kevin.reload();
  await expect(kevin.getByRole('button', { name: /Dans le panier/ })).toContainText('1');
  await expect(kevin.getByText('Café')).toBeVisible();
});

test('un code inconnu ne touche pas aux listes du téléphone', async ({ browser }) => {
  const serveur = new FauxServeur();
  const page = await serveur.telephone(browser);
  await page.goto('/');
  await ajouter(page, 'riz');
  await page.goto('/#foyer');
  await page.getByRole('button', { name: 'Rejoindre avec un code' }).click();
  await page.getByTestId('sync-join-code').fill('2345-6789-ABCD');
  await page.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await expect(page.getByTestId('sync-status')).toHaveAttribute('data-status', 'introuvable');
  await page.getByRole('button', { name: /^Liste/ }).click();
  await expect(page.getByRole('button', { name: /^Riz/ })).toBeVisible();
});
