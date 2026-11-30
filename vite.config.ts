/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/**
 * Génère `sw.js` à la fin du build avec la liste exacte des fichiers à mettre en cache.
 * La version du cache est l'empreinte de cette liste : chaque déploiement invalide l'ancien cache.
 */
function serviceWorker(): Plugin {
  return {
    name: 'panier-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      // Seules les polices latines sont pré-chargées ; les autres sous-ensembles se mettent en cache à la demande.
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && (!f.endsWith('.woff2') || /-latin-(wght|standard)/.test(f)));
      const assets = ['./', ...files.map((f) => `./${f}`), './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png'];
      const version = createHash('sha256').update(files.sort().join('|')).digest('hex').slice(0, 12);
      const template = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: template.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(assets)) });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [preact(), serviceWorker()],
  build: { target: 'es2022', sourcemap: true, assetsInlineLimit: 0 },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/setup.ts'],
    coverage: { include: ['src/domain/**', 'src/storage/**', 'src/sync/**'] },
  },
});
