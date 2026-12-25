import { ENEMIES, ENEMY_TUNING as T, EN } from '../data/enemies';
import { SPAWN } from '../data/run';
import { MOVE } from '../data/movement';
import { damp } from '../core/math';
import { SpatialHash } from './hash';
import { E } from './events';
import type { Run } from './run';

export const MAX_E = 720;
/** Largest radius of anything stored in the hash; bosses are handled apart. */
const MAX_R = 1.7;
const f32 = () => new Float32Array(MAX_E);

/** Structure-of-arrays enemy store. A slot is free when alive[i] === 0. alive 2 = boss. */
export class Enemies {
  n = 0; // highest used slot + 1
  count = 0;
  boss = -1;
  alive = new Uint8Array(MAX_E); type = new Uint8Array(MAX_E); elite = new Uint8Array(MAX_E);
  /** Changes whenever a slot is reused, so stored references can be checked. */
  gen = new Uint16Array(MAX_E);
  x = f32(); y = f32(); z = f32(); px = f32(); py = f32(); pz = f32();
  vx = f32(); vz = f32(); vy = f32(); kx = f32(); kz = f32();
  yaw = f32(); pyaw = f32(); r = f32(); h = f32(); scale = f32();
  hp = f32(); maxHp = f32(); dmg = f32(); speed = f32();
  flash = f32(); slow = f32(); slowT = f32(); phase = f32(); timer = f32(); act = f32(); age = f32();
  /** Next time each weapon slot may hit this enemy again (orbit and swing weapons). */
  hitAt = new Float32Array(MAX_E * 8);
  hash: SpatialHash;
  private free: number[] = [];

  constructor(half: number) { this.hash = new SpatialHash(half, 3, MAX_E); }

  spawn(run: Run, type: number, x: number, y: number, z: number, elite = false): number {
    const i = this.free.pop() ?? (this.n < MAX_E ? this.n++ : -1);
    if (i < 0) return -1;
    const d = ENEMIES[type], el = T.elite, s = elite ? el.scale : 1;
    this.alive[i] = d.move === 'boss' ? 2 : 1;
    this.type[i] = type; this.elite[i] = elite ? 1 : 0; this.gen[i]++;
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.z[i] = this.pz[i] = z;
    this.vx[i] = this.vy[i] = this.vz[i] = this.kx[i] = this.kz[i] = 0;
    this.yaw[i] = this.pyaw[i] = Math.atan2(run.player.x - x, run.player.z - z);
    this.r[i] = d.radius * s; this.h[i] = d.height * s; this.scale[i] = s;
    this.hp[i] = this.maxHp[i] = d.hp * run.hpMul * (elite ? el.hp : 1);
    this.dmg[i] = d.damage * run.dmgMul * (elite ? el.damage : 1);
    this.speed[i] = d.speed * run.speedMul * (elite ? el.speed : 1) * run.rng.range(0.88, 1.12);
    this.flash[i] = this.slow[i] = this.slowT[i] = this.act[i] = this.age[i] = 0;
    this.phase[i] = run.rng.next() * Math.PI * 2;
    this.timer[i] = run.rng.range(0.4, 1) * (d.id === 'wardrobe' ? T.wardrobe.every : T.candle.cooldown);
    this.hitAt.fill(0, i * 8, i * 8 + 8);
    this.count++;
    if (d.move === 'boss') this.boss = i;
    if (elite) run.ev.push(E.Elite, x, y, z);
    return i;
  }
  remove(i: number) {
    if (!this.alive[i]) return;
    if (this.boss === i) this.boss = -1;
    this.alive[i] = 0; this.count--; this.free.push(i);
  }

  /** Candidates near a point, boss included. Read ids from hash.out. */
  near(x: number, z: number, r: number): number {
    let n = this.hash.query(x, z, r + MAX_R);
    if (this.boss >= 0) this.hash.out[n++] = this.boss;
    return n;
  }
  /** Horizontal overlap test between enemy i and a circle, with a vertical window. */
  touches(i: number, x: number, z: number, r: number, y0: number, y1: number): boolean {
    const dx = this.x[i] - x, dz = this.z[i] - z, R = r + this.r[i];
    return dx * dx + dz * dz <= R * R && this.y[i] <= y1 && this.y[i] + this.h[i] >= y0;
  }

  tick(run: Run, dt0: number) {
    const p = run.player, q = run.q, def = run.def;
    const dt = dt0 * run.enemyTime;
    this.hash.build(this.n, this.alive, this.x, this.z);
    const parity = run.tickNo & 1, turn = damp(8, dt), knockKeep = Math.exp(-T.knockDecay * dt);
    for (let i = 0; i < this.n; i++) {
      if (this.alive[i] !== 1) continue;
      const d = ENEMIES[this.type[i]];
      this.px[i] = this.x[i]; this.py[i] = this.y[i]; this.pz[i] = this.z[i]; this.pyaw[i] = this.yaw[i];
      this.age[i] += dt;
      if (this.flash[i] > 0) this.flash[i] -= dt0;
      if (this.slowT[i] > 0) { this.slowT[i] -= dt0; if (this.slowT[i] <= 0) this.slow[i] = 0; }
      const dx = p.x - this.x[i], dz = p.z - this.z[i], dist = Math.hypot(dx, dz) || 0.001;
      if (dist > SPAWN.recycle) { run.relocate(i); continue; }
      let ux = dx / dist, uz = dz / dist, sp = this.speed[i] * (1 - this.slow[i]);
      const face = Math.atan2(ux, uz);

      if (d.move === 'hop') {
        this.phase[i] += dt * 9.5 * (0.6 + sp / 12);
        sp *= Math.max(0.12, Math.sin(this.phase[i])) * 1.55; // moves only while in the air
      } else if (d.move === 'shoot') {
        const c = T.candle;
        this.phase[i] += dt * 7;
        if (this.act[i] > 0) {
          this.act[i] -= dt / c.windup; sp = 0;
          if (this.act[i] <= 0) { this.act[i] = 0; run.enemyShoot(i, dist); this.timer[i] = c.cooldown * run.rng.range(0.85, 1.2); }
        } else {
          this.timer[i] -= dt;
          if (dist < c.keep - c.slack) { ux = -ux; uz = -uz; sp *= 0.8; }
          else if (dist < c.keep + c.slack) { const s = i & 1 ? 1 : -1, t = ux; ux = uz * s; uz = -t * s; sp *= 0.45; }
          if (this.timer[i] <= 0 && dist < c.keep + 5) this.act[i] = 1;
        }
      } else if (d.id === 'wardrobe') {
        this.phase[i] += dt * 4;
        this.timer[i] -= dt;
        if (this.act[i] > 0) { this.act[i] = Math.max(0, this.act[i] - dt / T.wardrobe.open); sp *= 0.1; }
        else if (this.timer[i] <= 0) {
          this.timer[i] = T.wardrobe.every; this.act[i] = 1;
          run.brood(i, T.wardrobe.count + (this.elite[i] ? 2 : 0));
        }
      } else this.phase[i] += dt * (d.move === 'fly' ? 3.2 : 5);

      // Separation, alternating halves of the crowd each tick.
      let sx = 0, sz = 0;
      if ((i & 1) === parity) {
        const c = this.hash.query(this.x[i], this.z[i], this.r[i] + 1.1), o = this.hash.out;
        for (let k = 0; k < c; k++) {
          const j = o[k];
          if (j === i) continue;
          const ax = this.x[i] - this.x[j], az = this.z[i] - this.z[j], R = this.r[i] + this.r[j], dd = ax * ax + az * az;
          if (dd < R * R && dd > 1e-5 && Math.abs(this.y[i] - this.y[j]) < 2) { const l = Math.sqrt(dd), w = (R - l) / (l * R); sx += ax * w; sz += az * w; }
        }
        sx *= T.separation * 2; sz *= T.separation * 2;
      }
      // Stand just outside the player instead of inside.
      if (dist < this.r[i] + MOVE.radius) sp = 0;
      const a = damp(T.accel, dt);
      this.vx[i] += (ux * sp - this.vx[i]) * a + sx * dt * 8;
      this.vz[i] += (uz * sp - this.vz[i]) * a + sz * dt * 8;
      this.kx[i] *= knockKeep; this.kz[i] *= knockKeep;
      const mx = (this.vx[i] + this.kx[i]) * dt, mz = (this.vz[i] + this.kz[i]) * dt;
      const lim = def.half - 2;
      let nx = this.x[i] + mx, nz = this.z[i] + mz;
      nx = nx < -lim ? -lim : nx > lim ? lim : nx; nz = nz < -lim ? -lim : nz > lim ? lim : nz;

      const y = this.y[i], step = 0.6;
      const wall = q.blockTop(nx, nz, y, Math.min(this.h[i], 1.6), step);
      if (d.move === 'fly') {
        const want = p.y + (dist > 5 ? T.umbrellaHover + 1.6 : T.umbrellaHover * Math.min(1, dist / 5)) + Math.sin(this.phase[i]) * T.umbrellaBob;
        if (wall > -Infinity) this.y[i] = y + d.climb * dt * 0.5;
        else {
          this.x[i] = nx; this.z[i] = nz;
          const fl = q.floorAt(nx, nz, y, step) + 0.4;
          this.y[i] = Math.max(fl, y + (want - y) * damp(2.6, dt));
        }
      } else if (wall > -Infinity) {
        // Scale the obstacle, then carry on.
        this.y[i] = Math.min(wall, y + d.climb * run.speedMul * (1 - this.slow[i]) * dt);
        this.vy[i] = 0;
      } else {
        this.x[i] = nx; this.z[i] = nz;
        let fl = q.floorAt(nx, nz, y, step);
        const w = def.waterAt(nx, nz) - 0.35;
        if (fl < w) fl = w; // household goods float
        if (y > fl + 0.02) { this.vy[i] -= T.gravity * dt; const ny = y + this.vy[i] * dt; if (ny <= fl) { this.y[i] = fl; this.vy[i] = 0; } else this.y[i] = ny; }
        else { this.y[i] = fl; this.vy[i] = 0; }
      }
      let da = (face - this.yaw[i]) % 6.2831853;
      if (da > Math.PI) da -= 6.2831853; else if (da < -Math.PI) da += 6.2831853;
      this.yaw[i] += da * turn;

      const reach = this.r[i] + MOVE.radius + T.contactPad;
      if (dist < reach && p.y < this.y[i] + this.h[i] && p.y + 1.7 > this.y[i]) run.hurt(this.dmg[i], this.x[i], this.z[i]);
    }
  }
}
export { EN };
