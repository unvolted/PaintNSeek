import * as THREE from 'three';
import type { Run } from '../sim/run';
import { ENEMIES } from '../data/enemies';
import { E } from '../sim/events';
import { Foe, Shot, Tele, Zone } from '../sim/pools';
import { beePos, swingAngle, weaponCount } from '../sim/weapons';
import { WEAPON_FX } from '../data/weapons';
import { MOVE } from '../data/movement';
import { ANIM, shared } from './material';
import { Batch } from './instances';
import { Beams, Decals, Numbers, Particles } from './fx';
import { BossView } from './bossView';
import { HeroView } from './heroView';
import { LevelView } from './levelView';
import type { Models } from './models';
import type { CameraRig } from './camera';
import { lerp } from '../core/math';

const C = (h: string) => new THREE.Color(h);
const COL = {
  shadow: C('#05070c'), danger: C('#ff4326'), dangerHot: C('#ffb02e'), soap: C('#a8efe6'), jam: C('#c22a52'), ember: C('#ff7a2b'), xp: C('#6fe3c4'), xpBig: C('#ffd257'), coin: C('#ffc93d'),
  spark: C('#cfc2ff'), smoke: C('#8b8794'), dust: C('#b7a890'), white: C('#fff6e0'), gold: C('#ffcf4d'), fog: C('#ffe0b0'), heal: C('#8df08a'), blood: C('#ff5a4a'), water: C('#a5e3ee'), ink: C('#26202e'), moon: C('#a9c7ff'), arena: C('#ffb347'),
};
interface Ring { shape: number; x: number; y: number; z: number; r0: number; r1: number; t: number; life: number; c: THREE.Color; yaw: number; half: number; a: number }

export interface FxOptions { flashes: boolean; numbers: boolean; shadows: boolean }

/** Draws one run. Reads the simulation, never changes it. */
export class RunView {
  readonly level: LevelView; readonly hero: HeroView; readonly numbers = new Numbers(); readonly particles = new Particles(); readonly beams = new Beams();
  private decals = new Decals(); private group = new THREE.Group();
  private foesB: Batch[]; private shotsB: Batch[]; private foeB: Batch[]; private lootB: Batch[];
  private crown: Batch; private bee: Batch; private anchor: Batch; private kite: Batch;
  private chest: Batch; private chestOpen: Batch; private shrine: Record<string, Batch>; private urn: Batch; private gate: Batch; private gateGlow: Batch;
  private boss: BossView | null = null;
  private rings: Ring[] = []; private arenaMat: THREE.ShaderMaterial; private arenaMesh: THREE.Mesh;
  private t = 0; private col = new THREE.Color(); private v0 = new THREE.Vector3(); private v1 = new THREE.Vector3(); private mt = new THREE.Matrix4(); private eu = new THREE.Euler(); private qu = new THREE.Quaternion(); private one = new THREE.Vector3(1, 1, 1);
  private trailT = 0;

  constructor(readonly run: Run, private models: Models, private scene: THREE.Scene, private rig: CameraRig, private opt: FxOptions) {
    this.level = new LevelView(run.def, models, scene, opt.shadows);
    this.hero = new HeroView(models, run.hero.id);
    const g = this.group, B = (n: string, cap: number, anim = 'none') => { const b = new Batch(models.geo(n), cap, anim); g.add(b.mesh); return b; };
    this.foesB = ENEMIES.slice(0, 6).map((e) => B(e.id, 620, e.id in ANIM ? e.id : 'none'));
    this.crown = B('crown', 80, 'spin');
    this.shotsB = [B('letter', 500), B('ladle', 80), B('brick', 80)];
    this.foeB = [B('wax', 200), B('gear', 60), B('note', 120)];
    this.lootB = [B('gem', 500, 'spin'), B('gem_big', 120, 'spin'), B('gem_huge', 60, 'spin'), B('coin', 300, 'spin'), B('tea', 30, 'spin'), B('magnet', 12, 'spin')];
    this.bee = B('bee', 60, 'bee'); this.anchor = B('anchor', 8); this.kite = B('kite', 1);
    this.chest = B('chest', 60); this.chestOpen = B('chest_open', 60); this.urn = B('urn', 160);
    this.shrine = Object.fromEntries([...new Set(run.shrines.map((s) => s.id))].map((id) => [id, B('shrine_' + id, 12)]));
    this.gate = B('gate', 1); this.gateGlow = B('gate_glow', 1, 'none');
    g.add(this.decals.mesh, this.particles.mesh, this.beams.batch.mesh, this.numbers.mesh, this.hero.root);
    this.arenaMat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: COL.arena }, k: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float t, k; uniform vec3 c; varying vec2 u; void main(){ float a = u.x * 60.; float w = .5 + .5 * sin(a + sin(u.y * 7. - t * 1.4) * 1.6 + t * .6); float al = pow(1. - u.y, 2.2) * (.25 + .6 * smoothstep(.55, .75, w)); gl_FragColor = vec4(mix(c, vec3(1., .45, .3), u.y), al * k); #include <colorspace_fragment>\n }'.replace(' #include', '\n#include'),
    });
    const cyl = new THREE.CylinderGeometry(1, 1, 9, 64, 1, true); cyl.translate(0, 4.5, 0);
    this.arenaMesh = new THREE.Mesh(cyl, this.arenaMat); this.arenaMesh.visible = false; this.arenaMesh.renderOrder = 4; g.add(this.arenaMesh);
    scene.add(g);
    this.staticThings();
  }

  setFlashes(on: boolean) { this.opt.flashes = on; }
  /** Chests, shrines, urns and the gate change rarely, so they are rebuilt only on events. */
  staticThings() {
    const r = this.run;
    this.chest.begin(); this.chestOpen.begin(); for (const c of r.chests) (c.open ? this.chestOpen : this.chest).add(c.x, c.y, c.z, c.yaw, 1); this.chest.end(); this.chestOpen.end();
    this.urn.begin(); for (const u of r.urns) if (!u.broken) this.urn.add(u.x, u.y, u.z, u.yaw, 1); this.urn.end();
    for (const id in this.shrine) { const b = this.shrine[id]; b.begin(); for (const s of r.shrines) if (s.id === id) b.add(s.x, s.y, s.z, s.yaw, 1, 1, 0, 0, 0, s.used ? 0.6 : 0); b.end(); }
    this.gate.begin(); this.gate.add(r.gate.x, r.gate.y, r.gate.z, r.gate.yaw, 1); this.gate.end();
    this.gateGlow.begin(); if (r.gate.state === 'idle' && !r.endless) this.gateGlow.add(r.gate.x, r.gate.y, r.gate.z, r.gate.yaw, 1); this.gateGlow.end();
  }
  private ring(x: number, y: number, z: number, r0: number, r1: number, life: number, c: THREE.Color, a = 0.9, shape = 4, yaw = 0, half = 0.1) { if (this.rings.length < 90) this.rings.push({ shape, x, y, z, r0, r1, t: 0, life, c, yaw, half, a }); }

  /** Visual reactions to one simulation event. */
  event(t: E, x: number, y: number, z: number, a: number, b: number, c: number, e: number) {
    const P = this.particles, rig = this.rig;
    switch (t) {
      case E.Hit: this.numbers.add(x, y, z, a, b); if (b) P.burst(x, y, z, 4, 5, COL.gold, 0.1, 0.35); else if (Math.random() < 0.4) P.burst(x, y, z, 1, 3, COL.white, 0.08, 0.25); break;
      case E.Kill: { this.col.set(ENEMIES[a]?.color ?? '#fff'); P.burst(x, y, z, b ? 22 : 6, b ? 9 : 5.5, this.col, b ? 0.24 : 0.17, 0.6, 5); if (b) { this.ring(x, y - 0.5, z, 0.5, 5, 0.5, COL.gold); rig.shake(0.22); } break; }
      case E.Hurt: rig.shake(0.35 + Math.min(0.3, a / 60)); this.hero.hit(); P.burst(x, y, z, 8, 5, COL.blood, 0.12, 0.4); break;
      case E.Xp: P.burst(x, y, z, 1, 2, COL.xp, 0.1, 0.25); break;
      case E.Coin: P.burst(x, y, z, 2, 2.5, COL.coin, 0.08, 0.3); break;
      case E.Heal: this.numbers.add(x, y + 2, z, a, 2); P.burst(x, y + 1, z, 8, 2, COL.heal, 0.12, 0.7, 4, -2); break;
      case E.Magnet: this.ring(x, y + 0.2, z, 1, 26, 0.7, COL.xp); break;
      case E.LevelUp: this.ring(x, y + 0.15, z, 0.4, 6, 0.6, COL.gold); P.burst(x, y + 0.4, z, 24, 4, COL.gold, 0.13, 0.9, 8, 9); break;
      case E.Jump: P.burst(x, y + 0.1, z, a ? 9 : 5, 3, a ? COL.moon : COL.dust, 0.12, 0.35, 1); if (a) this.ring(x, y, z, 0.2, 1.6, 0.25, COL.moon); break;
      case E.Land: this.hero.land(a); if (a > 1) P.burst(x, y + 0.1, z, Math.min(18, 4 + a * 1.5), 3 + a * 0.3, COL.dust, 0.14, 0.45, 1.5); if (a > 4) rig.shake(Math.min(0.45, a * 0.035)); break;
      case E.Splash: P.burst(x, y + 0.7, z, 22, 4, COL.water, 0.16, 0.6, 7); break;
      case E.Bolt: this.beams.bolt(x, y, z, a, b, c, e ? 0.08 : 0.13); P.burst(a, b, c, 3, 4, COL.spark, 0.1, 0.25); break;
      case E.Blast: {
        const cl = b === 1 ? COL.ember : b === 2 ? COL.soap : b === 3 ? COL.moon : b === 4 ? COL.dust : COL.white;
        this.ring(x, y + 0.25, z, a * 0.25, a, 0.32, cl); this.ring(x, y + 0.2, z, a * 0.6, a, 0.2, cl, 0.35, 1);
        P.burst(x, y + 0.3, z, Math.min(22, 5 + a * 2.5), a * 2.2, cl, 0.2, 0.45, 4); if (b === 1) P.burst(x, y + 0.5, z, 5, 2, COL.smoke, 0.4, 0.8, 3, -1);
        if (b >= 3 || a > 5) rig.shake(Math.min(0.5, a * 0.045)); break;
      }
      case E.Cone: for (let i = 0; i < 3; i++) this.rings.push({ shape: 6, x, y: y - 0.35, z, r0: b * 0.15 * (3 - i), r1: b, t: -i * 0.07, life: 0.34, c: COL.fog, yaw: a, half: c, a: 0.85 }); for (let i = 0; i < 14; i++) { const q = a + (Math.random() - 0.5) * 2 * c; P.add(x, y, z, Math.sin(q) * b * 2.6, 1, Math.cos(q) * b * 2.6, 0.36, 0.16, COL.fog, 0); } break;
      case E.Pop: P.burst(x, y, z, 4, 3, a === Foe.Wax ? COL.dangerHot : COL.ink, 0.12, 0.3); break;
      case E.Chest: P.burst(x, y + 0.8, z, 30, 4, COL.gold, 0.16, 1, 9); this.ring(x, y + 0.2, z, 0.5, 4, 0.5, COL.gold); this.staticThings(); break;
      case E.Shrine: P.burst(x, y + 1, z, 26, 5, a ? COL.xp : COL.jam, 0.16, 0.9, 7); this.ring(x, y + 0.2, z, 0.5, 6, 0.6, a ? COL.xp : COL.jam); this.staticThings(); rig.shake(0.25); break;
      case E.Smash: P.burst(x, y + 0.5, z, 12, 5, COL.dust, 0.18, 0.6, 5); this.staticThings(); break;
      case E.Elite: this.ring(x, y + 0.2, z, 4, 0.4, 0.6, COL.gold); break;
      case E.BossWarn: this.boss?.dispose(); this.boss = new BossView(this.models, this.run.boss!.kind); this.group.add(this.boss.root); this.staticThings(); rig.shake(0.8); break;
      case E.BossHere: this.ring(x, y + 0.2, z, 2, 22, 0.8, COL.danger); rig.shake(0.7); break;
      case E.BossPhase: this.ring(x, y + 0.2, z, 2, 24, 0.9, COL.danger); P.burst(x, y + 3, z, 50, 12, COL.dangerHot, 0.3, 1.1, 9); rig.shake(1); break;
      case E.BossDead: this.boss?.die(); for (let i = 0; i < 4; i++) P.burst(x, y + 1 + i * 1.5, z, 40, 12, i % 2 ? COL.gold : COL.white, 0.32, 1.6, 12); this.ring(x, y + 0.2, z, 1, 40, 1.4, COL.gold); rig.shake(1); break;
      case E.Slam: if (a === Tele.Circle) { this.ring(x, y + 0.2, z, b * 0.4, b * 1.15, 0.3, COL.dangerHot); P.burst(x, y + 0.2, z, 14, b * 2.2, COL.dust, 0.22, 0.5, 5); rig.shake(0.28); } else if (a === Tele.Lane && e !== 3) { for (let i = 1; i < 10; i++) P.burst(x + Math.sin(c) * b * i * 0.1, y + 0.2, z + Math.cos(c) * b * i * 0.1, 2, 3, COL.dangerHot, 0.18, 0.35, 5); rig.shake(0.16); } else if (a === Tele.Sector) { this.rings.push({ shape: 6, x, y: y + 0.3, z, r0: 1, r1: b, t: 0, life: 0.25, c: COL.dangerHot, yaw: c, half: 0.95, a: 0.9 }); rig.shake(0.3); } break;
      case E.Beat: this.boss?.onBeat(); if (a === 9) this.ring(x, y + 0.6, z, 0.4, 3, 0.3, COL.gold); break;
      case E.Revive: this.ring(x, y + 0.2, z, 0.5, 14, 0.9, COL.moon); rig.shake(1); break;
      case E.Clock: this.ring(x, y + 0.2, z, 0.5, 20, 0.9, COL.moon); break;
      case E.Endless: this.boss?.die(); this.staticThings(); rig.shake(1); break;
      case E.Dead: this.hero.dead = true; P.burst(x, y + 1, z, 30, 5, COL.white, 0.18, 1, 6); break;
    }
  }

  update(a: number, dt: number) {
    const r = this.run, en = r.en, p = r.player, D = this.decals; this.t += dt; shared.uTime.value = this.t; shared.uFlash.value = this.opt.flashes ? 1 : 0.25;
    this.level.update(this.t);
    this.hero.update(p, a, dt, MOVE.runSpeed * r.stats.moveSpeed);
    const hx = this.hero.root.position.x, hy = this.hero.root.position.y, hz = this.hero.root.position.z;
    D.begin(this.t);
    const gy = r.q.floorAt(hx, hz, hy, 0.6), sh = Math.max(0.35, 1 - (hy - gy) * 0.06);
    D.add(0, hx, gy + 0.06, hz, 0.75 * sh, 0.75 * sh, 0, COL.shadow, 0.6 * sh);

    // --- crowd
    const cam = this.rig.cam.position, fx = Math.sin(this.rig.yaw), fz = Math.cos(this.rig.yaw);
    for (const b of this.foesB) b.begin(); this.crown.begin();
    for (let i = 0; i < en.n; i++) {
      if (en.alive[i] !== 1) continue;
      const x = lerp(en.px[i], en.x[i], a), y = lerp(en.py[i], en.y[i], a), z = lerp(en.pz[i], en.z[i], a);
      const behind = (x - cam.x) * fx + (z - cam.z) * fz;
      if (behind < -4) continue; // behind the camera
      const k = Math.min(1, en.age[i] * 3.5), s = en.scale[i] * (0.3 + 0.7 * k), t = en.type[i];
      let d = (en.yaw[i] - en.pyaw[i]) % 6.2831853; if (d > Math.PI) d -= 6.2831853; else if (d < -Math.PI) d += 6.2831853;
      this.foesB[t].add(x, y, z, en.pyaw[i] + d * a, s, s, en.phase[i], en.act[i], Math.max(0, en.flash[i]) * 8, (en.elite[i] ? 1 : 0) + Math.min(0.95, en.slow[i]));
      if (en.elite[i]) this.crown.add(x, y + en.h[i] + 0.25, z, 0, 1.15, 1.15, i);
      const fl = ENEMIES[t].move === 'fly' ? r.q.floorAt(x, z, y, 0.5) : y;
      D.add(0, x, fl + 0.05, z, en.r[i] * 1.25, en.r[i] * 1.25, 0, COL.shadow, 0.5 * k);
      if (en.elite[i]) D.add(4, x, y + 0.08, z, en.r[i] * 2, en.r[i] * 2, 0, COL.gold, 0.75, 0.85, 0.12);
    }
    for (const b of this.foesB) b.end(); this.crown.end();

    this.weapons(hx, hy, hz);
    // --- projectiles
    const S = r.shots; for (const b of this.shotsB) b.begin();
    for (let i = 0; i < S.n; i++) {
      const x = lerp(S.px[i], S.x[i], a), y = lerp(S.py[i], S.y[i], a), z = lerp(S.pz[i], S.z[i], a), k = S.kind[i];
      this.eu.set(k === Shot.Brick ? S.spin[i] : k === Shot.Letter ? 0.25 : 0, S.spin[i], 0); this.qu.setFromEuler(this.eu);
      const s = k === Shot.Ladle ? S.r[i] * 1.15 : 1;
      this.shotsB[k].addMatrix(this.mt.compose(this.v0.set(x, y, z), this.qu, this.v1.setScalar(s)));
      if (k === Shot.Brick) D.add(4, S.x[i] + S.vx[i] * (S.life[i] - S.t[i]), r.q.floorAt(S.x[i], S.z[i], S.y[i], 0) + 0.08, S.z[i] + S.vz[i] * (S.life[i] - S.t[i]), S.r[i], S.r[i], 0, COL.ember, 0.35, 0.9, 0.08);
    }
    for (const b of this.shotsB) b.end();
    const F = r.foes; for (const b of this.foeB) b.begin();
    for (let i = 0; i < F.n; i++) {
      const x = lerp(F.px[i], F.x[i], a), y = lerp(F.py[i], F.y[i], a), z = lerp(F.pz[i], F.z[i], a), yaw = Math.atan2(F.vx[i], F.vz[i]);
      if (F.kind[i] === Foe.Gear) { this.eu.set(F.t[i] * 12, yaw, 0, 'YXZ'); this.qu.setFromEuler(this.eu); this.foeB[1].addMatrix(this.mt.compose(this.v0.set(x, y, z), this.qu, this.one)); }
      else this.foeB[F.kind[i]].add(x, y, z, yaw, 1 + Math.sin(this.t * 20 + i) * 0.1);
      D.add(0, x, r.q.floorAt(x, z, y, 0) + 0.06, z, 0.6, 0.6, 0, COL.danger, 0.55);
    }
    for (const b of this.foeB) b.end();
    // --- loot
    const L = r.loot; for (const b of this.lootB) b.begin();
    for (let i = 0; i < L.n; i++) this.lootB[L.kind[i]].add(lerp(L.px[i], L.x[i], a), lerp(L.py[i], L.y[i], a), lerp(L.pz[i], L.z[i], a), 0, 1, 1, i);
    for (const b of this.lootB) b.end();

    // --- ground shapes
    const Zs = r.zones;
    for (let i = 0; i < Zs.n; i++) { const k = Zs.kind[i], f = Math.min(1, Zs.life[i] * 2.5, (Zs.max[i] - Zs.life[i]) * 8), s = Zs.r[i] * (0.6 + 0.4 * f); D.add(5, Zs.x[i], Zs.y[i] + 0.07, Zs.z[i], s, s, 0, k === Zone.Soap ? COL.soap : k === Zone.Jam ? COL.jam : COL.ember, 0.6 * f, 0, i * 1.3); }
    const T = r.teles;
    for (let i = 0; i < T.n; i++) {
      const k = T.t[i] / T.dur[i], y = T.y[i] + 0.1, hot = k > 0.85 ? COL.dangerHot : COL.danger;
      if (T.shape[i] === Tele.Circle) D.add(1, T.x[i], y, T.z[i], T.r[i], T.r[i], 0, hot, 0.9, k, 0, T.inner[i] / T.r[i]);
      else if (T.shape[i] === Tele.Sector) D.add(2, T.x[i], y, T.z[i], T.r[i], T.r[i], T.yaw[i], hot, 0.9, k, T.w[i]);
      else if (T.shape[i] === Tele.Lane) D.add(3, T.x[i] + Math.sin(T.yaw[i]) * T.r[i] * 0.5, y, T.z[i] + Math.cos(T.yaw[i]) * T.r[i] * 0.5, T.w[i], T.r[i] * 0.5, T.yaw[i], hot, 0.9, k, T.r[i] * 0.16);
      else { const q = T.inner[i] + (T.r[i] - T.inner[i]) * k, R = q + T.w[i]; D.add(4, T.x[i], y + 0.1, T.z[i], R, R, 0, COL.dangerHot, 1, q / R, T.w[i] / R); D.add(4, T.x[i], y + 0.75, T.z[i], R, R, 0, COL.danger, 0.75, q / R, (T.w[i] * 0.6) / R); }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const q = this.rings[i]; q.t += dt; if (q.t < 0) continue;
      const k = q.t / q.life; if (k >= 1) { this.rings.splice(i, 1); continue; }
      const R = q.r0 + (q.r1 - q.r0) * (1 - (1 - k) * (1 - k)), al = q.a * (1 - k) * (this.opt.flashes ? 1 : 0.5);
      if (q.shape === 6) D.add(2, q.x, q.y, q.z, R, R, q.yaw, q.c, al * 0.8, 0, q.half); else if (q.shape === 1) D.add(1, q.x, q.y, q.z, R, R, 0, q.c, al, 1); else D.add(4, q.x, q.y, q.z, R, R, 0, q.c, al, 0.9, Math.max(0.08, 0.1));
    }
    if (r.arena.on) { this.arenaMesh.visible = true; this.arenaMesh.position.set(r.arena.x, r.arena.y - 0.3, r.arena.z); this.arenaMesh.scale.set(r.arena.r, 1, r.arena.r); this.arenaMat.uniforms.t.value = this.t; this.arenaMat.uniforms.k.value = Math.min(1, this.arenaMat.uniforms.k.value + dt * 1.5); }
    else if (this.arenaMesh.visible) { this.arenaMat.uniforms.k.value -= dt; if (this.arenaMat.uniforms.k.value <= 0) this.arenaMesh.visible = false; }
    D.end();

    if (this.boss && !this.boss.update(r, a, dt, this.t)) { this.boss.dispose(); this.boss = null; }
    // --- movement trails
    this.trailT -= dt;
    if (this.trailT <= 0 && p.grounded && p.speed > 5) {
      this.trailT = p.sliding ? 0.018 : 0.11;
      const w = p.skimming || p.inWater, s = p.sliding ? 1 : 0.5;
      this.particles.add(hx + (Math.random() - 0.5) * 0.5, hy + 0.12, hz + (Math.random() - 0.5) * 0.5, -p.vx * 0.12 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2 * s, -p.vz * 0.12 + (Math.random() - 0.5) * 2, 0.4, 0.13 * (0.7 + s * 0.6), w ? COL.water : p.sliding && p.speed > 18 ? COL.dangerHot : COL.dust, 9);
    }
    this.particles.update(dt); this.beams.update(dt); this.numbers.update(dt);
  }

  private bp = { x: 0, y: 0, z: 0, a: 0 };
  private weapons(hx: number, hy: number, hz: number) {
    const r = this.run;
    this.bee.begin(); this.anchor.begin(); this.kite.begin();
    for (const w of r.weapons) {
      if (w.def.id === 'bees') { const n = weaponCount(r, w), s = 0.9 * Math.sqrt(r.stats.area); for (let k = 0; k < n; k++) { beePos(r, w, k, n, this.bp); this.bee.add(hx + this.bp.x, hy + this.bp.y, hz + this.bp.z, this.bp.a, s, s, k); } }
      else if (w.def.id === 'anchor' && w.t > 0) {
        const c = weaponCount(r, w), n = c >= 2 ? Math.min(4, c) : 1, R = w.s.area * r.stats.area * 0.86, s = 0.9 + r.stats.area * 0.35;
        for (let k = 0; k < n; k++) {
          const q = swingAngle(w, k, n), ax = hx + Math.sin(q) * R, az = hz + Math.cos(q) * R;
          this.anchor.add(ax, hy + 0.85, az, q + (w.n & 1 ? 1.2 : -1.2), s);
          this.chain.push(hx, hy + 1, hz, ax, hy + 0.9, az);
          this.ring(hx, hy + 0.35, hz, R, R * 1.1, 0.1, COL.white, 0.12);
        }
      } else if (w.def.id === 'kite') { const s = Math.sin(this.t * 1.7) * 0.9, c = Math.cos(this.t * 1.1) * 0.7, kx = hx + s, ky = hy + WEAPON_FX.kiteHeight + c * 0.5, kz = hz + c; this.kite.add(kx, ky, kz, this.t * 0.4, 1); this.chain.push(hx, hy + 1.3, hz, kx, ky, kz); }
    }
    this.bee.end(); this.anchor.end(); this.kite.end();
    this.drawChains();
  }
  private chain: number[] = []; private chainB?: Batch;
  private drawChains() {
    if (!this.chainB) { this.chainB = new Batch(this.models.geo('link'), 120); this.group.add(this.chainB.mesh); }
    const B = this.chainB, c = this.chain; B.begin();
    for (let i = 0; i < c.length; i += 6) {
      const n = Math.min(24, Math.ceil(Math.hypot(c[i + 3] - c[i], c[i + 4] - c[i + 1], c[i + 5] - c[i + 2]) / 0.32));
      this.v0.set(c[i + 3] - c[i], c[i + 4] - c[i + 1], c[i + 5] - c[i + 2]).normalize(); this.qu.setFromUnitVectors(this.v1.set(0, 0, 1), this.v0);
      for (let k = 0; k < n; k++) { const f = k / n; B.addMatrix(this.mt.compose(this.v1.set(c[i] + (c[i + 3] - c[i]) * f, c[i + 1] + (c[i + 4] - c[i + 1]) * f - Math.sin(f * Math.PI) * 0.12, c[i + 2] + (c[i + 5] - c[i + 2]) * f), this.qu, this.one)); }
    }
    B.end(); c.length = 0;
  }
  dispose() {
    this.level.dispose(this.scene); this.hero.dispose(); this.boss?.dispose();
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); } });
    this.scene.remove(this.group);
  }
}
