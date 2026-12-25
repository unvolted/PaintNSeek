import { LevelDef, LevelQuery } from './level';

/** What the walk check assumes. The real hero jumps 2.4 m, so these limits leave a margin. */
export const REACH = { cell: 1, jump: 1.8, body: 1.8, slope: 1.2 };

export interface Node { x: number; y: number; z: number; ground: boolean }
/** Walk graph: every standing place on a 1 m grid, and which of them lie on a round trip from the start to the boss gate. */
export class Reach {
  nodes: Node[] = []; both: Uint8Array; private from: Uint8Array; private start: Int32Array; private n: number; private q: LevelQuery;
  constructor(readonly def: LevelDef) {
    const c = REACH.cell, n = (this.n = Math.floor((def.half * 2 - 4) / c)), q = (this.q = new LevelQuery(def));
    this.start = new Int32Array(n * n + 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = this.w(i), z = this.w(j), th = def.terrain.height(x, z);
      this.start[j * n + i] = this.nodes.length;
      for (const y of q.floors(x, z, REACH.body)) {
        const ground = y < th + 0.02;
        if (y < th - 0.05) continue;
        if (ground && Math.hypot(def.terrain.height(x + 0.5, z) - def.terrain.height(x - 0.5, z), def.terrain.height(x, z + 0.5) - def.terrain.height(x, z - 0.5)) > REACH.slope) continue;
        let ok = true;
        for (let k = 0; k < 4 && ok; k++) if (q.blockTop(x + (k & 1 ? 0.35 : -0.35), z + (k & 2 ? 0.35 : -0.35), y, REACH.body, REACH.jump) > -Infinity) ok = false;
        if (ok) this.nodes.push({ x, y, z, ground });
      }
    }
    this.start[n * n] = this.nodes.length;
    const N = this.nodes.length, a = this.at(def.spawn.x, def.spawn.z, def.spawn.y), g = this.at(def.gate.x, def.gate.z + 3, def.gate.y);
    this.from = this.flood(a, true); const back = this.flood(g, false);
    this.both = new Uint8Array(N); for (let i = 0; i < N; i++) this.both[i] = this.from[i] & back[i];
  }
  private w(i: number) { return -this.def.half + 2 + (i + 0.5) * REACH.cell; }
  /** Node closest to a point, or -1. */
  at(x: number, z: number, y: number): number {
    const i0 = Math.floor((x + this.def.half - 2) / REACH.cell), j0 = Math.floor((z + this.def.half - 2) / REACH.cell); let best = -1, bd = 4;
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
      for (let k = this.start[j * this.n + i]; k < this.start[j * this.n + i + 1]; k++) { const p = this.nodes[k], d = Math.hypot(p.x - x, p.z - z) + Math.abs(p.y - y) * 1.5; if (d < bd) { bd = d; best = k; } }
    }
    return best;
  }
  /** Can the hero go from one standing place to the next? */
  private step(a: Node, b: Node): boolean {
    const up = b.y - a.y;
    if (up > REACH.jump) return false;
    const hi = Math.max(a.y, b.y), q = this.q;
    // Thin walls can stand between two grid points.
    if (q.blockTop((a.x + b.x) / 2, (a.z + b.z) / 2, hi, REACH.body, up > 0 ? 0.6 : REACH.jump) > -Infinity) return false;
    if (up > 0.45 && q.blockTop(a.x, a.z, a.y + 0.05, up + REACH.body, 0) > -Infinity) return false;
    return up > -0.45 || q.blockTop(b.x, b.z, b.y + 0.05, hi - b.y + REACH.body, 0) === -Infinity;
  }
  private flood(s: number, forward: boolean): Uint8Array {
    const N = this.nodes.length, seen = new Uint8Array(N), n = this.n, stack = [s];
    if (s < 0) return seen;
    seen[s] = 1;
    while (stack.length) {
      const k = stack.pop()!, a = this.nodes[k], i = Math.floor(a.x + this.def.half - 2), j = Math.floor(a.z + this.def.half - 2);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const I = i + di, J = j + dj;
        if ((!di && !dj) || I < 0 || J < 0 || I >= n || J >= n) continue;
        for (let e = this.start[J * n + I]; e < this.start[J * n + I + 1]; e++) if (!seen[e] && (forward ? this.step(a, this.nodes[e]) : this.step(this.nodes[e], a))) { seen[e] = 1; stack.push(e); }
      }
    }
    return seen;
  }
  /** Fewest-steps route between two nodes, or null. */
  path(a: number, b: number): Node[] | null {
    if (a < 0 || b < 0) return null;
    const prev = new Int32Array(this.nodes.length).fill(-1), queue = [a], n = this.n; prev[a] = a;
    for (let h = 0; h < queue.length && prev[b] < 0; h++) {
      const k = queue[h], p = this.nodes[k], i = Math.floor(p.x + this.def.half - 2), j = Math.floor(p.z + this.def.half - 2);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= n || J >= n) continue;
        for (let e = this.start[J * n + I]; e < this.start[J * n + I + 1]; e++) if (prev[e] < 0 && this.step(p, this.nodes[e])) { prev[e] = k; queue.push(e); }
      }
    }
    if (prev[b] < 0) return null;
    const out: Node[] = []; for (let k = b; k !== a; k = prev[k]) out.push(this.nodes[k]);
    return out.reverse();
  }
  ok(x: number, z: number, y: number) { const k = this.at(x, z, y); return k >= 0 && !!this.both[k]; }
  /** Share of places the hero can get to but not leave towards the gate. */
  get traps() { let a = 0, b = 0; for (let i = 0; i < this.from.length; i++) { a += this.from[i]; b += this.both[i]; } return a ? 1 - b / a : 1; }
  /** Level spot with room around it. */
  open(p: Node, r = 1.3) {
    if (this.def.waterAt(p.x, p.z) > p.y) return false;
    for (let k = 0; k < 8; k++) { const x = p.x + Math.sin(k * 0.785) * r, z = p.z + Math.cos(k * 0.785) * r; if (Math.abs(this.q.floorAt(x, z, p.y, 0.4) - p.y) > 0.4 || this.q.blockTop(x, z, p.y, 2, 0.45) > -Infinity) return false; }
    return true;
  }
}
