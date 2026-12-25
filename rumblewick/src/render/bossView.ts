import * as THREE from 'three';
import type { Run } from '../sim/run';
import type { Models } from './models';
import { flatMaterial } from './material';
import { lerpAngle, smooth } from '../core/math';

/** Jointed boss animated in code. Node names come from the Blender scripts. */
export class BossView {
  readonly root = new THREE.Group();
  private n: Record<string, THREE.Object3D> = {}; private rest = new Map<THREE.Object3D, { p: THREE.Vector3; r: THREE.Euler }>();
  private legs: { hip: THREE.Object3D; knee: THREE.Object3D; phase: number; side: number }[] = [];
  private mat: THREE.MeshLambertMaterial; private walk = 0; private beat = 0; private lx = 0; private lz = 0; private flash = 0; private deathT = -1; private dir = new THREE.Vector3();
  constructor(models: Models, readonly kind: 'clock' | 'piano') {
    this.mat = flatMaterial();
    const { root } = models.rig(kind, this.mat);
    root.traverse((o) => { this.n[o.name] = o; this.rest.set(o, { p: o.position.clone(), r: o.rotation.clone() }); });
    for (let i = 0; i < 8; i++) { const hip = this.n['hip' + i], knee = this.n['knee' + i]; if (hip && knee) this.legs.push({ hip, knee, phase: ((i % 2) + (i >= 4 ? 1 : 0)) * Math.PI, side: i < 4 ? 1 : -1 }); }
    this.root.add(root);
  }
  onBeat() { this.beat = 1; }
  die() { this.deathT = 0; }
  private rot(name: string, x = 0, y = 0, z = 0) { const o = this.n[name]; if (!o) return; const r = this.rest.get(o)!.r; o.rotation.set(r.x + x, r.y + y, r.z + z); }
  private lift(name: string, y: number) { const o = this.n[name]; if (o) o.position.y = this.rest.get(o)!.p.y + y; }
  /** Returns false when the death animation is over. */
  update(run: Run, a: number, dt: number, t: number): boolean {
    const b = run.boss;
    if (b) {
      const en = run.en, i = b.i, L = (p: Float32Array, q: Float32Array) => p[i] + (q[i] - p[i]) * a;
      this.root.position.set(L(en.px, en.x), L(en.py, en.y), L(en.pz, en.z)); this.root.rotation.y = lerpAngle(en.pyaw[i], en.yaw[i], a);
      this.flash = en.flash[i] > 0 ? 1 : 0;
      this.walk += Math.hypot(this.root.position.x - this.lx, this.root.position.z - this.lz) * 1.5; this.lx = this.root.position.x; this.lz = this.root.position.z;
      const intro = b.shielded && b.phase === 1 ? smooth(b.actT / 2) : 1;
      this.root.scale.setScalar(0.2 + 0.8 * intro);
    } else if (this.deathT >= 0) {
      this.deathT += dt;
      const k = this.deathT / 2.6; if (k >= 1) return false;
      this.root.rotation.z = Math.sin(t * 40) * 0.05 * (1 - k) + smooth(k) * 0.9; this.root.scale.setScalar(1 - smooth(Math.max(0, k - 0.7) / 0.3)); this.root.position.y -= dt * 0.7 * k;
    }
    this.beat = Math.max(0, this.beat - dt * 4);
    this.mat.emissive.setRGB(this.flash * 0.45, this.flash * 0.4, this.flash * 0.3);
    const act = b?.act ?? 'roar', k = b ? b.actT : 0;
    if (this.kind === 'clock') {
      for (const l of this.legs) {
        const s = Math.sin(this.walk + l.phase), up = Math.max(0, Math.cos(this.walk + l.phase)), air = b && b.lift > 0.2 ? 0.5 : 0;
        const hr = this.rest.get(l.hip)!.r, kr = this.rest.get(l.knee)!.r;
        l.hip.rotation.set(hr.x, hr.y + s * 0.28, hr.z + (up * 0.28 + air) * l.side); l.knee.rotation.set(kr.x, kr.y, kr.z - (up * 0.22 - air * 0.7) * l.side);
      }
      this.rot('body', act === 'throw' ? -0.18 : Math.sin(t * 2.1) * 0.02, act === 'sweep' ? Math.sin(Math.min(1, k * 1.4) * Math.PI * 2) * 0.5 : act === 'hands' ? k * 2.4 : 0, Math.sin(t * 1.7) * 0.04);
      this.rot('pendulum', 0, 0, Math.sin(t * (b?.phase === 2 ? 7 : 4)) * (act === 'sweep' ? 1 : 0.4));
      const spin = act === 'hands' || act === 'chime' ? t * 9 : t * 0.8; this.rot('hand_long', 0, 0, -spin); this.rot('hand_short', 0, 0, -spin / 12);
      this.rot('hatL', 0, 0, act === 'roar' ? Math.sin(t * 24) * 0.2 : 0);
    } else {
      const op = act === 'roar' || act === 'notes' || act === 'chord' ? 0.5 : 0.18;
      this.rot('lid', 0, 0, op + this.beat * 0.22); this.lift('body', this.beat * 0.22 + (act === 'charge' ? Math.sin(t * 30) * 0.05 : 0)); this.rot('body', act === 'charge' ? 0.12 : 0, 0, Math.sin(this.walk) * 0.05);
      for (let i = 0; i < 4; i++) this.rot('leg' + i, Math.sin(this.walk * 1.3 + i * 2) * 0.4, 0, 0);
      for (let i = 0; i < 10; i++) { const on = Math.sin(t * 10 + i * 2.1) > (act === 'idle' || act === 'walk' ? 0.85 : 0.1); this.rot('key' + i, on ? 0.12 : 0); }
      this.rot('jaw', this.beat * 0.3 + (act === 'roar' ? 0.35 : 0));
    }
    return true;
  }
  /** Point above the boss for effects. */
  head(out = this.dir) { return out.copy(this.root.position).setY(this.root.position.y + (this.kind === 'clock' ? 6 : 3)); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); }
}
