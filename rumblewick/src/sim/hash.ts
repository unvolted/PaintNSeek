/** Uniform grid rebuilt every tick with a counting sort. No allocation after construction. */
export class SpatialHash {
  private readonly w: number;
  private readonly start: Int32Array;
  private readonly items: Int32Array;
  private readonly cellOf: Int32Array;
  /** Result of the last query. */
  readonly out: Int32Array;
  constructor(private half: number, private cell: number, cap: number) {
    this.w = Math.ceil((half * 2) / cell) + 1;
    this.start = new Int32Array(this.w * this.w + 1);
    this.items = new Int32Array(cap); this.cellOf = new Int32Array(cap); this.out = new Int32Array(cap);
  }
  private c(v: number) { const i = ((v + this.half) / this.cell) | 0; return i < 0 ? 0 : i >= this.w ? this.w - 1 : i; }
  build(n: number, alive: Uint8Array, x: Float32Array, z: Float32Array) {
    const s = this.start, co = this.cellOf;
    s.fill(0);
    for (let i = 0; i < n; i++) if (alive[i] === 1) s[(co[i] = this.c(z[i]) * this.w + this.c(x[i]))]++;
    let sum = 0;
    for (let k = 0; k < s.length; k++) { sum += s[k]; s[k] = sum; }
    for (let i = n - 1; i >= 0; i--) if (alive[i] === 1) this.items[--s[co[i]]] = i;
  }
  /** Collects candidates whose cell overlaps the square around (x,z). Callers do the exact test. */
  query(x: number, z: number, r: number): number {
    const x0 = this.c(x - r), x1 = this.c(x + r), z0 = this.c(z - r), z1 = this.c(z + r);
    let n = 0;
    for (let k = z0; k <= z1; k++) {
      const a = this.start[k * this.w + x0], b = this.start[k * this.w + x1 + 1];
      for (let i = a; i < b; i++) this.out[n++] = this.items[i];
    }
    return n;
  }
}
