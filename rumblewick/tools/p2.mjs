import { open, wait } from './browser.mjs';
const { page, problems, shot, close } = await open('?debug=1');
await page.waitForFunction(() => window.__rw, null, { timeout: 20000 }); await wait(600); await shot('p2-menu');
await page.evaluate(() => { __rw.test(); }); await wait(600);
console.log('skip', await page.evaluate(() => __rw.skip(75)));
await wait(900); await shot('p2-play');
await page.evaluate(() => { __rw.game.run.addXp(400); }); await wait(500); await shot('p2-upgrade'); 
await page.keyboard.press('1'); await wait(300); for (let i = 0; i < 12; i++) { await page.keyboard.press('2'); await wait(120); }
console.log('after', await page.evaluate(() => __rw.info()), 'pending', await page.evaluate(() => __rw.game.run.pending));
console.log('problems', problems); await close();
