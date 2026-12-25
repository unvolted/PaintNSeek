import type { Lamp, LevelDef, Prop, Spot } from './level';
import type { Solid } from './solids';
import type { Terrain } from './terrain';
import { Rng } from '../core/rng';
import { clamp } from '../core/math';
import SHAPES from './shapes.json';

/** Collision pieces of a prop, in its own space with y0/y1 relative to its base. */
type Piece =
  | { k: 'box'; x: number; z: number; hx: number; hz: number; y0: number; y1: number }
  | { k: 'plank'; x: number; z: number; hx: number; hz: number; y0: number; y1: number; t: number }
  | { k: 'wedge'; x: number; z: number; hx: number; hz: number; y0: number; y1: number }
  | { k: 'gable'; x: number; z: number; hx: number; hz: number; y0: number; y1: number }
  | { k: 'cyl'; x: number; z: number; r: number; y0: number; y1: number };
const box = (x: number, z: number, hx: number, hz: number, y0: number, y1: number): Piece => ({ k: 'box', x, z, hx, hz, y0, y1 });
const cyl = (x: number, z: number, r: number, y0: number, y1: number): Piece => ({ k: 'cyl', x, z, r, y0, y1 });
const plank = (z: number, hx: number, hz: number, y0: number, y1: number, t = 0.35, x = 0): Piece => ({ k: 'plank', x, z, hx, hz, y0, y1, t });

function house(s: (typeof SHAPES)['house_s']): Piece[] {
  const [cx, cz, ch, top] = s.chimney;
  return [box(0, 0, s.hx, s.hz, -0.5, s.h), { k: 'gable', x: 0, z: 0, hx: s.hx + s.ox, hz: s.hz + s.oz, y0: s.h, y1: s.ridge }, box(cx, cz, ch, ch, s.h, top)];
}
function lighthouse(): Piece[] {
  const q = SHAPES.lighthouse, out: Piece[] = [cyl(0, 0, q.r, -1, q.h - 0.3), cyl(0, 0, q.r + 0.9, q.h - 0.3, q.h), cyl(0, 0, 1.25, q.h, q.h + 4)];
  return out;
}
const W = SHAPES.warehouse;
const PIECES: Record<string, Piece[]> = {
  house_s: house(SHAPES.house_s), house_m: house(SHAPES.house_m), house_l: house(SHAPES.house_l), lighthouse: lighthouse(),
  warehouse: [box(0, 0, W.hx, W.hz, -0.5, W.h)],
  lamp: [cyl(0, 0, 0.18, 0, 3.6)], lantern: [cyl(0, 0, 0.2, 0, 2.8)], signpost: [cyl(0, 0, 0.15, 0, 2.4)],
  crate: [box(0, 0, 0.6, 0.6, 0, 1.2)], barrel: [cyl(0, 0, 0.55, 0, 1.2)], bollard: [cyl(0, 0, 0.3, 0, 0.8)],
  boat: [box(0, 0.1, 1.0, 2.4, -0.3, 0.62)], crane: [box(0, 0, 1.3, 1.3, 0, 0.7), box(0, -0.4, 0.85, 0.9, 0.7, 3.93)],
  nets: [box(0, 0, 1.4, 0.12, 0, 2)], stall: [box(0, 0.4, 1.6, 0.65, 0, 1.05), plank(0, 1.7, 1.3, 2.5, 2.1, 0.15)],
  bridge: [plank(-4, 2.05, 2, 0, 1.1, 0.8), box(0, 0, 2.05, 2, 0.3, 1.1), plank(4, 2.05, 2, 1.1, 0, 0.8),
    ...[-2.05, 2.05].flatMap((x): Piece[] => [plank(-4, 0.18, 2, 0.62, 1.72, 1, x), box(x, 0, 0.18, 2, 0.4, 1.72), plank(4, 0.18, 2, 1.72, 0.62, 1, x)])],
  rail: [box(0, 0, 1, 0.08, 0, 0.9)], fountain: [cyl(0, 0, 2.4, 0, 0.55), cyl(0, 0, 0.8, 0.55, 3.7)], soft_tree: [cyl(0, 0, 0.25, 0, 2.4)],
  pot_l: [cyl(0, 0, 2.95, 0, 3.6)], pot_m: [cyl(0, 0, 1.87, 0, 2.0)], planter: [box(0, 0, 4, 1.5, 0, 1.13)],
  mushroom: [cyl(0, 0, 0.55, 0, 3.3), cyl(0, 0, 2.4, 3.3, 4)], pitcher: [cyl(0, 0.4, 0.75, 0, 3)], bench: [box(0, 0, 1.1, 0.4, 0, 0.58)],
  leafplat: [box(0, 0, 2.05, 2.7, -0.25, 0)], lily: [cyl(0, 0, 1.9, -0.25, 0.1)],
  can: [cyl(0, 0, 2.75, 0, 5), { k: 'plank', x: 0, z: 5.6, hx: 0.55, hz: 3.0, y0: 1.9, y1: 5.7, t: 1.1 }],
  deck: [box(0, 0, 3, 3, -0.25, 0), ...[-2.7, 2.7].flatMap((x) => [-2.7, 2.7].map((z) => cyl(x, z, 0.18, -9, -0.25)))],
  buoy: [cyl(0, 0, 0.7, -0.4, 1.4)], pane: [box(0, 0, 5, 0.45, -1, 24)],
};

export interface Zone { x: number; z: number; hx: number; hz: number; yaw: number }

/** Collects props, solids and lamps, and keeps track of occupied ground. */
export class Builder {
  props: Prop[] = []; solids: Solid[] = []; lamps: Lamp[] = []; urns: Spot[] = [];
  private taken: { x: number; z: number; r: number }[] = [];
  constructor(readonly t: Terrain, readonly rng: Rng) {}
  y(x: number, z: number) { return this.t.height(x, z); }

  /** Marks a disc as occupied. */
  take(x: number, z: number, r: number) { this.taken.push({ x, z, r }); }
  free(x: number, z: number, r: number) { for (const o of this.taken) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2) return false; return true; }
  takeRect(x: number, z: number, hx: number, hz: number, yaw: number) {
    const n = Math.max(1, Math.round(hx / hz)), r = Math.hypot(hx / n, hz), s = Math.sin(yaw), c = Math.cos(yaw);
    for (let i = 0; i < n; i++) { const o = ((i + 0.5) / n - 0.5) * 2 * hx; this.take(x + o * c, z - o * s, r); }
  }
  /** Lowest and highest ground under a rectangle. */
  ground(x: number, z: number, hx: number, hz: number, yaw: number) {
    let lo = 1e9, hi = -1e9; const s = Math.sin(yaw), c = Math.cos(yaw);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const a = (i / 2) * hx, b = (j / 2) * hz, h = this.y(x + a * c + b * s, z - a * s + b * c); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return { lo, hi };
  }
  /** Places a model together with its collision pieces. */
  put(m: string, x: number, z: number, yaw = 0, o: { y?: number; s?: number; tint?: number; bare?: boolean } = {}) {
    const y = o.y ?? this.y(x, z), s = o.s ?? 1, sn = Math.sin(yaw), cs = Math.cos(yaw);
    this.props.push({ m, x, y, z, yaw, sx: s, tint: o.tint });
    if (!o.bare) for (const p of PIECES[m] ?? []) {
      const at = { x: x + (p.x * cs + p.z * sn) * s, z: z + (-p.x * sn + p.z * cs) * s, y0: y + p.y0 * s, y1: y + p.y1 * s };
      if (p.k === 'cyl') this.solids.push({ k: 'cyl', ...at, r: p.r * s });
      else this.solids.push({ ...p, ...at, hx: p.hx * s, hz: p.hz * s, ...(p.k === 'plank' ? { t: p.t * s } : {}), yaw } as Solid);
    }
    return y;
  }
  /** Straight walkway between two points, built from 2 m segments of `m`. */
  walk(m: 'gangway' | 'gbridge', a: number[], b: number[], hx: number, rails = false) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), dy = b[1] - a[1], n = Math.max(1, Math.round(L / 2)), pitch = Math.atan2(dy, L);
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; this.props.push({ m, x: a[0] + dx * k, y: a[1] + dy * k, z: a[2] + dz * k, yaw, pitch, sx: 1, sy: 1, sz: Math.hypot(L, dy) / n / 2 }); }
    const mid = { x: a[0] + dx / 2, z: a[2] + dz / 2 };
    this.solids.push({ k: 'plank', ...mid, hx, hz: L / 2, y0: a[1], y1: b[1], t: 0.3, yaw });
    if (rails) for (const s of [-1, 1]) this.solids.push({ k: 'plank', x: mid.x + s * Math.cos(yaw) * (hx + 0.02), z: mid.z - s * Math.sin(yaw) * (hx + 0.02), hx: 0.06, hz: Math.max(1, L / 2 - 0.9), y0: a[1] + 0.72, y1: b[1] + 0.72, t: 0.7, yaw });
  }
  lamp(m: 'lamp' | 'lantern', x: number, z: number, yaw: number, r = 10, k = 1.0) {
    const y = this.put(m, x, z, yaw); this.lamps.push({ x: x + Math.sin(yaw) * 0.6, y, z: z + Math.cos(yaw) * 0.6, r, k }); this.take(x, z, 0.5);
  }
  urn(x: number, z: number, y = this.y(x, z)) { this.urns.push({ x, y, z, yaw: this.rng.range(0, 6.28) }); }
  scatter(n: number, half: number, r: number, f: (x: number, z: number) => void, ok: (x: number, z: number) => boolean = () => true) {
    for (let t = 0, k = 0; t < n * 8 && k < n; t++) { const x = this.rng.range(-half, half), z = this.rng.range(-half, half); if (ok(x, z) && this.free(x, z, r)) { f(x, z); k++; } }
  }
}
export const rot = (yaw: number, x: number, z: number) => ({ x: x * Math.cos(yaw) + z * Math.sin(yaw), z: -x * Math.sin(yaw) + z * Math.cos(yaw) });
/** Cheap smooth noise in about -1..1. */
export const wob = (x: number, z: number, p: number) => (Math.sin(x * 0.071 + p) * Math.cos(z * 0.083 - p * 1.7) + 0.6 * Math.sin(x * 0.13 - z * 0.11 + p * 2.3)) / 1.6;
export { SHAPES, clamp };
export type { LevelDef, Spot };
