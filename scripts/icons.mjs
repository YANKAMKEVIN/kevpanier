// Génère les icônes PNG à partir de public/icon.svg (à relancer si l'icône change).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/icon.svg', 'utf8');
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await browser.newPage();
for (const [size, file, maskable] of [[180, 'icon-180.png'], [192, 'icon-192.png'], [512, 'icon-512.png'], [512, 'icon-maskable-512.png', true]]) {
  const inner = maskable ? svg.replace('rx="112"', 'rx="0"').replace('<svg ', '<svg style="transform:scale(.82)" ') : svg;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:${maskable ? '#2f6b4f' : 'transparent'}">${inner.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: `public/${file}`, omitBackground: !maskable });
}
await browser.close();
