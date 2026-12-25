import RAPIER from '@dimforge/rapier3d-compat';
import { clamp } from '../core/math';

/** Square height grid centred on the origin. Triangles split along the (0,0)-(1,1) diagonal. */
export class Terrain {
  readonly n: number; // vertices per side
  readonly h: Float32Array;
  constructor(readonly half: number, readonly cell: number, fn: (x: number, z: number) => number) {
    this.n = Math.round((half * 2) / cell) + 1;
    this.h = new Float32Array(this.n * this.n);
    for (let j = 0; j < this.n; j++)
      for (let i = 0; i < this.n; i++) this.h[j * this.n + i] = fn(-half + i * cell, -half + j * cell);
  }
  height(x: number, z: number): number {
    const m = this.n - 1.000001;
    const fx = clamp((x + this.half) / this.cell, 0, m), fz = clamp((z + this.half) / this.cell, 0, m);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * this.n + i;
    const a = this.h[o], b = this.h[o + 1], c = this.h[o + this.n], d = this.h[o + this.n + 1];
    return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  }
  mesh(): { verts: Float32Array; idx: Uint32Array } {
    const n = this.n, verts = new Float32Array(n * n * 3), idx = new Uint32Array((n - 1) * (n - 1) * 6);
    for (let j = 0, p = 0; j < n; j++)
      for (let i = 0; i < n; i++, p += 3) {
        verts[p] = -this.half + i * this.cell; verts[p + 1] = this.h[j * n + i]; verts[p + 2] = -this.half + j * this.cell;
      }
    for (let j = 0, p = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++, p += 6) {
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
        idx[p] = a; idx[p + 1] = d; idx[p + 2] = b; idx[p + 3] = a; idx[p + 4] = c; idx[p + 5] = d;
      }
    return { verts, idx };
  }
  collider(): RAPIER.ColliderDesc {
    const { verts, idx } = this.mesh();
    return RAPIER.ColliderDesc.trimesh(verts, idx, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
  }
}
