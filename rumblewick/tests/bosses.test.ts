import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, test } from 'vitest';
import { Run } from '../src/sim/run';
import { Bot } from '../src/sim/bot';
import { E } from '../src/sim/events';
import { noIntent } from '../src/sim/player';
import { RUN } from '../src/data/run';
import { arenaMap } from '../src/world/arena';

beforeAll(() => RAPIER.init());
function fight(map: 'harbor' | 'greenhouse', strong: boolean) {
  const r = new Run({ def: arenaMap(), map, hero: 'maud', seed: 5 }); r.spawning = false;
  if (strong) { r.time = 420; r.clock = RUN.timer - 420; for (const w of ['anchor', 'letters', 'foghorn'] as const) r.addWeapon(w); for (let i = 0; i < 6; i++) for (const w of ['bees', 'anchor', 'letters', 'foghorn'] as const) r.addWeapon(w); r.passives.set('damage', { level: 5, amount: 1 }); r.passives.set('attackSpeed', { level: 5, amount: 0.6 }); r.passives.set('area', { level: 3, amount: 0.3 }); r.recalc(); }
  r.player.teleport(0, 0, -3); r.tick(noIntent()); expect(r.near?.kind).toBe('gate'); r.use(); r.player.teleport(0, 0, -14); expect(r.boss).not.toBeNull(); return r;
}
describe.each(['harbor', 'greenhouse'] as const)('%s boss', (map) => {
  test('uses its whole move set, announces every hit and stays in the arena', () => {
    const r = fight(map, false), acts = new Set<string>(); r.god = true; let bad = 0;
    const b = r.boss!, hurt = r.hurt.bind(r);
    r.hurt = (d, x, z) => { hurt(d, x, z); };
    for (let i = 0; i < 150 * 60; i++) {
      if (i === 70 * 60) r.en.hp[b.i] = r.en.maxHp[b.i] * 0.49;
      r.tick({ ...noIntent(), x: Math.sin(i / 90), z: Math.cos(i / 90) }); acts.add(b.act); r.ev.n = 0;
      const d = Math.hypot(r.en.x[b.i], r.en.z[b.i]); if (d > 22 || !Number.isFinite(d)) bad++;
      for (let t = 0; t < r.teles.n; t++) if (r.teles.dur[t] < 0.3) bad++;
    }
    expect(b.phase).toBe(2); expect(bad).toBe(0);
    for (const a of map === 'harbor' ? ['sweep', 'leap', 'throw', 'hands', 'chime'] : ['keys', 'notes', 'chord', 'charge']) expect(acts).toContain(a);
  });
  test('falls to a strong build and ends the run', () => {
    const r = fight(map, true), b = new Bot(r); r.god = true; let dead = 0;
    for (let i = 0; i < 240 * 60 && r.state === 'play'; i++) { if (r.choices) r.choose(0); r.tick(b.step()); r.ev.drain((t) => { if (t === E.BossDead) dead++; }); }
    r.ev.drain((t) => { if (t === E.BossDead) dead++; });
    expect(r.state).toBe('won'); expect(dead).toBe(1); expect(r.bossKilled).toBe(true);
  });
  test('the night ending removes the boss and starts endless waves', () => {
    const r = fight(map, false); r.god = true; r.clock = 0.5; for (let i = 0; i < 90; i++) r.tick(noIntent());
    expect(r.endless).toBe(true); expect(r.boss).toBeNull(); expect(r.arena.on).toBe(false);
  });
});
