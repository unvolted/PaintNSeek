import RAPIER from '@dimforge/rapier3d-compat';
import { MOVE } from '../data/movement';
import { angDiff, clamp } from '../core/math';
import type { LevelDef } from '../world/level';

/** One tick of player intent. x,z are a world-space direction with length <= 1. */
export interface Intent { x: number; z: number; jump: boolean; slide: boolean }
export const noIntent = (): Intent => ({ x: 0, z: 0, jump: false, slide: false });

/** Multipliers that heroes, passives and items apply to movement. */
export interface MoveMods {
  run: number; jump: number; jumps: number; gravity: number;
  slideBoost: number; slideFriction: number; slideSlope: number; glide: boolean;
}
export const baseMods = (): MoveMods => ({ run: 1, jump: 1, jumps: 1, gravity: 1, slideBoost: 1, slideFriction: 1, slideSlope: 1, glide: false });

export interface PlayerHooks {
  jump(air: boolean): void;
  land(fall: number, speed: number): void;
  slide(on: boolean): void;
  splash(speed: number): void;
}

const D2R = Math.PI / 180;

/** Kinematic character. `y` is the foot position. */
export class Player {
  x = 0; y = 0; z = 0;
  px = 0; py = 0; pz = 0; // previous tick, for interpolation
  vx = 0; vy = 0; vz = 0;
  yaw = 0; pyaw = 0;
  grounded = false;
  sliding = false;
  inWater = false;
  skimming = false;
  gliding = false;
  nx = 0; ny = 1; nz = 0;
  peakY = 0;
  mods = baseMods();

  private coyote = 0;
  private buffer = 0;
  private boostCd = 0;
  private airJumps = 0;
  private jumpHeld = false;
  private rising = false;
  private ungroundedFor = 0;
  private col: RAPIER.Collider;
  private kcc: RAPIER.KinematicCharacterController;
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private readonly foot = MOVE.radius + MOVE.halfHeight;

  constructor(private world: RAPIER.World, private def: LevelDef, private hooks: PlayerHooks) {
    this.col = world.createCollider(RAPIER.ColliderDesc.capsule(MOVE.halfHeight, MOVE.radius));
    const k = (this.kcc = world.createCharacterController(0.03));
    k.setMaxSlopeClimbAngle(MOVE.maxClimbDeg * D2R);
    k.setMinSlopeSlideAngle(MOVE.maxClimbDeg * D2R);
    k.enableAutostep(MOVE.step, 0.2, false);
    k.setSlideEnabled(true);
    this.teleport(def.spawn.x, def.spawn.y + 0.05, def.spawn.z);
    this.yaw = this.pyaw = def.spawn.yaw;
  }

  get speed() { return Math.hypot(this.vx, this.vz); }

  teleport(x: number, y: number, z: number) {
    this.x = this.px = x; this.y = this.py = this.peakY = y; this.z = this.pz = z;
    this.vx = this.vy = this.vz = 0;
    this.col.setTranslation({ x, y: y + this.foot, z });
  }

  /** Launch upward from an outside force. */
  launch(vy: number) { this.vy = Math.max(this.vy, vy); this.grounded = false; this.rising = false; this.coyote = 0; }

  step(it: Intent, dt: number) {
    const m = this.mods, M = MOVE;
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw;
    const wl = Math.hypot(it.x, it.z), wx = wl > 1 ? it.x / wl : it.x, wz = wl > 1 ? it.z / wl : it.z;
    this.boostCd -= dt;
    this.buffer -= dt;
    if (it.jump && !this.jumpHeld) this.buffer = M.jumpBuffer;
    this.coyote = this.grounded ? M.coyote : this.coyote - dt;

    // --- horizontal velocity
    const run = M.runSpeed * m.run * (this.inWater && !this.skimming ? M.waterSpeed : 1);
    let hs = this.speed;
    const wasSliding = this.sliding;
    if (this.grounded) {
      if (it.slide && !this.sliding && hs > M.slideMinStart) {
        this.sliding = true;
        if (this.boostCd <= 0) {
          const k = (hs + M.slideBoost * m.slideBoost) / hs;
          this.vx *= k; this.vz *= k; this.boostCd = M.slideBoostCooldown;
        }
      } else if (this.sliding && (!it.slide || hs < M.slideEndSpeed)) this.sliding = false;
    } else if (!it.slide) this.sliding = false;
    if (this.sliding !== wasSliding) this.hooks.slide(this.sliding);

    hs = this.speed;
    if (this.grounded && this.sliding) {
      // Gravity pulls along the slope, friction bleeds the rest.
      const g = M.gravityRise * M.slideSlopeGain * m.slideSlope * this.ny;
      this.vx += this.nx * g * dt; this.vz += this.nz * g * dt;
      hs = this.speed;
      if (wl > 0.1 && hs > 0.5) {
        const cur = Math.atan2(this.vx, this.vz), want = Math.atan2(wx, wz);
        const max = M.slideTurn * clamp(M.slideTurnRef / hs, 0.55, 1.6) * dt;
        const a = cur + clamp(angDiff(cur, want), -max, max);
        this.vx = Math.sin(a) * hs; this.vz = Math.cos(a) * hs;
      }
      const f = Math.max(0, hs - M.slideFriction * m.slideFriction * (this.skimming ? 1.6 : 1) * dt) / (hs || 1);
      this.vx *= f; this.vz *= f;
    } else if (this.grounded) {
      if (hs > run * 1.02 && wl > 0.1 && (this.vx * wx + this.vz * wz) > 0) {
        // Faster than running: steer freely, lose the extra speed gradually.
        const n = Math.max(run, hs - M.overspeedBleed * dt);
        this.approach(wx * n, wz * n, M.groundAccel * dt);
        const s = this.speed;
        if (s > n) { this.vx *= n / s; this.vz *= n / s; }
      } else this.approach(wx * run, wz * run, (wl > 0.05 ? M.groundAccel : M.groundFriction) * dt);
    } else if (wl > 0.05) {
      const cap = Math.max(run, hs);
      this.vx += wx * M.airAccel * dt; this.vz += wz * M.airAccel * dt;
      const s = this.speed;
      if (s > cap) { this.vx *= cap / s; this.vz *= cap / s; }
    }
    hs = this.speed;
    if (hs > M.softCap) { const k = 1 - M.softCapDrag * (1 - M.softCap / hs) * dt * 4; this.vx *= k; this.vz *= k; }

    // --- vertical velocity
    const slopeVy = this.grounded ? -(this.nx * this.vx + this.nz * this.vz) / this.ny : 0;
    let snap = this.grounded;
    if (this.grounded) {
      if (slopeVy > M.crestLaunch) snap = false;
      this.vy = slopeVy;
    } else {
      this.gliding = m.glide && it.jump && this.vy < 0 && this.airJumps <= 0;
      const g = (this.vy > 0 ? M.gravityRise : M.gravityFall) * m.gravity;
      this.vy = Math.max(-M.maxFall, this.vy - g * dt);
      if (this.gliding) this.vy = Math.max(this.vy, -M.glideFall);
      if (this.rising && !it.jump && this.vy > 0) { this.vy *= M.jumpCut; this.rising = false; }
      if (this.vy <= 0) this.rising = false;
    }
    if (this.buffer > 0 && (this.coyote > 0 || this.airJumps > 0)) {
      const air = this.coyote <= 0;
      if (air) this.airJumps--;
      this.vy = M.jumpSpeed * m.jump + (air ? 0 : Math.max(0, slopeVy) * M.rampJumpCarry);
      if (this.sliding && !air) {
        const s = this.speed, k = s > 0.1 ? (s + M.slideJumpBonus) / s : 1;
        this.vx *= k; this.vz *= k;
      }
      this.buffer = 0; this.coyote = 0; this.grounded = false; this.rising = true; snap = false;
      if (air) this.peakY = this.y;
      this.hooks.jump(air);
    }
    this.jumpHeld = it.jump;

    // --- move and collide
    if (snap) this.kcc.enableSnapToGround(M.snap); else this.kcc.disableSnapToGround();
    const dx = this.vx * dt, dy = this.vy * dt - (snap ? 0.01 : 0), dz = this.vz * dt;
    this.kcc.computeColliderMovement(this.col, { x: dx, y: dy, z: dz });
    const mv = this.kcc.computedMovement();
    this.x += mv.x; this.y += mv.y; this.z += mv.z;

    const wasGrounded = this.grounded, fallV = this.vy;
    let ground = this.kcc.computedGrounded() && !(this.vy > 0.5 && !snap && !wasGrounded);
    if (ground) {
      this.probeNormal();
      if (this.ny < Math.cos(M.maxClimbDeg * D2R)) ground = false; // too steep to stand on
      else if (!wasGrounded && this.vy > 0.5) ground = false;
    }
    // Lost speed to a wall: keep only what the controller allowed.
    const want = Math.hypot(dx, dz), got = Math.hypot(mv.x, mv.z);
    if (want > 1e-4 && got < want * 0.985) { this.vx = mv.x / dt; this.vz = mv.z / dt; }
    if (!ground && this.vy > 0 && mv.y < dy * 0.4) this.vy = Math.min(this.vy, 0);

    // --- water
    const wy = this.def.waterAt(this.x, this.z);
    this.skimming = false;
    if (this.y < wy - 0.02) {
      if (it.slide && this.speed > M.skimSpeed && this.y > wy - 0.9 && !this.inWater) {
        this.y = wy; ground = true; this.skimming = true; this.nx = this.nz = 0; this.ny = 1;
      } else if (this.y < wy - 0.25) {
        if (!this.inWater) this.hooks.splash(Math.abs(fallV));
        this.inWater = true;
      }
    } else if (this.y > wy - 0.2) this.inWater = false;

    if (ground) {
      if (!wasGrounded) {
        const fall = Math.max(0, this.peakY - this.y);
        if (it.slide && this.speed > M.slideMinStart) {
          // Convert fall speed into slide speed along the slope.
          const d = this.vx * this.nx + fallV * this.ny + this.vz * this.nz;
          const ax = this.vx - d * this.nx, az = this.vz - d * this.nz;
          if (Math.hypot(ax, az) > this.speed) { this.vx = ax; this.vz = az; }
        }
        if (this.ungroundedFor > 0.06) this.hooks.land(fall, -fallV);
      }
      this.airJumps = m.jumps - 1;
      this.peakY = this.y;
      this.gliding = false;
      this.ungroundedFor = 0;
    } else {
      if (wasGrounded && this.vy < 0) this.vy = Math.max(this.vy, -2); // walked off a ledge
      this.peakY = Math.max(this.peakY, this.y);
      this.ungroundedFor += dt;
      this.nx = this.nz = 0; this.ny = 1;
    }
    this.grounded = ground;
    if (this.y < -30) this.teleport(this.def.spawn.x, this.def.spawn.y + 1, this.def.spawn.z);
    this.col.setTranslation({ x: this.x, y: this.y + this.foot, z: this.z });
    this.world.step();

    // --- facing
    hs = this.speed;
    const face = wl > 0.1 && !this.sliding ? Math.atan2(wx, wz) : hs > 1 ? Math.atan2(this.vx, this.vz) : this.yaw;
    this.yaw += angDiff(this.yaw, face) * (1 - Math.exp(-16 * dt));
  }

  private approach(tx: number, tz: number, max: number) {
    const dx = tx - this.vx, dz = tz - this.vz, d = Math.hypot(dx, dz);
    if (d <= max) { this.vx = tx; this.vz = tz; } else { this.vx += (dx / d) * max; this.vz += (dz / d) * max; }
  }

  private probeNormal() {
    const r = this.ray;
    r.origin.x = this.x; r.origin.y = this.y + 0.5; r.origin.z = this.z;
    const hit = this.world.castRayAndGetNormal(r, 1.3, true, undefined, undefined, this.col);
    if (hit && hit.normal.y > 0.05) { this.nx = hit.normal.x; this.ny = hit.normal.y; this.nz = hit.normal.z; } else { this.nx = this.nz = 0; this.ny = 1; }
  }

  /** Push an outside change of x,y,z into the collider. */
  sync() { this.col.setTranslation({ x: this.x, y: this.y + this.foot, z: this.z }); }

  get collider() { return this.col; }
  dispose() { this.world.removeCharacterController(this.kcc); }
}
