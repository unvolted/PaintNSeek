import type { MapId } from '../data/meta';
import { Rng } from '../core/rng';
import type { LevelDef } from './level';
import { harbor } from './harbor';
import { greenhouse } from './greenhouse';
import { OBJECTIVES, placeObjectives, unreachable } from './objectives';
import { Reach } from './reach';

/** Builds a level from a seed. A layout that fails the walk check is thrown away and the next variation is tried. */
export function buildMap(id: MapId, seed: number): LevelDef {
  let last = '';
  for (let v = 0; v < 12; v++) {
    const s = (seed + v * 7919) >>> 0, def = id === 'greenhouse' ? greenhouse(s) : harbor(s), reach = new Reach(def);
    placeObjectives(def, reach, new Rng(s ^ 0xc4e57));
    const bad = unreachable(def, reach);
    if (!bad.length && def.chests.length >= OBJECTIVES.chests - 3 && def.shrines.length >= 5 && reach.traps < 0.004) return def;
    last = `${bad.join(' ') || 'thin'} chests ${def.chests.length} shrines ${def.shrines.length} traps ${reach.traps.toFixed(4)}`;
  }
  throw new Error(`no valid ${id} layout for seed ${seed}: ${last}`);
}
