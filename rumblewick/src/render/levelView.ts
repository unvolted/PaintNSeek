import * as THREE from 'three';
import type { LevelDef } from '../world/level';
import { complete, flatMaterial, shared } from './material';
import { solidGeometry } from './solidGeometry';
import type { Models } from './models';
import { Rng } from '../core/rng';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

interface Theme { top: string; mid: string; low: string; fog: string; near: number; far: number; sky: string; ground: string; amb: number; sun: string; sunK: number; rim: string; water: string }
export const THEMES: Record<LevelDef['theme'], Theme> = {
  test: { top: '#8fa0a8', mid: '#a9b6bb', low: '#b9c4c8', fog: '#a9b6bb', near: 60, far: 190, sky: '#ffffff', ground: '#6d7378', amb: 1.7, sun: '#ffffff', sunK: 2, rim: '#c4d2d8', water: '#5b7f8f' },
  harbor: { top: '#0b1430', mid: '#23406a', low: '#5b7f96', fog: '#2c4d70', near: 34, far: 150, sky: '#8fb4e0', ground: '#3d3450', amb: 1.55, sun: '#cfe0ff', sunK: 1.9, rim: '#8fc4e6', water: '#1d5668' },
  greenhouse: { top: '#0d1b2c', mid: '#1d4a4c', low: '#6fa07c', fog: '#235250', near: 34, far: 140, sky: '#9fd6c0', ground: '#33402f', amb: 1.6, sun: '#e2f0d8', sunK: 1.8, rim: '#a6e6c4', water: '#1f6f62' },
};

/** Static world: terrain, plain solids, instanced props, water, sky and the baked lamp map. */
export class LevelView {
  readonly group = new THREE.Group();
  private disposables: { dispose(): void }[] = [];
  private waterMat?: THREE.ShaderMaterial;
  constructor(readonly def: LevelDef, models: Models, scene: THREE.Scene, shadows: boolean) {
    const T = THEMES[def.theme], g = this.group;
    scene.add(g);
    scene.fog = new THREE.Fog(T.fog, T.near, T.far);
    shared.uRim.value.set(T.rim); shared.uHalf.value = def.half;
    this.sky(T, def);
    g.add(new THREE.HemisphereLight(T.sky, T.ground, T.amb));
    const sun = new THREE.DirectionalLight(T.sun, T.sunK), h = def.half * 1.08;
    sun.position.set(h * 0.55, h * 1.1, -h * 0.75); sun.castShadow = shadows;
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.09;
    Object.assign(sun.shadow.camera, { left: -h * 1.35, right: h * 1.35, top: h * 1.2, bottom: -h * 1.2, near: 1, far: h * 3.4 });
    g.add(sun);
    this.terrain(def); this.lampMap(def);

    const mat = flatMaterial(); this.disposables.push(mat);
    const raw = def.solids.filter((s) => s.c).map((s) => complete(solidGeometry(s), s.c));
    if (raw.length) { const m = new THREE.Mesh(mergeGeometries(raw), mat); m.castShadow = m.receiveShadow = true; g.add(m); this.disposables.push(m.geometry); raw.forEach((r) => r.dispose()); }

    const by = new Map<string, LevelDef['props']>();
    for (const p of def.props) { const l = by.get(p.m); if (l) l.push(p); else by.set(p.m, [p]); }
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), c = new THREE.Color();
    for (const [name, list] of by) for (const part of models.parts(name)) {
      const im = new THREE.InstancedMesh(part.geo, part.glass ? flatMaterial('none', { transparent: true, opacity: 0.42, side: THREE.DoubleSide }) : name.startsWith('soft_') ? this.sway() : mat, list.length);
      list.forEach((p, i) => {
        const s = p.sx ?? 1;
        im.setMatrixAt(i, mt.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromEuler(eu.set(-(p.pitch ?? 0), p.yaw, 0)), new THREE.Vector3(s, p.sy ?? s, p.sz ?? s)));
        im.setColorAt(i, c.set(p.tint ?? 0xffffff));
      });
      im.castShadow = !part.glass; im.receiveShadow = true; im.computeBoundingSphere();
      if (part.glass) im.renderOrder = 3;
      g.add(im); this.disposables.push(im);
    }
    this.water(def, T);
    g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  }
  private swayMat?: THREE.Material;
  private sway() { if (!this.swayMat) { this.swayMat = flatMaterial('sway'); this.disposables.push(this.swayMat); } return this.swayMat; }

  private terrain(def: LevelDef) {
    const { verts, idx } = def.terrain.mesh(), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const flat = g.toNonIndexed(); g.dispose();
    const p = flat.attributes.position.array as Float32Array, n = p.length / 9, col = new Float32Array(p.length), c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }, rng = new Rng(def.seed + 5);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
    for (let t = 0; t < n; t++) {
      const o = t * 9;
      a.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]); b.set(p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]); v.crossVectors(a, b).normalize();
      const x = (p[o] + p[o + 3] + p[o + 6]) / 3, y = (p[o + 1] + p[o + 4] + p[o + 7]) / 3, z = (p[o + 2] + p[o + 5] + p[o + 8]) / 3;
      c.set(def.groundColor(x, z, y, v.y)); c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, hsl.l * (0.93 + rng.next() * 0.14));
      for (let k = 0; k < 3; k++) c.toArray(col, o + k * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(col, 3)); flat.computeVertexNormals(); complete(flat);
    const mat = flatMaterial(), m = new THREE.Mesh(flat, mat); m.receiveShadow = true; m.castShadow = true;
    this.group.add(m); this.disposables.push(flat, mat);
  }

  /** Bakes every lamp into one top-down texture: rgb = light, a = lamp ground height / 40. */
  private lampMap(def: LevelDef) {
    const N = 512, d = new Float32Array(N * N * 4), px = (def.half * 2) / N, c = new THREE.Color('#ffb45a');
    for (const l of def.lamps) {
      const x0 = Math.floor((l.x - l.r + def.half) / px), x1 = Math.ceil((l.x + l.r + def.half) / px), z0 = Math.floor((l.z - l.r + def.half) / px), z1 = Math.ceil((l.z + l.r + def.half) / px);
      for (let z = Math.max(0, z0); z < Math.min(N, z1); z++) for (let x = Math.max(0, x0); x < Math.min(N, x1); x++) {
        const dx = (x + 0.5) * px - def.half - l.x, dz = (z + 0.5) * px - def.half - l.z, q = 1 - Math.hypot(dx, dz) / l.r;
        if (q <= 0) continue;
        const o = (z * N + x) * 4, k = q * q * l.k, old = d[o + 3] ;
        d[o] += c.r * k; d[o + 1] += c.g * k; d[o + 2] += c.b * k; d[o + 3] = old ? Math.max(old, (l.y + 5) / 40) : (l.y + 5) / 40;
      }
    }
    const b = new Uint8Array(N * N * 4);
    for (let i = 0; i < d.length; i++) b[i] = Math.min(255, d[i] * 255);
    const t = new THREE.DataTexture(b, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    shared.uLamp.value = t; this.disposables.push(t);
  }

  private water(def: LevelDef, T: Theme) {
    if (!def.water.length) return;
    const geos = def.water.map((w) => { const g = new THREE.PlaneGeometry(w.w, w.d); g.rotateX(-Math.PI / 2); g.translate(w.x, w.y, w.z); return g; });
    const mat = (this.waterMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: { value: 0 }, c: { value: new THREE.Color(T.water) }, h: { value: new THREE.Color(T.rim) } },
      vertexShader: `varying vec3 w; #include <fog_pars_vertex>
        void main(){ w = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
        }`.replace(/#include/g, '\n#include'),
      fragmentShader: `uniform float t; uniform vec3 c, h; varying vec3 w; #include <fog_pars_fragment>
        void main(){ float a = sin(w.x * .9 + t * .8 + sin(w.z * .7 + t * .5) * 1.4) * sin(w.z * 1.3 - t * .6 + sin(w.x * .6) * 1.2);
          float s = smoothstep(.84, .9, a) * .55 + smoothstep(.3, .36, a) * .1; gl_FragColor = vec4(mix(c, h, s), .86); #include <colorspace_fragment> #include <fog_fragment>
        }`.replace(/#include/g, '\n#include').replace(/> *(?=\n)/g, '>\n'),
    }));
    const m = new THREE.Mesh(mergeGeometries(geos), mat); m.renderOrder = 1; this.group.add(m); this.disposables.push(m.geometry, mat);
  }

  private sky(T: Theme, def: LevelDef) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(T.top) }, b: { value: new THREE.Color(T.mid) }, c: { value: new THREE.Color(T.low) }, m: { value: new THREE.Vector3(0.42, 0.5, -0.76).normalize() }, night: { value: def.theme === 'test' ? 0 : 1 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 a, b, c, m; uniform float night; varying vec3 d;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
        void main(){ vec3 n = normalize(d); vec3 k = mix(c, b, smoothstep(-.02, .22, n.y)); k = mix(k, a, smoothstep(.15, .75, n.y));
          vec3 g = floor(n * 90.); float s = step(.9965, h(g)) * smoothstep(.12, .4, n.y) * smoothstep(.5, .2, length(fract(n * 90.) - .5)); k += s * night * vec3(.9, .95, 1.);
          float r = acos(clamp(dot(n, m), -1., 1.)); vec3 u = normalize(cross(vec3(0., 1., 0.), m)), v = cross(m, u); vec2 q = vec2(dot(n, u), dot(n, v)) / .115;
          float disc = smoothstep(1.02, .98, r / .115); float cr = smoothstep(.27, .23, length(q - vec2(.35, .25))) + smoothstep(.19, .15, length(q - vec2(-.3, -.35))) + smoothstep(.13, .1, length(q - vec2(-.42, .32))) + smoothstep(.1, .07, length(q - vec2(.1, -.62)));
          vec3 moon = mix(vec3(1., .95, .8), vec3(.86, .78, .64), clamp(cr, 0., 1.)); k = mix(k, moon, disc * night); k += night * vec3(.55, .6, .6) * exp(-r * 7.) * .55 * (1. - disc);
          gl_FragColor = vec4(k, 1.);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), mat); m.frustumCulled = false; m.renderOrder = -10;
    this.group.add(m); this.disposables.push(m.geometry, mat);
  }
  update(t: number) { if (this.waterMat) this.waterMat.uniforms.t.value = t; }
  dispose(scene: THREE.Scene) { scene.remove(this.group); for (const d of this.disposables) d.dispose(); }
}
