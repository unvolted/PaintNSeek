import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, expect, test } from 'vitest';
import { buildMap } from '../src/world/maps';
import { Reach } from '../src/world/reach';
import { Run } from '../src/sim/run';

beforeAll(() => RAPIER.init());
/** The real hero, with real collision, follows planned routes to every chest, shrine and the gate. */
test.each([['harbor', 11, 'maud'], ['harbor', 12, 'pim'], ['harbor', 13, 'otto'], ['greenhouse', 13, 'pim'], ['greenhouse', 11, 'maud'], ['greenhouse', 12, 'otto']] as const)('%s seed %i: %s walks to every objective', (map, seed, hero) => {
  const def = buildMap(map, seed), r = new Run({ def, map, hero, seed }), reach = new Reach(def), p = r.player, late: string[] = [];
  r.spawning = false; r.god = true; r.weapons.length = 0;
  const goals = [...def.chests.map((s, i) => ({ n: 'chest' + i, ...s })), ...def.shrines.map((s, i) => ({ n: 'shrine' + i, ...s })), { n: 'gate', ...def.gate, z: def.gate.z + 3 }];
  for (const g of goals) {
    let route = reach.path(reach.at(p.x, p.z, p.y), reach.at(g.x, g.z, g.y)), t = 0, since = 0, hold = 0, still = 0, side = 0, lx = 0, lz = 1;
    const limit = 50 * 60;
    while (t < limit && Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z) > 2) {
      t++; since++;
      if (!route || !route.length || since > 150) { const from = reach.at(p.x, p.z, p.y); if (from >= 0 && p.grounded) { route = reach.path(from, reach.at(g.x, g.z, g.y)); since = 0; } }
      const w = route?.[0]; let x = 0, z = 0;
      if (w) {
        const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz) || 1, near = Math.min(1, d / 0.8);
        // Above a lower waypoint: carry on over the edge.
        if (p.y > w.y + 1.6 && d < 0.8) { x = lx; z = lz; } else { x = (dx / d) * near; z = (dz / d) * near; if (d > 0.5) { lx = dx / d; lz = dz / d; } }
        still = p.speed < 1.2 ? still + 1 : 0;
        if (p.grounded && (w.y - p.y > 0.42 || still > 12)) hold = 14;
        if (still > 12) side = side > 0 ? -45 : 45;
        if (side) { const c = Math.sign(side); [x, z] = [x * 0.6 + lz * c * 0.8, z * 0.6 - lx * c * 0.8]; side -= c; }
        if (d < 0.55 && p.y > w.y - 0.45 && p.y < w.y + 1.6) { route!.shift(); since = 0; }
      }
      hold--; r.tick({ x, z, jump: hold > 0, slide: false }); r.ev.n = 0; if (r.choices) r.choose(0);
    }
    if (t >= limit) { late.push(`${g.n} (${g.x.toFixed(1)},${g.y.toFixed(1)},${g.z.toFixed(1)}) hero (${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}) ${p.grounded} next ${route?.slice(0, 3).map((n) => `${n.x},${n.y.toFixed(1)},${n.z}${n.ground ? 'g' : ''}`).join(' | ')}`); p.teleport(g.x, g.y + 0.1, g.z); }
  }
  expect(late).toEqual([]);
}, 120000);
