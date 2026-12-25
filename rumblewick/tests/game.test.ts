import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, expect, test } from 'vitest';
import { Run } from '../src/sim/run';
import { Bot } from '../src/sim/bot';
import { buildMap } from '../src/world/maps';
import { E } from '../src/sim/events';
import { WEAPONS } from '../src/data/weapons';

beforeAll(() => RAPIER.init());
const start = (map: 'harbor' | 'greenhouse', hero = 'maud') => new Run({ def: buildMap(map, 21), map, hero, seed: 21, weapons: WEAPONS.map((w) => w.id) });
test.each(['harbor', 'greenhouse'] as const)('%s: collect, open chests, find the gate and win', (map) => {
  const r = start(map), b = new Bot(r, 200), seen = new Map<E, number>(); r.god = true;
  while (r.state === 'play' && r.time < 595) { r.tick(b.step()); r.ev.drain((t) => void seen.set(t, (seen.get(t) ?? 0) + 1)); }
  expect(r.state).toBe('won'); expect(r.level).toBeGreaterThan(12); expect(r.chestsOpened).toBeGreaterThan(1);
  for (const e of [E.Hit, E.Kill, E.Chest, E.Item, E.BossWarn, E.BossHere, E.BossDead]) expect(seen.get(e) ?? 0).toBeGreaterThan(0);
}, 60000);
test('without a boss kill the night turns endless and finally kills', () => {
  const r = start('harbor', 'pim'), b = new Bot(r, 1e9); r.god = true; let grew = 0;
  while (r.time < 603) { r.tick(b.step()); r.ev.n = 0; }
  expect(r.endless).toBe(true); const early = r.hpMul; r.god = false;
  while (r.state === 'play' && r.time < 1500) { r.tick(b.step()); r.ev.n = 0; grew = Math.max(grew, r.hpMul); }
  expect(r.state).toBe('dead'); expect(grew).toBeGreaterThanOrEqual(early);
}, 90000);
