// Full playthrough in Chromium, the way a new player meets the game: npm run build && node tools/play.mjs
// Real clicks and keys for every menu, movement, one upgrade, pause and settings. A mortal bot plays the nights
// (fast-forwarded between rendered stretches) and spends its cogs until a boss falls. Exits with 1 on any problem.
import { open, wait } from './browser.mjs';
const { page, problems, shot, close } = await open('?debug=1', { w: 1100, h: 620 });
const fail = (m) => { console.log('FAIL', m); problems.push(m); };
const mode = (m, t = 40000) => page.waitForFunction((x) => __rw.game.mode === x, m, { timeout: t });
const save = () => page.evaluate(() => { const d = __rw.game.store.data; return { cogs: d.cogs, runs: d.runs, wins: d.wins, bosses: d.bosses, heroes: d.heroes, maps: d.maps, weapons: d.weapons.length, perks: Object.values(d.perks).reduce((a, b) => a + b, 0) }; });
const hero = () => page.evaluate(() => { const p = __rw.game.run.player; return { x: p.x, y: p.y, z: p.z, v: p.speed, s: p.sliding }; });
await page.waitForFunction(() => window.__rw, null, { timeout: 30000 }); await shot('play-1-menu');

// First night, played by hand.
await page.click('text=Go outside'); await page.click('text=Start the night'); await mode('run'); await wait(600);
const a = await hero(); await page.keyboard.down('KeyW'); await wait(2500); const b = await hero();
if (Math.hypot(b.x - a.x, b.z - a.z) < 3) fail('W did not move the hero');
await page.keyboard.down('Space'); let top = b.y; for (let i = 0; i < 8; i++) { await wait(60); top = Math.max(top, (await hero()).y); } await page.keyboard.up('Space'); if (top < b.y + 0.5) fail('Space did not jump');
await wait(1200); await page.keyboard.down('ShiftLeft'); let slid = false; for (let i = 0; i < 12; i++) { await wait(80); slid ||= (await hero()).s; } if (!slid) fail('Shift did not slide'); await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
await page.waitForFunction(() => __rw.game.run.choices || __rw.game.run.state !== 'play', null, { timeout: 90000 });
await wait(500); await shot('play-2-upgrade'); await page.locator('.card').nth(1).click(); await wait(300); if (await page.evaluate(() => !!__rw.game.run.choices)) fail('The upgrade card did nothing');
await page.keyboard.press('Escape'); await wait(300); await page.click('text=Settings'); await page.locator('#set-sfx').fill('0.5'); await page.click('text=Done'); await page.click('text=Keep going'); await wait(300);
if (await page.evaluate(() => __rw.game.paused)) fail('The game stayed paused');

// Nights until the boss falls. Upgrades between nights are bought through the workshop buttons.
let won = false;
for (let night = 1; night <= 12 && !won; night++) {
  const r = await page.evaluate(() => { const o = __rw.skip(478, 470); __rw.bot(470); return o; });
  await wait(1500); if (night === 1) await shot('play-3-night');
  let seen = false;
  while (await page.evaluate(() => __rw.game.mode === 'run')) {
    const q = await page.evaluate(() => { const r = __rw.game.run; return { boss: !!r.boss, state: r.state, t: r.time }; });
    if (q.boss && !seen) { seen = true; await wait(3500); await shot('play-4-boss'); }
    if (q.state === 'won') { won = true; await wait(900); await shot('play-5-win'); await mode('results'); break; }
    if (q.state === 'play') await page.evaluate(() => { __rw.skip(4, 470); __rw.bot(470); }); await wait(250);
  }
  await wait(400); await shot('play-6-results'); const s = await save();
  console.log(`night ${night}: ${won ? 'boss beaten' : 'lost'} after ${(await page.evaluate(() => __rw.game.run.time / 60)).toFixed(1)} min, level ${r.lv}, cogs ${s.cogs}`);
  if (won) break;
  await page.click('text=Workshop'); let n = 0; while ((await page.locator('.tiles').first().locator('.buy').count()) && n++ < 30) await page.locator('.tiles').first().locator('.buy').first().click();
  await page.click('text=Back'); await page.click('text=Go outside'); await page.click('text=Start the night'); await mode('run');
}
if (!won) fail('No boss beaten in 12 nights');

// Unlock something and start again.
const before = await save(); await page.click('text=Workshop'); await wait(300);
await page.locator('.tile', { hasText: 'Otto' }).locator('.btn').click(); const after = await save(); await shot('play-7-unlock');
if (!after.heroes.includes('otto') || after.cogs !== before.cogs - 150) fail('Otto was not unlocked');
await page.reload(); await page.waitForFunction(() => window.__rw, null, { timeout: 30000 }); const kept = await save(); if (JSON.stringify(kept) !== JSON.stringify(after)) fail('Progress was lost in a reload');
await page.click('text=Go outside'); await page.click('text=Otto'); await page.click('text=Start the night'); await mode('run'); await page.evaluate(() => { __rw.skip(60); __rw.bot(); }); await wait(2500); await shot('play-8-again');
await page.keyboard.press('Escape'); await page.click('text=Give up this night'); await page.click('text=Really give up?'); await mode('results'); await page.click('text=Go again'); await mode('run'); await wait(500);
console.log(kept); console.log(problems.length ? problems : 'no problems'); await close(); process.exit(problems.length ? 1 : 0);
