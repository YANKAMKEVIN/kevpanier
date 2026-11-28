// Budget de performance mobile : le build échoue si le JavaScript ou le CSS initial grossit trop.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET = { js: 75 * 1024, css: 14 * 1024 }; // gzip
const dir = 'dist/assets';
const totals = { js: 0, css: 0 };
for (const f of readdirSync(dir)) {
  const ext = f.endsWith('.js') ? 'js' : f.endsWith('.css') ? 'css' : null;
  if (!ext) continue;
  totals[ext] += gzipSync(readFileSync(`${dir}/${f}`)).length;
}
const fonts = readdirSync(dir).filter((f) => f.endsWith('.woff2')).reduce((n, f) => n + statSync(`${dir}/${f}`).size, 0);
let ok = true;
for (const k of ['js', 'css']) {
  const pct = Math.round((totals[k] / BUDGET[k]) * 100);
  console.log(`${k.toUpperCase().padEnd(4)} ${(totals[k] / 1024).toFixed(1)} Ko gzip / budget ${BUDGET[k] / 1024} Ko (${pct} %)`);
  if (totals[k] > BUDGET[k]) ok = false;
}
console.log(`Polices woff2 (toutes graisses/sous-ensembles, chargées à la demande) : ${(fonts / 1024).toFixed(0)} Ko`);
if (!ok) {
  console.error('Budget de performance dépassé.');
  process.exit(1);
}
