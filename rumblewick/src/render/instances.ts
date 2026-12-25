import * as THREE from 'three';
import { flatMaterial } from './material';

/** Growing-free instanced batch rebuilt each frame: begin(), add() many times, end(). */
export class Batch {
  readonly mesh: THREE.InstancedMesh;
  private m: Float32Array; private a: Float32Array; private attr: THREE.InstancedBufferAttribute;
  n = 0;
  constructor(geo: THREE.BufferGeometry, readonly cap: number, anim = 'none', mat?: THREE.Material) {
    const g = geo.clone();
    this.a = new Float32Array(cap * 4);
    this.attr = new THREE.InstancedBufferAttribute(this.a, 4); this.attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aInst', this.attr);
    this.mesh = new THREE.InstancedMesh(g, mat ?? flatMaterial(anim, { instanced: true }), cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.m = this.mesh.instanceMatrix.array as Float32Array;
  }
  begin() { this.n = 0; }
  /** Yaw rotation with separate horizontal and vertical scale. */
  add(x: number, y: number, z: number, yaw: number, s: number, sy = s, a0 = 0, a1 = 0, a2 = 0, a3 = 0) {
    if (this.n >= this.cap) return;
    const m = this.m, o = this.n * 16, c = Math.cos(yaw), n = Math.sin(yaw), q = this.n * 4;
    m[o] = c * s; m[o + 1] = 0; m[o + 2] = -n * s; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = n * s; m[o + 9] = 0; m[o + 10] = c * s; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    this.a[q] = a0; this.a[q + 1] = a1; this.a[q + 2] = a2; this.a[q + 3] = a3;
    this.n++;
  }
  addMatrix(mt: THREE.Matrix4, a0 = 0, a1 = 0, a2 = 0, a3 = 0) {
    if (this.n >= this.cap) return;
    mt.toArray(this.m, this.n * 16);
    const q = this.n * 4; this.a[q] = a0; this.a[q + 1] = a1; this.a[q + 2] = a2; this.a[q + 3] = a3;
    this.n++;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    const im = this.mesh.instanceMatrix;
    im.clearUpdateRanges(); im.addUpdateRange(0, this.n * 16); im.needsUpdate = true;
    this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, this.n * 4); this.attr.needsUpdate = true;
  }
}
