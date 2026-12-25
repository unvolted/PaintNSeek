// Main-thread cost of a frame with 500 enemies on screen: simulation, scene update and draw submission.
import { open, wait } from './browser.mjs';
const { page, problems, shot, close } = await open('?debug=1');
await page.waitForFunction(() => window.__rw, null, { timeout: 30000 });
const out = await page.evaluate(async (map) => {
  const { game } = __rw; if (map === 'test') __rw.test(); else await game.start('maud', map, 11);
  const r = game.run; r.god = true; r.spawning = false;
  for (const w of ['bees', 'anchor', 'letters', 'kite']) for (let i = 0; i < 7; i++) r.addWeapon(w);
  const fill = () => { let n = 0; while (r.en.count < 500 && n++ < 900) { const i = r.spawnType(['teapot', 'coatrack', 'umbrella', 'candlestick'][r.en.count % 4], false, 6, 26); if (i >= 0) r.en.hp[i] = 500; } };
  fill(); __rw.bot();
  const T = { tick: [], view: [], draw: [] }, wrap = (o, k, a) => { const f = o[k].bind(o); o[k] = (...x) => { const t = performance.now(); f(...x); a.push(performance.now() - t); }; };
  wrap(r, 'tick', T.tick); wrap(game.view, 'update', T.view); wrap(game.stage, 'render', T.draw);
  const t0 = performance.now(); while (performance.now() - t0 < 12000) { fill(); r.pending = 0; r.choices = null; await new Promise((f) => setTimeout(f, 100)); }
  const s = (a) => { a.sort((x, y) => x - y); return { mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p95: +a[Math.floor(a.length * 0.95)].toFixed(2) }; };
  return { tick: s(T.tick), view: s(T.view), draw: s(T.draw), ...__rw.info() };
}, process.argv[2] ?? 'test');
await wait(200); await shot('perf'); console.log(out, problems); await close();
