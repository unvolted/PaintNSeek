// Takes the two map-card pictures from the built game: npm run build && node tools/cards.mjs
import { execFileSync } from 'node:child_process';
import { open, wait } from './browser.mjs';
const { page, problems, close } = await open('?debug=1', { w: 960, h: 480 });
await page.waitForFunction(() => window.__rw, null, { timeout: 30000 });
const views = { harbor: [4, [37, 25, 68], [-6, 1, -4]], greenhouse: [4, [40, 24, 52], [-4, 7, -6]] };
for (const [map, [seed, from, to]] of Object.entries(views)) {
  await page.evaluate(([map, seed, a, b]) => { __rw.map(map, seed); __rw.eye(...a, ...b, true); document.getElementById('ui').style.visibility = 'hidden'; }, [map, seed, from, to]);
  await wait(3500); await page.screenshot({ path: `shots/card-${map}.png` });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `shots/card-${map}.png`, '-vf', 'scale=720:-1', '-q:v', '4', `public/ui/${map}.jpg`]);
}
console.log('problems', problems); await close();
