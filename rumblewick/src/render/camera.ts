import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { CAMERA, MOVE } from '../data/movement';
import { clamp, damp } from '../core/math';

/** Third-person orbit camera that sweeps a ball from the player so it never enters a wall. */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 420);
  yaw = 0; pitch = CAMERA.startPitch;
  sensitivity = 1; invertY = false; shakeAmount = 1; fov = CAMERA.fov;
  private dist = CAMERA.distance;
  private trauma = 0;
  private fy = 0;
  private fresh = true;
  private t = 0;
  private ball = new RAPIER.Ball(CAMERA.probe);
  private pos = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private look = new THREE.Vector3();

  look2d(dx: number, dy: number) {
    this.yaw -= dx * CAMERA.sensitivity * this.sensitivity;
    this.pitch = clamp(this.pitch + dy * CAMERA.sensitivity * this.sensitivity * (this.invertY ? -1 : 1), CAMERA.minPitch, CAMERA.maxPitch);
  }
  shake(a: number) { this.trauma = Math.min(1, this.trauma + a); }
  reset(yaw: number) { this.yaw = yaw; this.pitch = CAMERA.startPitch; this.fresh = true; this.trauma = 0; this.dist = CAMERA.distance; }

  update(dt: number, x: number, y: number, z: number, speed: number, world: RAPIER.World | null, ignore?: RAPIER.Collider, far = 1) {
    // Follow height softly so steps and small hops do not shake the view.
    if (this.fresh) { this.fy = y; this.fresh = false; }
    this.fy += (y - this.fy) * damp(Math.abs(y - this.fy) > 2.5 ? 22 : 13, dt);
    this.look.set(x, this.fy + CAMERA.height, z);
    const cp = Math.cos(this.pitch);
    this.dir.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    const want = CAMERA.distance * far;
    let d = want;
    if (world) {
      const hit = world.castShape(this.look, { x: 0, y: 0, z: 0, w: 1 }, this.dir, this.ball, 0, want, true, undefined, undefined, ignore);
      if (hit) d = Math.max(0.35, hit.time_of_impact);
    }
    this.dist += (d - this.dist) * damp(d < this.dist ? CAMERA.pullIn : CAMERA.pushOut, dt);
    if (this.dist > d) this.dist = d; // never lag behind a wall
    this.pos.copy(this.look).addScaledVector(this.dir, this.dist);
    this.cam.position.copy(this.pos);
    this.cam.lookAt(this.look);
    this.t += dt;
    if (this.trauma > 0 && this.shakeAmount > 0) {
      const s = this.trauma * this.trauma * this.shakeAmount;
      this.cam.rotateZ(Math.sin(this.t * 61) * 0.035 * s);
      this.cam.rotateX(Math.sin(this.t * 47 + 1) * 0.022 * s);
      this.cam.rotateY(Math.sin(this.t * 53 + 2) * 0.022 * s);
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const f = this.fov + clamp((speed - MOVE.runSpeed) * CAMERA.fovSpeedGain, 0, CAMERA.fovMaxGain);
    this.cam.fov += (f - this.cam.fov) * damp(6, dt);
    this.cam.updateProjectionMatrix();
  }
  /** Distance from the camera to the player, used to fade the hero when very close. */
  get closeness() { return this.dist; }
}
