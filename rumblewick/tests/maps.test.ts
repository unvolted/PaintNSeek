import { expect, test } from 'vitest';
import { buildMap } from '../src/world/maps';
import { harbor } from '../src/world/harbor';
import { greenhouse } from '../src/world/greenhouse';
import { unreachable } from '../src/world/objectives';
import { Reach } from '../src/world/reach';

const SEEDS = 24;
test.each(['harbor', 'greenhouse'] as const)('%s: every objective has a round trip on many seeds', (id) => {
  for (let s = 1; s <= SEEDS; s++) {
    const d = buildMap(id, s * 101), r = new Reach(d);
    expect(unreachable(d, r)).toEqual([]);
    expect(d.chests.length).toBeGreaterThanOrEqual(13); expect(d.shrines.length).toBeGreaterThanOrEqual(5); expect(d.urns.length).toBeGreaterThan(25);
    expect(d.chests.filter((c) => c.y > d.terrain.height(c.x, c.z) + 2.6).length).toBeGreaterThanOrEqual(3);
    // The boss plaza is flat and free of obstacles.
    for (let a = 0; a < 6.28; a += 0.3) for (let q = 1; q < d.plazaR; q += 2) expect(Math.abs(r['q'].topAt(d.gate.x + Math.sin(a) * q, d.gate.z + Math.cos(a) * q) - d.gate.y)).toBeLessThan(0.05);
  }
}, 120000);
test('the same seed gives the same level and different seeds differ', () => {
  for (const f of [harbor, greenhouse]) { const sig = (s: number) => JSON.stringify(f(s).props); expect(sig(9)).toBe(sig(9)); expect(sig(9)).not.toBe(sig(10)); }
});
test('the walk check notices a sealed gate', () => {
  const d = harbor(3), g = d.gate; for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.283; d.solids.push({ k: 'cyl', x: g.x + Math.sin(a) * 12, z: g.z + Math.cos(a) * 12, r: 1.6, y0: -2, y1: 40 }); }
  expect(unreachable(d)).toContain('gate0');
});
