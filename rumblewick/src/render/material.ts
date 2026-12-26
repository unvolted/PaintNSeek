import * as THREE from 'three';

/**
 * One flat-colour material for everything. Adds to Lambert shading:
 *  - aGlow: self-lit parts (windows, flames)
 *  - a top-down lamp map, so street lamps warm whatever stands below them
 *  - a rim light that keeps silhouettes readable at night
 *  - optional per-instance animation, hit flash and elite tint
 */
export const shared = {
  uTime: { value: 0 },
  uLamp: { value: null as THREE.Texture | null },
  uHalf: { value: 80 },
  uRim: { value: new THREE.Color('#7fb6c9') },
  uFlash: { value: 1 },
};
{ // neutral lamp map until a level provides one
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; shared.uLamp.value = t;
}

/** Vertex animation bodies. Inputs: p (position), ph (phase), ac (action 0..1), part. */
export const ANIM: Record<string, string> = {
  none: '',
  teapot: `float k = max(0., sin(ph)); float sq = 1. - .28 * (1. - smoothstep(0., .35, k)) ;
    p.y *= sq; p.xz *= 1. + (1. - sq) * .55; p.y += k * .55;
    if (part > .5) p.y += k * .22; p.xy = rot(p.xy, sin(ph * .5) * .1);`,
  slipper: `float k = max(0., sin(ph)); p.y += k * .5; if (part > .5) p.yz = rot(p.yz - vec2(.1, -.3), -.9 * (1. - k)) + vec2(.1, -.3); p.yz = rot(p.yz, .35 * cos(ph));`,
  coatrack: `float t = p.y / 2.7; p.xz = rot(p.xz, sin(ph) * .55 * t); p.x += sin(ph) * .22 * t * t * 2.7; p.z += .3 * t * t * (1. + cos(ph * 2.)); p.y += abs(sin(ph)) * .1; if (part > .5) p.yz = rot(p.yz - vec2(2.2, 0.), sin(ph * 2.) * .3) + vec2(2.2, 0.);`,
  umbrella: `float o = .82 + .2 * sin(ph * 2.); if (part > .5) { float r = length(p.xz); p.xz *= o; p.y -= r * r * (o - .82) * .5; } p.xz = rot(p.xz, ph * .9); p.yz = rot(p.yz, .28);`,
  wardrobe: `float d = ac * 1.9; if (part > 1.5) p.xz = rot(p.xz - vec2(.92, .5), -d) + vec2(.92, .5); else if (part > .5) p.xz = rot(p.xz - vec2(-.92, .5), d) + vec2(-.92, .5);
    float s = sin(ph); p.xy = rot(p.xy - vec2(sign(s) * .8, 0.), -s * .09) + vec2(sign(s) * .8, 0.);`,
  candlestick: `float b = abs(sin(ph)); if (part > .5) { float f = 1. + .12 * sin(uTime * 23. + ph) + ac * .9; p.xz *= f; p.y = 1.42 + (p.y - 1.42) * (f + .1 * sin(uTime * 31.)); }
    p.y += b * .16; float t = p.y / 1.7; p.z -= ac * .4 * t; p.x += sin(ph) * .1 * t;`,
  spin: `p.xz = rot(p.xz, uTime * 2.4 + ph); p.y += sin(uTime * 3. + ph) * .08;`,
  sway: `float t = max(0., p.y) * .02; p.x += sin(uTime * 1.1 + ph) * t * p.y * .12; p.z += cos(uTime * .9 + ph) * t * p.y * .08;`,
  bee: `if (part > .5) p.y += abs(p.x) * sin(uTime * 70. + ph) * .8;`,
};

export function flatMaterial(anim = 'none', opts: { instanced?: boolean; transparent?: boolean; opacity?: number; side?: THREE.Side } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide, depthWrite: !opts.transparent });
  const inst = !!opts.instanced, body = ANIM[anim];
  m.customProgramCacheKey = () => `flat-${anim}-${inst}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aGlow; attribute float aPart; ${inst ? 'attribute vec4 aInst;' : ''}
uniform float uTime; varying float vGlow; varying vec3 vWorld; varying vec3 vFx;
vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }`)
      .replace('#include <begin_vertex>', `vec3 p = position; float part = aPart; vGlow = aGlow;
${inst ? 'float ph = aInst.x, ac = aInst.y; vFx = vec3(aInst.z, floor(aInst.w), fract(aInst.w));' : 'float ph = 0., ac = 0.; vFx = vec3(0.);'}
${body}
vec3 transformed = p;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 wp = vec4(transformed, 1.);
#ifdef USE_INSTANCING
 wp = instanceMatrix * wp;
#endif
vWorld = (modelMatrix * wp).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uLamp; uniform float uHalf, uFlash, uTime; uniform vec3 uRim; varying float vGlow; varying vec3 vWorld; varying vec3 vFx;`)
      .replace('#include <opaque_fragment>', `
${inst ? `{ // whatever stands right in front of the lens dissolves, so the hero stays visible
  vec2 g = mod(floor(gl_FragCoord.xy), 4.); float d = mod(g.x * 5. + g.y * 7. + floor(g.y * .5) * 2., 16.) / 16.;
  if (smoothstep(2.6, 5.4, length(vViewPosition)) <= d) discard;
}` : ''}
vec4 lamp = texture2D(uLamp, vWorld.xz / (2. * uHalf) + .5);
float lift = clamp(1. - abs(vWorld.y - lamp.a * 40. + 5. - 1.) / 9., 0., 1.);
outgoingLight += diffuseColor.rgb * lamp.rgb * lift * 2.4;
vec3 nv = normalize(vNormal), ev = normalize(vViewPosition);
float rim = pow(1. - clamp(dot(nv, ev), 0., 1.), 3.);
outgoingLight += uRim * rim * .28 * (diffuseColor.rgb + .15);
if (vFx.y > .5) { // elites: dark body, burning gold edge
  outgoingLight = outgoingLight * vec3(.75, .5, .9) + vec3(1., .68, .16) * (rim * 1.7 + .1 + .06 * sin(uTime * 6.));
}
outgoingLight = mix(outgoingLight, vec3(.35, .85, .95) * dot(outgoingLight, vec3(.6)) + vec3(0., .06, .08), vFx.z * .8);
outgoingLight += diffuseColor.rgb * vGlow * 1.5;
outgoingLight = mix(outgoingLight, vec3(1., .96, .86), clamp(vFx.x, 0., 1.) * .85 * uFlash);
#include <opaque_fragment>`);
  };
  return m;
}

/** Makes sure a geometry carries every attribute the material reads. */
export function complete(g: THREE.BufferGeometry, color?: THREE.ColorRepresentation, glow = 0) {
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.color) {
    const c = new THREE.Color(color ?? '#ffffff'), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  if (!g.attributes.aGlow) g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  if (!g.attributes.aPart) g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}
