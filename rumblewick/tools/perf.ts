import RAPIER from '@dimforge/rapier3d-compat';
import { Run } from '../src/sim/run';
import { buildMap } from '../src/world/maps';
import { noIntent } from '../src/sim/player';
import type { WeaponId } from '../src/data/weapons';

// Simulation cost with a full crowd and four strong weapons. Budget: 16.7 ms per frame for everything.
await RAPIER.init();
const COUNT = +(process.argv[2] ?? 500);
for (const set of [['bees', 'anchor', 'letters', 'foghorn'], ['soap', 'mortar', 'kite', 'ladle']] as WeaponId[][]) {
  const r = new Run({ def: buildMap('harbor', 11), map: 'harbor', hero: 'maud', seed: 11 });
  r.weapons.length = 0; for (const w of set) for (let i = 0; i < 9; i++) r.addWeapon(w);
  r.passives.set('projectiles', { level: 4, amount: 4 }); r.passives.set('attackSpeed', { level: 9, amount: 1 }); r.recalc(); r.god = true; r.spawning = false;
  const ms: number[] = [];
  for (let t = 0; t < 1500; t++) {
    while (r.en.count < COUNT) { const id = (['teapot', 'coatrack', 'umbrella', 'candlestick'] as const)[r.en.count % 4]; const i = r.spawnType(id, false, 5, 26); if (i < 0) break; r.en.hp[i] = r.en.maxHp[i] = 400; }
    r.choices = null; r.pending = 0; r.ev.n = 0;
    const a = performance.now(); r.tick({ ...noIntent(), x: Math.sin(t / 90), z: Math.cos(t / 90) }); ms.push(performance.now() - a);
  }
  ms.splice(0, 200); ms.sort((a, b) => a - b);
  console.log(`${set.join(', ')}: ${r.en.count} enemies, ${r.shots.n} shots, ${r.loot.n} pickups | mean ${(ms.reduce((a, b) => a + b) / ms.length).toFixed(2)} ms, p99 ${ms[Math.floor(ms.length * 0.99)].toFixed(2)} ms, max ${ms.at(-1)!.toFixed(2)} ms`);
}
