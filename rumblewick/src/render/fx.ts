import * as THREE from 'three';
import { Batch } from './instances';
import { complete } from './material';

const V = THREE.Vector3;

/** Flat shapes on the ground: telegraphs, puddles, rings and blob shadows, all in one draw call. */
export class Decals {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private m: Float32Array; private a: Float32Array; private c: Float32Array;
  private aa: THREE.InstancedBufferAttribute; private ca: THREE.InstancedBufferAttribute;
  constructor(readonly cap = 1500) {
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
    this.a = new Float32Array(cap * 4); this.c = new Float32Array(cap * 4);
    g.setAttribute('aA', (this.aa = new THREE.InstancedBufferAttribute(this.a, 4)));
    g.setAttribute('aC', (this.ca = new THREE.InstancedBufferAttribute(this.c, 4)));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `attribute vec4 aA; attribute vec4 aC; varying vec2 q; varying vec4 A; varying vec4 C;
        void main(){ q = position.xz; A = aA; C = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
      // A = (shape, progress, param, inner). q runs from -1 to 1, forward is +z.
      fragmentShader: `uniform float uTime; varying vec2 q; varying vec4 A; varying vec4 C;
        void main(){
          float r = length(q), al = 0.; int s = int(A.x + .5);
          if (s == 0) al = smoothstep(1., .35, r) ;                                                      // soft shadow
          else if (s == 1) { float ed = smoothstep(1., .985, r) * step(A.w, r); float rim = smoothstep(.93, .97, r) + (A.w > 0. ? smoothstep(A.w + .06, A.w + .02, r) : 0.); float f = step(r, max(A.w, mix(A.w, 1., A.y))); al = ed * max(rim, .22 + .38 * f); } // circle filling outward
          else if (s == 2) { float a = abs(atan(q.x, q.y)); float ed = step(r, 1.) * step(a, A.z); float rim = max(smoothstep(.95, .98, r), smoothstep(A.z - .05 / max(r, .1), A.z - .02 / max(r, .1), a)); float f = step(r, A.y); al = ed * max(rim * .95, .2 + .4 * f); } // sector
          else if (s == 3) { vec2 b = abs(q); float rim = max(smoothstep(.86, .93, b.x), smoothstep(.985, .995, b.y)); float f = step((q.y + 1.) * .5, A.y); float ch = step(.5, fract((q.y * A.z) - uTime * 1.6 + b.x * .6)); al = max(rim * .95, .18 + .34 * f + .1 * ch); } // lane
          else if (s == 4) { float d = abs(r - A.y); al = smoothstep(A.z, A.z * .4, d); }                 // ring at radius A.y, width A.z
          else if (s == 5) { float w = .9 + .06 * sin(atan(q.x, q.y) * 5. + A.z) + .03 * sin(atan(q.x, q.y) * 9. - A.z * 2.); float e = smoothstep(w, w - .05, r); float b = smoothstep(.12, .07, abs(length(q - vec2(.3, -.25)) - .16)) + smoothstep(.1, .05, abs(length(q + vec2(.35, -.2)) - .1)); al = e * (.55 + .35 * smoothstep(w - .16, w - .08, r) + .5 * b); } // puddle
          if (al * C.a < .01) discard;
          gl_FragColor = vec4(C.rgb, al * C.a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    this.m = this.mesh.instanceMatrix.array as Float32Array;
  }
  begin(t: number) { this.n = 0; (this.mesh.material as THREE.ShaderMaterial).uniforms.uTime.value = t; }
  add(shape: number, x: number, y: number, z: number, rx: number, rz: number, yaw: number, c: THREE.Color, alpha: number, prog = 0, p = 0, inner = 0) {
    if (this.n >= this.cap) return;
    const o = this.n * 16, q = this.n * 4, m = this.m, cs = Math.cos(yaw), sn = Math.sin(yaw);
    m[o] = cs * rx; m[o + 1] = 0; m[o + 2] = -sn * rx; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = sn * rz; m[o + 9] = 0; m[o + 10] = cs * rz; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    this.a[q] = shape; this.a[q + 1] = prog; this.a[q + 2] = p; this.a[q + 3] = inner;
    this.c[q] = c.r; this.c[q + 1] = c.g; this.c[q + 2] = c.b; this.c[q + 3] = alpha;
    this.n++;
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.aa.needsUpdate = this.ca.needsUpdate = true; }
}

/** Chunky particles: small spinning octahedra that shrink away. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private d: Float32Array; private mt = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new V(); private v = new V();
  constructor(readonly cap = 1100) {
    const g = new THREE.OctahedronGeometry(1, 0);
    const m = new THREE.MeshBasicMaterial(); // bits close to the lens shrink, so they never cover the view
    m.onBeforeCompile = (k) => { k.vertexShader = k.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position * smoothstep(1.5, 6., -(modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).z);'); };
    this.mesh = new THREE.InstancedMesh(g, m, cap);
    this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false;
    this.d = new Float32Array(cap * 11);
  }
  // record: x y z vx vy vz t life size gravity seed
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: THREE.Color, gravity = 14) {
    const i = this.n < this.cap ? this.n++ : (Math.random() * this.cap) | 0, o = i * 11, d = this.d;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 0; d[o + 7] = life; d[o + 8] = size; d[o + 9] = gravity; d[o + 10] = Math.random() * 9;
    this.mesh.setColorAt(i, color);
  }
  burst(x: number, y: number, z: number, n: number, speed: number, color: THREE.Color, size = 0.12, life = 0.5, up = 3, gravity = 14) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, s = speed * (0.35 + Math.random() * 0.75);
      this.add(x, y, z, Math.sin(a) * s, up * (0.3 + Math.random()), Math.cos(a) * s, life * (0.6 + Math.random() * 0.7), size * (0.6 + Math.random() * 0.8), color, gravity);
    }
  }
  update(dt: number) {
    const d = this.d, col = this.mesh.instanceColor!.array as Float32Array;
    for (let i = this.n - 1; i >= 0; i--) {
      const o = i * 11;
      if ((d[o + 6] += dt) >= d[o + 7]) {
        const l = --this.n;
        if (l !== i) { d.copyWithin(o, l * 11, l * 11 + 11); col.copyWithin(i * 3, l * 3, l * 3 + 3); }
        continue;
      }
      d[o + 4] -= d[o + 9] * dt;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
    }
    for (let i = 0; i < this.n; i++) {
      const o = i * 11, k = d[o + 6] / d[o + 7], s = d[o + 8] * (1 - k * k);
      this.e.set(d[o + 10] + d[o + 6] * 7, d[o + 10] * 2, d[o + 6] * 5);
      this.mt.compose(this.v.set(d[o], d[o + 1], d[o + 2]), this.q.setFromEuler(this.e), this.s.setScalar(s));
      this.mt.toArray(this.mesh.instanceMatrix.array as Float32Array, i * 16);
    }
    this.mesh.count = this.n; this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
  clear() { this.n = 0; }
}

/** Short-lived straight glowing segments: lightning and the anchor chain. */
export class Beams {
  readonly batch: Batch;
  private list: { a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; w: number }[] = [];
  private mt = new THREE.Matrix4(); private d = new V(); private up = new V(0, 1, 0); private x = new V(); private y = new V();
  constructor() {
    const g = complete(new THREE.BoxGeometry(1, 1, 1), '#b9a8ff', 1.4); g.translate(0, 0, 0.5);
    this.batch = new Batch(g, 500);
  }
  bolt(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w = 0.11) {
    if (this.list.length > 380) return;
    const n = 4, a = new V(x0, y0, z0), end = new V(x1, y1, z1), len = a.distanceTo(end);
    let p = a;
    for (let i = 1; i <= n; i++) {
      const q = new V().lerpVectors(a, end, i / n);
      if (i < n) q.add(new V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(len * 0.22));
      this.list.push({ a: p, b: q, t: 0, life: 0.16 + Math.random() * 0.08, w }); p = q;
    }
  }
  segment(a: THREE.Vector3, b: THREE.Vector3, w: number) {
    this.d.subVectors(b, a); const l = this.d.length(); if (l < 1e-3) return;
    this.d.multiplyScalar(1 / l); this.x.crossVectors(this.up, this.d); if (this.x.lengthSq() < 1e-4) this.x.set(1, 0, 0); this.x.normalize(); this.y.crossVectors(this.d, this.x);
    this.mt.makeBasis(this.x.clone().multiplyScalar(w), this.y.multiplyScalar(w), this.d.multiplyScalar(l)).setPosition(a);
    this.batch.addMatrix(this.mt);
  }
  update(dt: number) {
    this.batch.begin();
    this.list = this.list.filter((s) => (s.t += dt) < s.life);
    for (const s of this.list) this.segment(s.a, s.b, s.w * (1 - s.t / s.life));
    this.batch.end();
  }
  clear() { this.list.length = 0; }
}

/** Damage numbers: billboarded digits from a small canvas atlas. */
export class Numbers {
  readonly mesh: THREE.InstancedMesh;
  enabled = true;
  private list: { x: number; y: number; z: number; t: number; s: string; crit: number; dx: number }[] = [];
  private a: Float32Array; private c: Float32Array; private aa: THREE.InstancedBufferAttribute; private ca: THREE.InstancedBufferAttribute;
  private static CH = '0123456789.kmb+-';
  constructor(readonly cap = 900) {
    const S = 64, cv = document.createElement('canvas'); cv.width = S * 16; cv.height = 80;
    const x = cv.getContext('2d')!; x.font = '60px Caprasimo, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    [...Numbers.CH].forEach((ch, i) => { x.strokeStyle = '#000'; x.lineWidth = 13; x.strokeText(ch, i * S + 32, 42); x.fillStyle = '#fff'; x.fillText(ch, i * S + 32, 42); });
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const g = new THREE.PlaneGeometry(1, 1.25);
    this.a = new Float32Array(cap * 4); this.c = new Float32Array(cap * 4);
    g.setAttribute('aP', (this.aa = new THREE.InstancedBufferAttribute(this.a, 4)));
    g.setAttribute('aQ', (this.ca = new THREE.InstancedBufferAttribute(this.c, 4)));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: tex } },
      // aP = world position + glyph, aQ = x offset in glyphs, size, colour index, alpha
      vertexShader: `attribute vec4 aP; attribute vec4 aQ; varying vec2 u; varying vec2 k;
        void main(){ u = vec2((aP.w + uv.x) / 16., uv.y); k = aQ.zw; vec4 v = viewMatrix * vec4(aP.xyz, 1.); float s = aQ.y * max(1., -v.z * .055) * clamp(-v.z / 8. - .15, 0., 1.);
          v.xy += (position.xy + vec2(aQ.x * .62, 0.)) * s; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform sampler2D t; varying vec2 u; varying vec2 k;
        void main(){ vec4 c = texture2D(t, u); if (c.a < .1) discard; vec3 col = k.x > 1.5 ? vec3(.55, .95, .55) : k.x > .5 ? vec3(1., .72, .15) : vec3(1., .97, .9); gl_FragColor = vec4(c.rgb * col, c.a * k.y); }`,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
  }
  add(x: number, y: number, z: number, v: number, crit: number) {
    if (!this.enabled) return;
    if (this.list.length > 130) { if (!crit) return; this.list.shift(); }
    const s = crit === 2 ? '+' + Math.ceil(v) : v < 1000 ? String(Math.max(1, Math.round(v))) : v < 1e6 ? (v / 1000).toFixed(v < 1e4 ? 1 : 0) + 'k' : (v / 1e6).toFixed(1) + 'm';
    this.list.push({ x: x + (Math.random() - 0.5) * 0.7, y, z: z + (Math.random() - 0.5) * 0.7, t: 0, s, crit, dx: (Math.random() - 0.5) * 1.6 });
  }
  update(dt: number) {
    let n = 0;
    this.list = this.list.filter((e) => (e.t += dt) < (e.crit ? 0.85 : 0.6));
    for (const e of this.list) {
      const life = e.crit ? 0.85 : 0.6, k = e.t / life, pop = 1 + Math.max(0, 0.12 - e.t) * (e.crit ? 9 : 4), size = (e.crit ? 0.62 : 0.38) * pop;
      const y = e.y + 0.3 + (1 - (1 - k) * (1 - k)) * 1.3, x = e.x + e.dx * k;
      for (let i = 0; i < e.s.length && n < this.cap; i++, n++) {
        const o = n * 4, ch = Numbers.CH.indexOf(e.s[i]);
        this.a[o] = x; this.a[o + 1] = y; this.a[o + 2] = e.z; this.a[o + 3] = ch < 0 ? 0 : ch;
        this.c[o] = i - (e.s.length - 1) / 2; this.c[o + 1] = size; this.c[o + 2] = e.crit; this.c[o + 3] = k > 0.7 ? (1 - k) / 0.3 : 1;
      }
    }
    this.mesh.count = n; this.mesh.visible = n > 0; this.aa.needsUpdate = this.ca.needsUpdate = true;
  }
  clear() { this.list.length = 0; }
}
