import type { LevelDef } from './level';
import { Terrain } from './terrain';

/** Bare round plaza used by boss tests and the debug tools. */
export function arenaMap(plazaR = 22): LevelDef {
  const half = 60, at = (x: number, z: number) => ({ x, y: 0, z, yaw: 0 });
  return {
    id: 'arena', seed: 1, half, terrain: new Terrain(half, 2, () => 0), solids: [], props: [], waterAt: () => -Infinity, spawn: at(0, -14), chests: [at(8, -40)], shrines: ['a', 'b', 'c', 'd', 'e'].map((_, i) => at(-20 + i * 8, -45)), urns: [at(14, -40)],
    gate: at(0, 0), plazaR, groundColor: (x, z) => (Math.hypot(x, z) < plazaR ? '#8d8794' : '#5d6470'), lamps: [], water: [], theme: 'harbor',
  };
}
