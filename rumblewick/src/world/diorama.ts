import { Builder, LevelDef } from './builder';
import { Rng } from '../core/rng';
import { Terrain } from './terrain';

/** Static quay shown behind the menus. The camera looks along -z. */
export function menuDiorama(): LevelDef {
  const terrain = new Terrain(48, 2, (x, z) => (z < -15 || (x < -9 && z < -6) ? -1.7 : 0)), spot = { x: 0, y: 0, z: 0, yaw: 0 }, b = new Builder(terrain, new Rng(3));
  b.put('house_m', 9.5, -9.5, -0.25); b.put('house_s', 17.5, -5.5, -0.5, { tint: 0xffe9d2 }); b.put('house_l', 20, -14, -0.3, { tint: 0xe4ecff }); b.put('lighthouse', -5, -11.5, 0.6); b.lamps.push({ x: -5, y: 0, z: -11.5, r: 9, k: 0.7 });
  b.lamp('lamp', 3.2, -2.4, -0.8, 8, 0.55); b.lamp('lamp', -4.4, -3.6, 0.7, 9, 0.7); b.put('crate', 4.4, -4.4, 0.3); b.put('crate', 4.5, -4.4, 0.7, { y: 1.2 }); b.put('barrel', 5.6, -3.7); b.put('crane', 3, -13, Math.PI); b.put('bollard', -8, -5); b.put('bollard', -8, -8);
  b.put('stall', 7.4, -2.6, -0.5); b.lamps.push({ x: 7, y: 0, z: -2.4, r: 5, k: 0.5 }); b.put('boat', -13, -10, 0.5, { y: -0.55 }); b.put('boat', -18, -15, -0.7, { y: -0.55 }); b.put('boat', 1, -21, 1.2, { y: -0.55 }); b.put('buoy', -24, -24, 0, { y: -0.55 });
  return {
    id: 'menu', seed: 3, half: 48, terrain, solids: [], props: b.props, waterAt: () => -Infinity, spawn: spot, chests: [], shrines: [], urns: [], gate: spot, plazaR: 0,
    groundColor: (_x, z, y) => (y < -0.1 ? '#33505c' : z < -11 ? '#8b8478' : '#7d768a'), lamps: b.lamps, water: [{ x: 0, z: -140, w: 640, d: 250, y: -0.55 }, { x: -159, z: 40, w: 300, d: 110, y: -0.55 }], theme: 'harbor',
  };
}
