import { LevelDef } from './level';
import { Solid } from './solids';
import { Terrain } from './terrain';
import { smooth } from '../core/math';

/** Gray movement playground: long hill, ramps, stairs, roofs, a canal and a bridge. */
export function testMap(): LevelDef {
  const half = 70;
  const canal = (z: number) => smooth(1 - (Math.abs(z + 30) - 4) / 2.2);
  const terrain = new Terrain(half, 1, (x, z) => {
    const hill = 15 * smooth((x - 12) / 45);
    const bumps = x < -15 ? 1.6 * Math.max(0, Math.sin(x * 0.35) * Math.sin(z * 0.3)) : 0;
    return hill + bumps - 1.7 * canal(z) * smooth((10 - x) / 6);
  });
  const S: Solid[] = [
    { k: 'wedge', x: 0, z: 12, hx: 3, hz: 6, y0: 0, y1: 4, yaw: 0 },
    { k: 'box', x: 0, z: 22, hx: 5, hz: 4, y0: 0, y1: 4, yaw: 0 },
    { k: 'gable', x: 0, z: 34, hx: 5, hz: 5, y0: 4, y1: 7, yaw: 0 },
    { k: 'box', x: 0, z: 34, hx: 5, hz: 5, y0: 0, y1: 4, yaw: 0 },
    { k: 'wedge', x: -10, z: 0, hx: 2, hz: 4, y0: 0, y1: 2.6, yaw: Math.PI / 2 },
    { k: 'plank', x: -4, z: -30, hx: 1.5, hz: 8, y0: 0.4, y1: 0.4, t: 0.4, yaw: 0 },
    { k: 'cyl', x: -14, z: 14, r: 2.5, y0: 0, y1: 2 },
    { k: 'cyl', x: -20, z: 18, r: 2.5, y0: 0, y1: 4 },
    { k: 'cyl', x: -26, z: 14, r: 2.5, y0: 0, y1: 6 },
    { k: 'box', x: 10, z: -10, hx: 0.5, hz: 6, y0: 0, y1: 5, yaw: 0.5 },
  ];
  for (let i = 0; i < 8; i++) S.push({ k: 'box', x: 9, z: 6 + i * 0.8, hx: 2, hz: 0.4, y0: 0, y1: 0.35 * (i + 1), yaw: 0 });
  for (const s of S) s.c = '#b9c0c4';
  const p = (x: number, z: number) => ({ x, y: terrain.height(x, z), z, yaw: 0 });
  return {
    id: 'test', seed: 0, half, terrain, solids: S, props: [],
    waterAt: (x, z) => (canal(z) > 0.05 && x < 7 ? -0.55 : -Infinity),
    spawn: p(0, 0), chests: [], shrines: [], urns: [], gate: p(-40, -5), plazaR: 0,
    groundColor: (x, z) => ((Math.floor(x / 2) + Math.floor(z / 2)) & 1 ? '#8b9499' : '#7d868b'),
    lamps: [], water: [{ x: -31, z: -30, w: 78, d: 14, y: -0.55 }], theme: 'test',
  };
}
