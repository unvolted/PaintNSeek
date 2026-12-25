import { Builder, LevelDef, SHAPES, rot, wob } from './builder';
import { Terrain } from './terrain';
import { Rng } from '../core/rng';
import { clamp, smooth } from '../core/math';

const HALF = 80, WALL = 75, PLAZA = 21, WATER = -0.5;
interface Deck { x: number; z: number; y: number; yaw: number }

/** Overgrown Greenhouse: beds and ponds below, a net of decks and glass bridges above. */
export function greenhouse(seed: number): LevelDef {
  const rng = new Rng(seed), ph = rng.range(0, 9), a0 = rng.range(0, 6.283);
  const gate = { x: Math.sin(a0) * 42, z: Math.cos(a0) * 42 }, start = { x: -Math.sin(a0) * 50, z: -Math.cos(a0) * 50 };
  const clearOf = (x: number, z: number, r: number) => Math.hypot(x - gate.x, z - gate.z) > PLAZA + r && Math.hypot(x - start.x, z - start.z) > 9 + r;
  const pick = (n: number, r: number, gap: number, lim: number) => { const o: { x: number; z: number }[] = []; for (let t = 0; t < 900 && o.length < n; t++) { const x = rng.range(-lim, lim), z = rng.range(-lim, lim); if (clearOf(x, z, r) && o.every((p) => Math.hypot(p.x - x, p.z - z) > gap)) o.push({ x, z }); } return o; };
  const ponds = pick(3, 13, 34, 56).map((p) => ({ ...p, r: rng.range(8, 11) })), mounds = pick(9, 9, 18, 62).map((p) => ({ ...p, r: rng.range(9, 14), h: rng.range(2.2, 4.4) }));
  const terrain = new Terrain(HALF, 2, (x, z) => {
    let h = 0.35 * (1 + wob(x, z, ph));
    for (const m of mounds) h += m.h * smooth(1 - Math.hypot(x - m.x, z - m.z) / m.r);
    const f = Math.min(1, smooth((Math.hypot(x - gate.x, z - gate.z) - PLAZA - 1) / 6), smooth((Math.hypot(x - start.x, z - start.z) - 7) / 6)); h *= f;
    for (const p of ponds) { const k = smooth((p.r - Math.hypot(x - p.x, z - p.z)) / 4 + 0.4); h = h * (1 - k) - 1.5 * k; }
    return h;
  });
  const b = new Builder(terrain, rng), T = (x: number, z: number) => terrain.height(x, z);
  b.take(gate.x, gate.z, PLAZA + 2.5); b.take(start.x, start.z, 9);

  // Hull
  for (let i = 0; i < 15; i++) for (let s = 0; s < 4; s++) { const p = rot((s * Math.PI) / 2, -70 + i * 10, -WALL); b.put('pane', p.x, p.z, (s * Math.PI) / 2, { y: -0.2 }); }
  for (let i = 0; i < 15; i++) for (let s = 0; s < 4; s++) { const p = rot((s * Math.PI) / 2, -75 + i * 10 + (i ? 0 : 0.01), -WALL); b.put('rib', p.x, p.z, (s * Math.PI) / 2 + (i ? 0 : 0.78), { y: -0.2 }); if (i % 3 === 1) b.put('ivy', p.x + rot((s * Math.PI) / 2, 3, 0.6).x, p.z + rot((s * Math.PI) / 2, 3, 0.6).z, (s * Math.PI) / 2, { y: 0.8 }); }

  // Decks and glass bridges
  const decks: Deck[] = pick(8, 7, 25, 58).map((p, i) => ({ ...p, y: T(p.x, p.z) + 4.4 + ((i * 5) % 8) * 0.55 + rng.range(0, 0.7), yaw: 0 }));
  const segs: number[][] = [], cross = (p: number[], q: number[]) => { const o = (a: number[], i: number, j: number, x: number, z: number) => (a[2] - a[0]) * (z - a[1]) - (a[3] - a[1]) * (x - a[0]) > 0 ? 1 : i + j ? -1 : -1; return o(p, 0, 0, q[0], q[1]) !== o(p, 0, 0, q[2], q[3]) && o(q, 0, 0, p[0], p[1]) !== o(q, 0, 0, p[2], p[3]); };
  const blocked = (x0: number, z0: number, x1: number, z1: number, skip: Deck[]) => { for (let k = 0; k <= 20; k++) { const x = x0 + ((x1 - x0) * k) / 20, z = z0 + ((z1 - z0) * k) / 20; if (Math.hypot(x - gate.x, z - gate.z) < PLAZA + 3 || Math.hypot(x - start.x, z - start.z) < 8 || Math.max(Math.abs(x), Math.abs(z)) > WALL - 4) return true; if (decks.some((d) => !skip.includes(d) && Math.hypot(d.x - x, d.z - z) < 6)) return true; } return segs.some((s) => cross(s, [x0, z0, x1, z1])); };
  const pairs = decks.flatMap((a, i) => decks.slice(i + 1).map((c, k) => ({ i, j: i + 1 + k, d: Math.hypot(a.x - c.x, a.z - c.z) }))).sort((a, c) => a.d - c.d), group = decks.map((_, i) => i), deg = decks.map(() => 0);
  let extra = 2;
  for (const p of pairs) {
    const a = decks[p.i], c = decks[p.j]; if (p.d > 56 || Math.abs(a.y - c.y) / p.d > 0.3 || deg[p.i] > 3 || deg[p.j] > 3) continue;
    const same = group[p.i] === group[p.j]; if (same && (!extra || p.d < 20)) continue;
    const dx = (c.x - a.x) / p.d, dz = (c.z - a.z) / p.d, s = [a.x + dx * 4.4, a.z + dz * 4.4, c.x - dx * 4.4, c.z - dz * 4.4];
    if (blocked(s[0], s[1], s[2], s[3], [a, c])) continue;
    b.walk('gbridge', [a.x + dx * 2.9, a.y - 0.01, a.z + dz * 2.9], [c.x - dx * 2.9, c.y - 0.01, c.z - dz * 2.9], 1.38, true); segs.push(s); deg[p.i]++; deg[p.j]++;
    if (same) extra--; else { const g = group[p.j]; group.forEach((v, k) => { if (v === g) group[k] = group[p.i]; }); }
  }
  decks.forEach((d) => { b.put('deck', d.x, d.z, 0, { y: d.y }); b.take(d.x, d.z, 4.2); b.lamps.push({ x: d.x, y: d.y - 5, z: d.z, r: 8, k: 0.35 }); });
  // Ground ramps: one per connected group, at least three in all
  const ramped = new Set<number>(); let ramps = 0;
  const ramp = (d: Deck) => { for (let t = 0; t < 24; t++) { const a = rng.range(0, 6.283), L = 9 + (d.y - T(d.x, d.z)) * 2.1, ex = d.x + Math.sin(a) * L, ez = d.z + Math.cos(a) * L; if (blocked(d.x + Math.sin(a) * 4.4, d.z + Math.cos(a) * 4.4, ex, ez, [d]) || !b.free(ex, ez, 1.5) || T(ex, ez) < -0.1) continue; b.walk('gbridge', [ex, T(ex, ez) + 0.03, ez], [d.x + Math.sin(a) * 2.9, d.y - 0.01, d.z + Math.cos(a) * 2.9], 1.38, true); segs.push([d.x + Math.sin(a) * 4.4, d.z + Math.cos(a) * 4.4, ex, ez]); b.take(ex, ez, 2.6); return true; } return false; };
  for (const i of rng.shuffle(decks.map((_, i) => i))) if ((!ramped.has(group[i]) || ramps < 4) && ramp(decks[i])) { ramped.add(group[i]); ramps++; }
  // Leaf stairs up to some decks
  let stairs = 0;
  for (const d of decks) {
    if (stairs > 3) break;
    for (let t = 0; t < 14; t++) {
      const a = rng.range(0, 6.283), bend = rng.range(-0.25, 0.25), n = Math.ceil((d.y - T(d.x, d.z)) / 1.5) - 1, pts: number[][] = []; let x = d.x + Math.sin(a) * 6.2, z = d.z + Math.cos(a) * 6.2, dir = a, y = d.y - 1.45, good = true;
      for (let k = 0; k < n; k++) { if (blocked(x, z, x, z, [d]) || !b.free(x, z, 2)) { good = false; break; } pts.push([x, y, z, dir]); dir += bend; x += Math.sin(dir) * 5.4; z += Math.cos(dir) * 5.4; y -= 1.5; }
      if (!good) continue;
      if (segs.some((s) => pts.some((p) => { const k = clamp(((p[0] - s[0]) * (s[2] - s[0]) + (p[2] - s[1]) * (s[3] - s[1])) / ((s[2] - s[0]) ** 2 + (s[3] - s[1]) ** 2), 0, 1); return Math.hypot(s[0] + (s[2] - s[0]) * k - p[0], s[1] + (s[3] - s[1]) * k - p[2]) < 4.2; }))) continue;
      for (const p of pts) { b.put('leafplat', p[0], p[2], p[3], { y: Math.max(p[1], T(p[0], p[2]) + 0.4) }); b.take(p[0], p[2], 1.2); }
      stairs++; break;
    }
  }
  // Giant stems with a spiral of leaves
  const S = SHAPES.stem, far = (x: number, z: number, r: number) => segs.every((s) => { const k = clamp(((x - s[0]) * (s[2] - s[0]) + (z - s[1]) * (s[3] - s[1])) / ((s[2] - s[0]) ** 2 + (s[3] - s[1]) ** 2), 0, 1); return Math.hypot(s[0] + (s[2] - s[0]) * k - x, s[1] + (s[3] - s[1]) * k - z) > r; });
  b.scatter(5, 62, 5.5, (x, z) => {
    const y = T(x, z), yaw = rng.range(0, 6.28); b.put('stem', x, z, yaw); b.solids.push({ k: 'cyl', x, z, r: S.r * 0.9, y0: y - 1, y1: y + S.h });
    for (let i = 0; i < S.leaves; i++) { const a = i * S.turn + yaw; b.solids.push({ k: 'cyl', x: x + Math.sin(a) * S.out, z: z + Math.cos(a) * S.out, r: S.leaf, y0: y + S.first + i * S.rise - 0.2, y1: y + S.first + i * S.rise }); }
    b.take(x, z, 6);
  }, (x, z) => far(x, z, 6.5) && T(x, z) > -0.1);
  // Watering cans, pots and mushroom steps
  const dry = (x: number, z: number) => T(x, z) > -0.1 && far(x, z, 3.5);
  b.scatter(2, 58, 6, (x, z) => { b.put('can', x, z, rng.range(0, 6.28)); b.take(x, z, 6.5); }, (x, z) => dry(x, z) && far(x, z, 9.5));
  b.scatter(8, 64, 6, (x, z) => {
    const a = rng.range(0, 6.28), q = (r: number, o: number) => [x + Math.sin(a + o) * r, z + Math.cos(a + o) * r] as const; let p = q(0, 0);
    b.put('pot_l', x, z, rng.range(0, 6)); b.put('soft_fern', x, z, 0, { y: T(x, z) + 3.45, s: 1.1, bare: true }); p = q(4.7, 0.2); b.put('pot_m', p[0], p[1]); if (rng.chance(0.7)) { p = q(4.9, 1.6); b.put('mushroom', p[0], p[1], 0, { s: 0.5 }); }
    b.take(x, z, 5.2);
  }, (x, z) => dry(x, z) && far(x, z, 7));
  b.scatter(7, 64, 4.5, (x, z) => { const a = rng.range(0, 6.28); [[0, 0.42], [2.6, 0.82], [6, 1.2]].forEach(([d, s], i) => { const px = x + Math.sin(a + i * 0.35) * d, pz = z + Math.cos(a + i * 0.35) * d; if (i < 2 || (b.free(px, pz, 2.6) && dry(px, pz))) { b.put('mushroom', px, pz, rng.range(0, 6), { s }); b.take(px, pz, 2.8 * s + 0.6); } }); }, dry);
  b.scatter(12, 66, 4.6, (x, z) => { const yaw = rng.pick([0, Math.PI / 2]) + rng.range(-0.1, 0.1), g = b.ground(x, z, 4, 1.5, yaw), y = g.hi - 0.35; b.put('planter', x, z, yaw, { y }); b.takeRect(x, z, 4.2, 1.7, yaw); for (let k = -1; k < 2; k++) { const p = rot(yaw, k * 2.4 + rng.range(-0.3, 0.3), 0); b.put(rng.pick(['soft_flower', 'soft_fern', 'soft_flower', 'pitcher']), x + p.x, z + p.z, rng.range(0, 6), { y: y + 1.1, s: rng.range(0.55, 0.8), bare: true }); } }, dry);
  b.scatter(7, 66, 2, (x, z) => { b.put('pitcher', x, z, rng.range(0, 6)); b.take(x, z, 1.6); }, dry);
  for (const p of ponds) for (let k = 0; k < 6; k++) { const a = k * 1.05 + ph, r = p.r * (k ? 0.62 : 0); b.put('lily', p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, rng.range(0, 6), { y: WATER + 0.06, s: k ? rng.range(0.75, 1) : 1.1 }); }
  // Light and undergrowth
  for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283 + 0.3; b.lamp('lantern', gate.x + Math.sin(a) * (PLAZA + 1.4), gate.z + Math.cos(a) * (PLAZA + 1.4), a + Math.PI, 11, 0.8); }
  for (const a of [0.8, 2.4, 3.9, 5.5]) b.lamp('lantern', start.x + Math.sin(a) * 8, start.z + Math.cos(a) * 8, a + Math.PI, 10, 0.8);
  b.scatter(30, 68, 1.2, (x, z) => b.lamp('lantern', x, z, rng.range(0, 6.28), 10, 0.75), dry);
  b.scatter(6, 66, 1.5, (x, z) => { b.put('bench', x, z, rng.range(0, 6.28)); b.take(x, z, 1.6); }, dry);
  const soil = (x: number, z: number) => T(x, z) > -0.05 && wob(x * 1.6, z * 1.6, ph) > -0.25;
  b.scatter(130, 72, 0.6, (x, z) => { b.put('soft_fern', x, z, rng.range(0, 6), { s: rng.range(0.5, 1.15) }); }, soil);
  b.scatter(260, 72, 0.3, (x, z) => { b.put('soft_grass', x, z, rng.range(0, 6), { s: rng.range(0.7, 1.4) }); }, soil);
  b.scatter(34, 70, 0.9, (x, z) => { b.put('soft_flower', x, z, rng.range(0, 6), { s: rng.range(0.7, 1.3) }); }, soil);

  const spot = (x: number, z: number, yaw: number) => ({ x, y: T(x, z), z, yaw });
  return {
    id: 'greenhouse', seed, half: HALF, terrain, solids: b.solids, props: b.props, lamps: b.lamps, theme: 'greenhouse',
    waterAt: (x, z) => (ponds.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 1.5) && T(x, z) < -0.2 ? WATER : -Infinity),
    spawn: spot(start.x, start.z, a0), chests: [], shrines: [], urns: b.urns, gate: spot(gate.x, gate.z, a0 + Math.PI), plazaR: PLAZA,
    groundColor: (x, z, y, slope) => {
      if (y < -0.25) return '#2c5a50';
      const d = Math.hypot(x - gate.x, z - gate.z);
      if (d < PLAZA + 2) return d > PLAZA - 0.5 ? '#5b5f52' : (Math.floor((x + 200) / 4) + Math.floor((z + 200) / 4)) % 2 ? '#a7a48f' : '#5e7a70';
      if (Math.hypot(x - start.x, z - start.z) < 9) return '#8e8b78';
      if (Math.max(Math.abs(x), Math.abs(z)) > 70) return '#7f7c70';
      if (slope < 0.8) return '#6a5140';
      const w = wob(x * 1.6, z * 1.6, ph);
      return w > 0.25 ? '#57773f' : w > -0.25 ? '#4b6b41' : '#6d5a48';
    },
    water: ponds.map((p) => ({ x: p.x, z: p.z, w: p.r * 2 + 2, d: p.r * 2 + 2, y: WATER })),
  };
}
