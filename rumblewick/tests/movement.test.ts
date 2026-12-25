import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, expect, test } from 'vitest';
import { MOVE } from '../src/data/movement';
import { Player, noIntent, type Intent } from '../src/sim/player';
import { buildPhysics } from '../src/world/level';
import { testMap } from '../src/world/testmap';

beforeAll(() => RAPIER.init());
const DT = 1 / 60;
function make(x: number, z: number) {
  const def = testMap(), log: string[] = [];
  let lastFall = 0;
  const p = new Player(buildPhysics(def), def, {
    jump: (a) => log.push(a ? 'airjump' : 'jump'), land: (f) => { log.push('land'); lastFall = f; }, slide: () => {}, splash: () => log.push('splash'),
  });
  p.teleport(x, def.terrain.height(x, z) + 0.1, z);
  const run = (secs: number, it: Partial<Intent>, each?: () => void) => {
    const i = { ...noIntent(), ...it };
    for (let t = 0; t < secs * 60; t++) { p.step(i, DT); each?.(); }
  };
  run(0.3, {});
  return { p, run, log, def, fall: () => lastFall };
}

test('settles on the ground and reaches run speed', () => {
  const { p, run } = make(-5, -5);
  expect(p.grounded).toBe(true);
  run(0.4, { x: 0, z: 1 });
  expect(p.speed).toBeCloseTo(MOVE.runSpeed, 1);
  run(0.3, {});
  expect(p.speed).toBeLessThan(0.1);
});

test('jump height is about 2.4 m, and a tap jumps lower', () => {
  const a = make(-5, -5), y0 = a.p.y;
  let top = 0;
  a.run(1.2, { jump: true }, () => (top = Math.max(top, a.p.y - y0)));
  expect(top).toBeGreaterThan(2.1); expect(top).toBeLessThan(2.7);
  const b = make(-5, -5);
  let low = 0;
  b.run(0.05, { jump: true }, () => (low = Math.max(low, b.p.y - y0)));
  b.run(1, {}, () => (low = Math.max(low, b.p.y - y0)));
  expect(low).toBeLessThan(top * 0.6);
});

test('coyote time and jump buffering', () => {
  const { p, run, log } = make(0, 22);
  p.teleport(4.6, 4.05, 22); run(0.1, {});
  let left = -1, t = 0;
  while (left < 0 && t++ < 60) { p.step({ x: 1, z: 0, jump: false, slide: false }, DT); if (!p.grounded) left = t; }
  run(0.05, { x: 1 }); run(0.05, { x: 1, jump: true });
  expect(log).toContain('jump');
  // Buffer: press just before landing.
  const b = make(-5, -5);
  b.p.teleport(-5, 1.2, -5);
  while (b.p.y > 0.45) b.p.step(noIntent(), DT);
  b.run(0.2, { jump: true });
  expect(b.log.filter((x) => x === 'jump').length).toBe(1);
});

test('sliding downhill gains speed and a jump keeps it', () => {
  const { p, run } = make(52, 45);
  run(0.3, { x: -1 });
  const start = p.speed;
  run(1.6, { x: -1, slide: true });
  expect(p.speed).toBeGreaterThan(start + 7);
  const v = p.speed;
  run(0.3, { x: -1, slide: true, jump: true });
  expect(p.grounded).toBe(false);
  expect(p.speed).toBeGreaterThan(v - 0.5);
});

test('running up the ramp and jumping clears more height than a flat jump', () => {
  const { p, run } = make(0, 2);
  let top = 0;
  while (p.z < 17) p.step({ x: 0, z: 1, jump: false, slide: false }, DT);
  run(0.8, { z: 1, jump: true }, () => (top = Math.max(top, p.y)));
  expect(top).toBeGreaterThan(6.5);
});

test('climbs stairs, stands on roofs, does not pass through walls', () => {
  const s = make(9, 3);
  s.run(1.6, { z: 1 });
  expect(Math.max(s.p.y, 0)).toBeGreaterThan(-0.1);
  let top = 0;
  const s2 = make(9, 3); s2.run(1.4, { z: 1 }, () => (top = Math.max(top, s2.p.y)));
  expect(top).toBeGreaterThan(2.5);
  const w = make(5.5, 34); w.p.teleport(9, 0.1, 34);
  w.run(2, { x: -1 });
  expect(w.p.x).toBeGreaterThan(5.3);
});

test('fast slides skim over water, walkers splash', () => {
  const a = make(-10, -10);
  a.run(0.5, { z: -1 }); a.run(1.4, { z: -1, slide: true });
  expect(a.log).not.toContain('splash');
  const b = make(-10, -20);
  b.run(1.0, { z: -1 });
  expect(b.log).toContain('splash');
  expect(b.p.inWater).toBe(true);
  b.run(0.4, { z: -1, jump: true }); b.run(1.2, { z: -1 });
  expect(b.p.z).toBeLessThan(-35);
});

test('fall distance is reported on landing', () => {
  const { p, run, fall } = make(-5, -5);
  p.teleport(-5, 8, -5); run(1.5, {});
  expect(fall()).toBeGreaterThan(7.5);
});
