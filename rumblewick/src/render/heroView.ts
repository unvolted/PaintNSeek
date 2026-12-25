import * as THREE from 'three';
import type { Player } from '../sim/player';
import type { Models } from './models';
import { flatMaterial } from './material';
import { damp, lerpAngle } from '../core/math';

/** Animated hero. Clips: idle, run, jump, slide, hit, death. */
export class HeroView {
  readonly root = new THREE.Group();
  private tilt = new THREE.Group();
  private mixer: THREE.AnimationMixer; private act = new Map<string, THREE.AnimationAction>(); private cur = '';
  private hitT = 0; private lean = 0; private roll = 0; private squash = 1; private lastYaw = 0; private mat: THREE.Material;
  dead = false;
  constructor(models: Models, readonly id: string) {
    this.mat = flatMaterial();
    const { root, clips } = models.rig(id, this.mat);
    this.tilt.add(root); this.root.add(this.tilt);
    this.mixer = new THREE.AnimationMixer(root);
    for (const c of clips) this.act.set(c.name, this.mixer.clipAction(c));
    for (const k of ['jump', 'death', 'hit']) { const a = this.act.get(k); if (a) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } }
    this.play('idle', 0);
  }
  play(name: string, fade = 0.14) {
    if (this.cur === name) return;
    const n = this.act.get(name), o = this.act.get(this.cur);
    if (!n) return;
    n.reset(); n.enabled = true; n.setEffectiveWeight(1); n.play();
    if (o && fade) n.crossFadeFrom(o, fade, false); else o?.stop();
    this.cur = name;
  }
  hit() { if (!this.dead) this.hitT = 0.22; }
  land(fall: number) { this.squash = 1 - Math.min(0.35, 0.08 + fall * 0.03); }
  update(p: Player, a: number, dt: number, speedRef: number) {
    this.root.position.set(p.px + (p.x - p.px) * a, p.py + (p.y - p.py) * a, p.pz + (p.z - p.pz) * a);
    const yaw = lerpAngle(p.pyaw, p.yaw, a); this.root.rotation.y = yaw;
    this.hitT -= dt;
    const s = p.speed;
    if (this.dead) this.play('death', 0.1);
    else if (this.hitT > 0) this.play('hit', 0.05);
    else if (p.sliding && (p.grounded || this.cur === 'slide')) this.play('slide', 0.1);
    else if (!p.grounded) this.play('jump', 0.08);
    else this.play(s > 0.8 ? 'run' : 'idle');
    const run = this.act.get('run'); if (run) run.timeScale = Math.max(0.5, s / speedRef);
    // Lean with the ground when sliding and into turns when running.
    let dy = (yaw - this.lastYaw) / Math.max(dt, 1e-3); this.lastYaw = yaw; if (Math.abs(dy) > 12) dy = 0;
    const fwd = p.grounded ? Math.atan2(-(p.nx * Math.sin(yaw) + p.nz * Math.cos(yaw)), p.ny) : 0;
    this.lean += ((p.sliding ? -fwd : Math.min(0.14, s * 0.008)) - this.lean) * damp(10, dt);
    this.roll += (Math.max(-0.35, Math.min(0.35, -dy * (p.sliding ? 0.11 : 0.05))) - this.roll) * damp(9, dt);
    this.tilt.rotation.set(this.lean, 0, this.roll);
    this.squash += (1 - this.squash) * damp(11, dt);
    this.tilt.scale.set(1 + (1 - this.squash) * 0.6, this.squash, 1 + (1 - this.squash) * 0.6);
    this.mixer.update(dt);
  }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); }
}
