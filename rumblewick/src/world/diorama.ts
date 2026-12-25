import type { LevelDef } from './level';
import { Terrain } from './terrain';

/** Static quay shown behind the menus. */
export function menuDiorama(): LevelDef {
  const terrain = new Terrain(40, 1, (_x, z) => (z > 4 ? -0.4 : 0)), spot = { x: 0, y: 0, z: 0, yaw: 0 };
  return {
    id: 'menu', seed: 3, half: 40, terrain, solids: [], props: [], waterAt: () => -Infinity, spawn: spot, chests: [], shrines: [], urns: [], gate: spot, plazaR: 0,
    groundColor: () => '#7d7a86', lamps: [], water: [], theme: 'harbor',
  };
}
