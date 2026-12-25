// Quick look: node tools/look.mjs <name> "<js to run in page>" [wait ms] ... repeated triples share one page.
import { open, wait } from './browser.mjs';
const { page, problems, shot, close } = await open('?debug=1', { w: +(process.env.W ?? 1100), h: +(process.env.H ?? 620) });
await page.waitForFunction(() => window.__rw, null, { timeout: 30000 }); await wait(500);
const a = process.argv.slice(2);
for (let i = 0; i < a.length; i += 3) { const r = await page.evaluate(a[i + 1]); if (r !== undefined) console.log(a[i], JSON.stringify(r)); await wait(+(a[i + 2] ?? 800)); await shot(a[i]); }
console.log('problems', problems); await close();
