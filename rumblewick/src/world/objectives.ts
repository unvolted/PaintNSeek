import type { LevelDef, Spot } from './level';
import { Node, Reach } from './reach';
import type { Rng } from '../core/rng';

export const OBJECTIVES = { chests: 16, highChests: 6, shrines: 7, urns: 44, chestGap: 17, shrineGap: 30, urnGap: 9, startGap: 13 };

/** Places chests, shrines and urns only where the walk check proved a round trip. */
export function placeObjectives(def: LevelDef, reach: Reach, rng: Rng) {
  const O = OBJECTIVES, used: Node[] = [];
  const good = reach.nodes.filter((p, i) => reach.both[i] && Math.hypot(p.x - def.gate.x, p.z - def.gate.z) > def.plazaR + 2 && Math.hypot(p.x - def.spawn.x, p.z - def.spawn.z) > O.startGap && Math.max(Math.abs(p.x), Math.abs(p.z)) < def.half - 9);
  const high = good.filter((p) => !p.ground && p.y - def.terrain.height(p.x, p.z) > 2.6), low = good.filter((p) => p.ground);
  const take = (from: Node[], n: number, gap: number, room: number, near: Node[]): Spot[] => {
    const out: Spot[] = [];
    for (let t = 0; t < 6000 && out.length < n && from.length; t++) {
      const p = rng.pick(from), g = gap * (t < 3000 ? 1 : 0.6);
      if (near.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < g) || used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 3.2) || !reach.open(p, room)) continue;
      used.push(p); near.push(p); out.push({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(def.spawn.x - p.x, def.spawn.z - p.z) + rng.range(-0.5, 0.5) });
    }
    return out;
  };
  const cs: Node[] = [];
  def.shrines = take(low, O.shrines, O.shrineGap, 2, []);
  def.chests = take(high, O.highChests, O.chestGap, 0.9, cs);
  def.chests.push(...take(low, O.chests - def.chests.length, O.chestGap, 1.4, cs));
  const us: Node[] = [];
  def.urns.push(...take(high, 12, O.urnGap, 0.6, us), ...take(low, O.urns - 12, O.urnGap, 0.8, us));
}
/** Lists every objective without a round trip. Empty means that the level is sound. */
export function unreachable(def: LevelDef, reach = new Reach(def)): string[] {
  const bad: string[] = [], t = (n: string, l: Spot[]) => l.forEach((s, i) => { if (!reach.ok(s.x, s.z, s.y)) bad.push(n + i); });
  t('gate', [{ ...def.gate, z: def.gate.z + 3 }]); t('chest', def.chests); t('shrine', def.shrines); t('urn', def.urns);
  return bad;
}
