// The icons from public/icon.svg, drawn by Folio's Playwright: node tools/icons.mjs
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const { chromium } = createRequire(new URL('../../folio/package.json', import.meta.url))('playwright');
const svg = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8');
const b = await chromium.launch();
for (const [name, size, full] of [['icon-192', 192], ['icon-512', 512], ['maskable-512', 512, 0.8], ['apple-touch-icon', 180, 0.94]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>*{margin:0}body{display:grid;place-items:center;height:100vh;background:${full ? 'linear-gradient(#4fb4f2,#9adbf8)' : 'none'}}svg{width:${(full ?? 1) * 100}vw;height:${(full ?? 1) * 100}vh}</style>${full ? svg.replace(/<rect.*?\/>/, '') : svg}`);
  await p.screenshot({ path: new URL(`../public/icons/${name}.png`, import.meta.url).pathname, omitBackground: !full });
}
await b.close();
