import RAPIER from '@dimforge/rapier3d-compat';
import { Terrain } from './terrain';
import { Solid, Span, boundR, colliderFor, column } from './solids';

/** `pitch` tilts the local +z end upwards, in radians. */
export interface Prop { m: string; x: number; y: number; z: number; yaw: number; pitch?: number; sx?: number; sy?: number; sz?: number; tint?: number }
export interface Lamp { x: number; y: number; z: number; r: number; k: number }
export interface Spot { x: number; y: number; z: number; yaw: number }

/** Output of a map generator: pure data, no engine objects. */
export interface LevelDef {
  id: string;
  seed: number;
  half: number;
  terrain: Terrain;
  solids: Solid[];
  props: Prop[];
  /** Water surface height at a point, or -Infinity on dry land. */
  waterAt: (x: number, z: number) => number;
  spawn: Spot;
  chests: Spot[];
  shrines: Spot[];
  urns: Spot[];
  gate: Spot;
  plazaR: number;
  /** Ground colour (sRGB hex) at a point. */
  groundColor: (x: number, z: number, y: number, slope: number) => string;
  lamps: Lamp[];
  /** Flat water sheets to draw. */
  water: { x: number; z: number; w: number; d: number; y: number }[];
  /** Flat outline for the minimap: 0 ground, 1 raised, 2 water. */
  theme: 'test' | 'harbor' | 'greenhouse';
}

const BUCKET = 4;
const tmp: Span = { lo: 0, hi: 0 };

/** Fast vertical queries against the level, used by enemies, spawning and reachability. */
export class LevelQuery {
  private nb: number;
  private buckets: Int32Array[];
  constructor(readonly def: LevelDef) {
    this.nb = Math.ceil((def.half * 2) / BUCKET);
    const lists: number[][] = Array.from({ length: this.nb * this.nb }, () => []);
    def.solids.forEach((s, i) => {
      const r = boundR(s);
      const x0 = this.b(s.x - r), x1 = this.b(s.x + r), z0 = this.b(s.z - r), z1 = this.b(s.z + r);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) lists[z * this.nb + x].push(i);
    });
    this.buckets = lists.map((l) => Int32Array.from(l));
  }
  private b(v: number) { return Math.max(0, Math.min(this.nb - 1, Math.floor((v + this.def.half) / BUCKET))); }

  /** Highest walkable surface at or below y + step. */
  floorAt(x: number, z: number, y: number, step: number): number {
    let best = this.def.terrain.height(x, z);
    const list = this.buckets[this.b(z) * this.nb + this.b(x)], sol = this.def.solids;
    for (let i = 0; i < list.length; i++)
      if (column(sol[list[i]], x, z, tmp) && tmp.hi <= y + step && tmp.hi > best) best = tmp.hi;
    return best;
  }
  /** Top of the obstacle that blocks a body of height h standing at y, or -Infinity. */
  blockTop(x: number, z: number, y: number, h: number, step: number): number {
    let top = -Infinity;
    const t = this.def.terrain.height(x, z);
    if (t > y + step) top = t;
    const list = this.buckets[this.b(z) * this.nb + this.b(x)], sol = this.def.solids;
    for (let i = 0; i < list.length; i++)
      if (column(sol[list[i]], x, z, tmp) && tmp.hi > y + step && tmp.lo < y + h && tmp.hi > top) top = tmp.hi;
    return top;
  }
  /** Highest surface of the column. */
  topAt(x: number, z: number): number { return this.floorAt(x, z, 1e6, 0); }
  /** Every surface in the column with at least `head` metres of free space above it. */
  floors(x: number, z: number, head: number): number[] {
    const tops = [this.def.terrain.height(x, z)], spans: Span[] = [];
    for (const i of this.buckets[this.b(z) * this.nb + this.b(x)])
      if (column(this.def.solids[i], x, z, tmp)) { spans.push({ ...tmp }); tops.push(tmp.hi); }
    return tops.filter((t) => !spans.some((s) => s.lo < t + head && s.hi > t + 0.01)).sort((a, b) => a - b);
  }
}

/** Rapier world holding only static level geometry plus boundary walls. */
export function buildPhysics(def: LevelDef): RAPIER.World {
  const w = new RAPIER.World({ x: 0, y: 0, z: 0 });
  w.createCollider(def.terrain.collider());
  for (const s of def.solids) w.createCollider(colliderFor(s));
  const H = def.half - 1, T = 2;
  for (const [x, z, hx, hz] of [[H + T, 0, T, H + 4], [-H - T, 0, T, H + 4], [0, H + T, H + 4, T], [0, -H - T, H + 4, T]])
    w.createCollider(RAPIER.ColliderDesc.cuboid(hx, 60, hz).setTranslation(x, 20, z));
  w.step();
  return w;
}
