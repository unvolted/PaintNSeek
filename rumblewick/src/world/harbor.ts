import { Builder, LevelDef, SHAPES, rot, wob } from './builder';
import { Terrain } from './terrain';
import { Rng } from '../core/rng';
import { smooth } from '../core/math';

const HALF = 88, SEA = -62, WATER = -0.55, PLAZA = 22, TINTS = [0xffffff, 0xffe9d2, 0xe4ecff, 0xffdcc8, 0xdff2e6, 0xf5e2ff];
type Kind = 'house_s' | 'house_m' | 'house_l' | 'warehouse';

/** Harbor Town: a steep hill of houses above a flat quarter with canals, a quay and the clock plaza. */
export function harbor(seed: number): LevelDef {
  const rng = new Rng(seed), side = rng.chance(0.5) ? 1 : -1, ph = rng.range(0, 9);
  const cx = side * rng.int(7, 9) * 2, cz = -rng.int(5, 8) * 2, main = -side * 2;
  const gate = { x: -side * rng.range(43, 47), z: rng.range(-36, -33) }, start = { x: main, z: 50 };
  const rise = rng.range(15, 18), hill = (x: number, z: number) => rise * smooth((z - 1) / 74) + 1.1 * wob(x, z, ph) * smooth((z - 6) / 20) * smooth((Math.abs(x - main) - 6) / 10);
  const top = hill(start.x, start.z);
  const inA = (x: number, z: number) => Math.abs(x - cx) < 3 && z < cz + 3, inB = (x: number, z: number) => Math.abs(z - cz) < 3 && (x - cx) * side > -3;
  const terrain = new Terrain(HALF, 2, (x, z) => {
    let h = hill(x, z);
    h += (top - h) * (1 - smooth((Math.hypot(x - start.x, z - start.z) - 7) / 9));
    if (z <= SEA - 2) h = -1.7;
    else if (inA(x, z) || inB(x, z)) h = -1.7;
    const edge = Math.max(Math.abs(x) - (HALF - 8), z - (HALF - 8));
    return h + 11 * smooth(edge / 6) * smooth((z - SEA) / 4);
  });
  const b = new Builder(terrain, rng), T = (x: number, z: number) => terrain.height(x, z);

  // Reserved ground
  b.take(gate.x, gate.z, PLAZA + 3); b.take(start.x, start.z, 12);
  for (let z = SEA; z < cz + 6; z += 3) b.take(cx, z, 6.5);
  for (let x = cx; Math.abs(x) < HALF; x += 3 * side) b.take(x, cz, 6.5);
  for (let z = -18; z < 78; z += 4) if (Math.hypot(main - gate.x, z - gate.z) > PLAZA) b.take(main, z, 5);

  // Bridges: two on each canal
  const bridge = (x: number, z: number, yaw: number) => { b.put('bridge', x, z, yaw, { y: 0 }); for (const s of [-1, 1]) { const p = rot(yaw, 3.2 * s, 6.4 * s); b.lamp('lamp', x + p.x, z + p.z, yaw + (s > 0 ? Math.PI : 0), 9); } };
  bridge(cx, rng.range(-54, -49), Math.PI / 2); bridge(cx, cz - rng.range(14, 18), Math.PI / 2);
  bridge(cx + side * rng.range(14, 20), cz, 0); bridge(cx + side * rng.range(42, 50), cz, 0);

  // Lighthouse and quay
  const lh = { x: cx + side * rng.range(44, 52), z: SEA + 9 }, L = SHAPES.lighthouse, ly = T(lh.x, lh.z);
  b.put('lighthouse', lh.x, lh.z); b.take(lh.x, lh.z, 6); b.lamps.push({ x: lh.x, y: ly, z: lh.z, r: 13, k: 0.8 });
  for (let i = 0; i < L.steps; i++) { const a = i * L.turn, c = (L.rin + L.rout) / 2; b.solids.push({ k: 'box', x: lh.x + c * Math.cos(a), z: lh.z - c * Math.sin(a), hx: (L.rout - L.rin) / 2 + 0.1, hz: 0.65, y0: ly + ((i + 1) * L.h) / L.steps - 0.3, y1: ly + ((i + 1) * L.h) / L.steps, yaw: a }); }
  const crane = { x: cx + side * rng.range(16, 22), z: SEA + 5 }; b.put('crane', crane.x, crane.z, Math.PI); b.take(crane.x, crane.z, 3.5);
  const piers = [cx + side * 32, -side * rng.range(8, 14), -side * rng.range(62, 70)];
  for (const x of piers) {
    const len = rng.range(13, 18); b.walk('gangway', [x, 0.02, SEA + 1.4], [x, 0.02, SEA - len], 1.05);
    for (let k = 0; k < 2; k++) b.put('boat', x + (k ? 3 : -3), SEA - 6 - k * 5, rng.range(-0.2, 0.2) + (k ? Math.PI : 0), { y: WATER });
    b.put('bollard', x - 1.8, SEA + 1.6); b.put('bollard', x + 1.8, SEA + 1.6); b.take(x, SEA + 1, 3); b.lamp('lamp', x + 2.6, SEA + 3, Math.PI, 10);
  }
  for (let k = 0; k < 4; k++) b.put('buoy', rng.range(-75, 75), rng.range(-84, -80), 0, { y: WATER });
  for (let k = 0; k < 3; k++) b.put('boat', cx + rng.range(-0.8, 0.8), SEA + 2 + k * 12 + rng.range(4, 7), rng.range(-0.15, 0.15), { y: WATER });
  for (let k = 0; k < 2; k++) b.put('boat', cx + side * (28 + k * 34), cz + rng.range(-0.5, 0.5), Math.PI / 2 + rng.range(-0.15, 0.15), { y: WATER });

  // Buildings on a loose street grid
  const homes: { k: Kind; x: number; z: number; y: number; yaw: number }[] = [];
  const quarter = (x: number, z: number) => (x - cx) * side > 6 && z < cz - 6;
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
    const x = -70 + c * 15.5 + rng.range(-1.6, 1.6), z = -52 + r * 13.6 + rng.range(-1.2, 1.2);
    if (Math.abs(x) > 74 || z > 72) continue;
    const k: Kind = quarter(x, z) ? (rng.chance(0.65) ? 'warehouse' : 'house_m') : rng.chance(0.14) && z < 20 ? 'warehouse' : (['house_s', 'house_s', 'house_m', 'house_m', 'house_l'] as const)[rng.int(0, 4)];
    const S = SHAPES[k], along = rng.chance(k === 'warehouse' ? 0.85 : 0.72), yaw = (along ? (rng.chance(0.5) ? 0 : Math.PI) : rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2) + rng.range(-0.07, 0.07);
    const rad = Math.max(S.hx, S.hz) * 0.92;
    if (!b.free(x, z, rad) || rng.chance(0.1)) continue;
    const g = b.ground(x, z, S.hx, S.hz, yaw), y = Math.max(g.hi - 0.6, g.lo);
    b.put(k, x, z, yaw, { y, tint: rng.pick(TINTS) }); b.takeRect(x, z, S.hx + 0.8, S.hz + 0.8, yaw);
    if (y - g.lo > 0.15) b.solids.push({ k: 'box', x, z, hx: S.hx + 0.22, hz: S.hz + 0.22, y0: g.lo - 1, y1: y + 0.06, yaw, c: '#5d5a6e' });
    homes.push({ k, x, z, y, yaw });
  }
  // Ways up: a ramp along the back wall of about half of the buildings
  const ramped = new Set<number>();
  homes.forEach((h, i) => {
    const S = SHAPES[h.k], flat = h.k === 'warehouse', sz = flat ? S.hz : S.hz + (S as { oz: number }).oz, top = h.y + S.h;
    if (!flat && !rng.chance(0.5)) return;
    for (const dir of rng.shuffle([[1, -1], [-1, -1], [1, 1], [-1, 1]])) {
      const w = (sz + 1.12) * dir[1], from = rot(h.yaw, -dir[0] * (S.hx + (flat ? 4 : 3)), w), to = rot(h.yaw, dir[0] * (S.hx - 1.1), w);
      const a = [h.x + from.x, 0, h.z + from.z], e = [h.x + to.x, top, h.z + to.z]; a[1] = T(a[0], a[2]) + 0.03;
      const run = Math.hypot(e[0] - a[0], e[2] - a[2]), m = [(a[0] + e[0]) / 2, (a[2] + e[2]) / 2];
      if ((e[1] - a[1]) / run > 0.75 || !b.free(a[0], a[2], 0.5) || Math.hypot(m[0] - gate.x, m[1] - gate.z) < PLAZA + 5 || T(a[0], a[2]) < -0.2) continue;
      let hit = false; for (let k = 0; k <= 6; k++) { const px = a[0] + ((e[0] - a[0]) * k) / 6, pz = a[2] + ((e[2] - a[2]) * k) / 6; if (homes.some((o) => o !== h && Math.abs(rot(-o.yaw, px - o.x, pz - o.z).x) < SHAPES[o.k].hx + 1.6 && Math.abs(rot(-o.yaw, px - o.x, pz - o.z).z) < SHAPES[o.k].hz + 1.6)) hit = true; }
      if (hit) continue;
      const land = rot(h.yaw, dir[0] * S.hx, w); b.walk('gangway', a, e, 1.05); b.walk('gangway', [e[0], top, e[2]], [h.x + land.x, top, h.z + land.z], 1.05);
      // Stone core that also closes the gap to the wall, so nobody gets wedged there.
      const out = sz + 2.12, mid = ((S.hz + out) / 2) * dir[1], half = (out - S.hz) / 2, yaw = h.yaw + (dir[0] * Math.PI) / 2, lo = b.ground(m[0], m[1], run / 2, 1.5, h.yaw).lo - 1, c = '#8b8697';
      const at = (lx: number) => { const p = rot(h.yaw, lx * dir[0], mid); return { x: h.x + p.x, z: h.z + p.z }; }, x0 = -(S.hx + (flat ? 4 : 3)), x1 = S.hx - 1.1;
      b.solids.push({ k: 'wedge', ...at((x0 + x1) / 2), hx: half, hz: run / 2, y0: a[1] - 0.04, y1: top - 0.04, yaw, c }, { k: 'box', ...at((x0 + x1) / 2), hx: half, hz: run / 2, y0: lo, y1: a[1] - 0.04, yaw, c }, { k: 'box', ...at((x1 + S.hx) / 2), hx: half, hz: (S.hx - x1) / 2, y0: lo, y1: top - 0.04, yaw, c });
      b.take(a[0], a[2], 1.6); b.take(m[0], m[1], 1.8); ramped.add(i); break;
    }
  });
  // Planks from roof to roof
  const tops = (h: (typeof homes)[0], s: number) => { const S = SHAPES[h.k], p = rot(h.yaw, s * (S.hx + (h.k === 'warehouse' ? -0.7 : 0.1)), 0); return [h.x + p.x, h.y + (h.k === 'warehouse' ? S.h : (S as { ridge: number }).ridge) + 0.04, h.z + p.z]; };
  const spans: number[][] = []; const linked = homes.map(() => 0);
  homes.forEach((h, i) => homes.forEach((o, j) => {
    if (j <= i || linked[i] > 1 || linked[j] > 1) return;
    let best: number[][] | null = null, bd = 13;
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const a = tops(h, s), e = tops(o, t), d = Math.hypot(a[0] - e[0], a[2] - e[2]); if (d < bd && d > 2 && Math.abs(a[1] - e[1]) / d < 0.62) { bd = d; best = [a, e]; } }
    if (!best) return;
    const [a, e] = best, dx = (e[0] - a[0]) / bd, dz = (e[2] - a[2]) / bd, mx = (a[0] + e[0]) / 2, mz = (a[2] + e[2]) / 2;
    if (Math.abs(dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw)) < 0.6 || spans.some((s) => Math.hypot(s[0] - mx, s[1] - mz) < 5)) return;
    b.walk('gangway', [a[0] - dx * 0.6, a[1], a[2] - dz * 0.6], [e[0] + dx * 0.6, e[1], e[2] + dz * 0.6], 1.05); spans.push([mx, mz]); linked[i]++; linked[j]++;
  }));

  // Main street, market, start square
  for (let z = -12, s = 1; z < 76; z += 11, s = -s) if (Math.hypot(main - start.x, z - start.z) > 10) b.lamp('lamp', main + s * 5.2, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 12, 1.05);
  b.put('fountain', start.x, start.z + 5.5); b.lamps.push({ x: start.x, y: top, z: start.z + 5.5, r: 9, k: 0.45 });
  for (const a of [0.9, 2.3, 4, 5.4]) b.lamp('lamp', start.x + Math.sin(a) * 9.5, start.z + Math.cos(a) * 9.5, a + Math.PI, 10);
  b.put('signpost', start.x - 4, start.z - 6, 0.4);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283 + 0.3; b.lamp('lamp', gate.x + Math.sin(a) * (PLAZA + 1.6), gate.z + Math.cos(a) * (PLAZA + 1.6), a + Math.PI, 11, 0.95); }
  for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, x = main + s * 7.8, z = -8 - k * 4.6; if (Math.abs(x - gate.x) > PLAZA + 4 && b.free(x, z, 1.7)) { b.put('stall', x, z, -s * Math.PI / 2 + rng.range(-0.1, 0.1)); b.take(x, z, 2); b.lamps.push({ x, y: 0, z, r: 6, k: 0.55 }); } }
  // Quay railings and small things
  for (let x = -HALF + 12; x < HALF - 12; x += 2) if (piers.every((p) => Math.abs(p - x) > 3) && Math.abs(x - cx) > 6 && Math.sin(x * 0.35 + ph) > 0.1) b.put('rail', x, SEA + 0.7);
  const wild = (x: number, z: number) => z > SEA + 5 && Math.abs(x) < 78 && z < 78 && T(x, z) > -0.2;
  b.scatter(16, 78, 1.8, (x, z) => { const y = b.put('crate', x, z, rng.range(0, 1.5)); b.put('crate', x + 1.35, z + 0.2, rng.range(-0.2, 0.2)); if (rng.chance(0.7)) b.put('crate', x + 0.6, z, rng.range(-0.3, 0.3), { y: y + 1.2 }); b.put('barrel', x - 0.2, z + 1.5); b.take(x, z, 2.2); }, (x, z) => wild(x, z) && T(x, z) < 6);
  b.scatter(10, 78, 1.2, (x, z) => { b.put('barrel', x, z); b.put('barrel', x + 1.2, z + 0.3); b.take(x, z, 1.8); }, wild);
  b.scatter(5, 78, 1.8, (x, z) => { b.put('nets', x, z, rng.range(-0.4, 0.4)); b.take(x, z, 2); }, (x, z) => wild(x, z) && z < -20);
  b.scatter(30, 78, 1.7, (x, z) => { b.put('soft_tree', x, z, rng.range(0, 6), { s: rng.range(0.85, 1.35) }); b.take(x, z, 1.4); }, (x, z) => wild(x, z) && z > 4);
  b.scatter(26, 78, 1.0, (x, z) => b.lamp('lamp', x, z, rng.range(0, 6.28), 10), wild);
  b.scatter(8, 78, 1.4, (x, z) => { b.put('bench', x, z, rng.range(0, 6.28)); b.take(x, z, 1.5); }, wild);
  // Washing lines between neighbours
  let lines = 0;
  for (const h of homes) for (const o of homes) { const d = Math.hypot(h.x - o.x, h.z - o.z); if (h.x < o.x && Math.abs(h.z - o.z) < 3 && d > 13 && d < 18 && lines < 9 && h.k !== 'warehouse' && rng.chance(0.5)) { b.put('soft_laundry', (h.x + o.x) / 2, (h.z + o.z) / 2, Math.atan2(-(o.z - h.z), o.x - h.x), { y: Math.max(h.y, o.y) + 5.2 }); lines++; } }

  const spot = (x: number, z: number, yaw: number) => ({ x, y: T(x, z), z, yaw });
  return {
    id: 'harbor', seed, half: HALF, terrain, solids: b.solids, props: b.props, lamps: b.lamps, theme: 'harbor',
    waterAt: (x, z) => (terrain.height(x, z) < -0.3 ? WATER : -Infinity),
    spawn: spot(start.x, start.z, Math.PI), chests: [], shrines: [], urns: b.urns, gate: spot(gate.x, gate.z, Math.atan2(start.x - gate.x, start.z - gate.z)), plazaR: PLAZA,
    groundColor: (x, z, y, slope) => {
      if (y < -0.15) return '#33505c';
      if (slope < 0.62) return '#4a4660';
      const d = Math.hypot(x - gate.x, z - gate.z);
      if (d < PLAZA + 3) return d > PLAZA ? '#5f5a70' : Math.floor(d / 3.2) % 2 ? '#8d8798' : '#7b7589';
      if (z < SEA + 7) return '#8b8478';
      if (Math.abs(x - main) < 5 && z > -20) return '#8a8290';
      const s = Math.hypot(x - start.x, z - start.z);
      if (s < 13) return '#978e98';
      if (z > 4 && wob(x * 2.1, z * 2.1, ph + 3) > 0.12) return '#4c6b58';
      return wob(x * 1.7, z * 1.7, ph) > 0 ? '#706b80' : '#686479';
    },
    water: [{ x: 0, z: SEA - 131, w: 620, d: 260, y: WATER }, { x: cx, z: (SEA - 1 + cz + 4) / 2, w: 8, d: cz + 5 - SEA, y: WATER }, { x: (cx + side * 4 + side * (HALF - 2)) / 2, z: cz, w: HALF - 2 - Math.abs(cx) - 4, d: 8, y: WATER }],
  };
}
