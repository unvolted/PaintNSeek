import { RUN } from '../data/run';
import { E } from './events';
import type { Run } from './run';

/** Swap-remove pool: live entries are always 0..n-1. */
export abstract class Pool {
  n = 0;
  private fields: (Float32Array | Int32Array)[] = [];
  constructor(readonly cap: number) {}
  protected f() { const a = new Float32Array(this.cap); this.fields.push(a); return a; }
  protected i() { const a = new Int32Array(this.cap); this.fields.push(a); return a; }
  kill(i: number) { const l = --this.n; if (i !== l) for (const a of this.fields) a[i] = a[l]; }
}

export enum Shot { Letter, Ladle, Brick }
/** Player projectiles. */
export class Shots extends Pool {
  kind = this.f(); x = this.f(); y = this.f(); z = this.f(); px = this.f(); py = this.f(); pz = this.f();
  vx = this.f(); vy = this.f(); vz = this.f(); t = this.f(); life = this.f();
  dmg = this.f(); r = this.f(); bounces = this.f(); knock = this.f(); slot = this.f(); spin = this.f(); extra = this.f();
  h0 = this.i(); h1 = this.i(); h2 = this.i(); h3 = this.i(); h4 = this.i(); h5 = this.i(); h6 = this.i(); h7 = this.i(); hp = this.i();
  private ring = [this.h0, this.h1, this.h2, this.h3, this.h4, this.h5, this.h6, this.h7];
  constructor() { super(700); }
  add(kind: Shot, slot: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, dmg: number, r: number, knock: number, bounces = 0, extra = 0) {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    this.kind[i] = kind; this.slot[i] = slot; this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.z[i] = this.pz[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.t[i] = 0; this.life[i] = life; this.dmg[i] = dmg; this.r[i] = r;
    this.knock[i] = knock; this.bounces[i] = bounces; this.spin[i] = Math.atan2(vx, vz); this.extra[i] = extra;
    this.clearHits(i);
    return i;
  }
  clearHits(i: number) { for (const a of this.ring) a[i] = -1; this.hp[i] = 0; }
  /** Remember the last eight targets so one pass hits each enemy once. */
  wasHit(i: number, tag: number) { for (const a of this.ring) if (a[i] === tag) return true; return false; }
  mark(i: number, tag: number) { this.ring[this.hp[i]][i] = tag; this.hp[i] = (this.hp[i] + 1) & 7; }
}

export enum Foe { Wax, Gear, Note }
/** Enemy projectiles. */
export class FoeShots extends Pool {
  kind = this.f(); x = this.f(); y = this.f(); z = this.f(); px = this.f(); py = this.f(); pz = this.f();
  vx = this.f(); vy = this.f(); vz = this.f(); life = this.f(); dmg = this.f(); r = this.f(); t = this.f();
  constructor() { super(320); }
  add(kind: Foe, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, dmg: number, r: number) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.kind[i] = kind; this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.z[i] = this.pz[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.life[i] = life; this.dmg[i] = dmg; this.r[i] = r; this.t[i] = 0;
  }
  tick(run: Run, dt: number) {
    const p = run.player;
    for (let i = this.n - 1; i >= 0; i--) {
      this.px[i] = this.x[i]; this.py[i] = this.y[i]; this.pz[i] = this.z[i];
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      this.life[i] -= dt; this.t[i] += dt;
      const dx = this.x[i] - p.x, dz = this.z[i] - p.z, R = this.r[i] + 0.42;
      if (dx * dx + dz * dz < R * R && this.y[i] + this.r[i] > p.y && this.y[i] - this.r[i] < p.y + 1.75) {
        run.hurt(this.dmg[i], this.x[i], this.z[i]);
        run.ev.push(E.Pop, this.x[i], this.y[i], this.z[i], this.kind[i]);
        this.kill(i); continue;
      }
      const kind = this.kind[i];
      if (kind === Foe.Gear) { // rolls along the ground
        const f = run.q.floorAt(this.x[i], this.z[i], this.y[i], 0.8) + this.r[i];
        this.y[i] = f;
      }
      if (this.life[i] <= 0 || (kind !== Foe.Gear && run.q.blockTop(this.x[i], this.z[i], this.y[i], 0.1, 0) > -Infinity)) {
        run.ev.push(E.Pop, this.x[i], this.y[i], this.z[i], kind);
        this.kill(i);
      }
    }
  }
}

export enum Loot { Xp, XpBig, XpHuge, Coin, Tea, Magnet }
/** XP, coins and other things that fly to the player. */
export class Pickups extends Pool {
  kind = this.f(); x = this.f(); y = this.f(); z = this.f(); px = this.f(); py = this.f(); pz = this.f();
  value = this.f(); pull = this.f(); vy = this.f(); vx = this.f(); vz = this.f(); t = this.f();
  constructor() { super(700); }
  drop(run: Run, kind: Loot, x: number, y: number, z: number, value: number) {
    if (kind <= Loot.XpHuge && this.n > RUN.gems.cap) {
      // Too many gems on the ground: fold the value into a random existing one.
      const i = run.rng.int(0, this.n - 1);
      if (this.kind[i] <= Loot.XpHuge) {
        this.value[i] += value;
        this.kind[i] = this.value[i] >= RUN.gems.huge ? Loot.XpHuge : this.value[i] >= RUN.gems.big ? Loot.XpBig : Loot.Xp;
        return;
      }
    }
    if (this.n >= this.cap) return;
    if (kind === Loot.Xp && value >= RUN.gems.big) kind = value >= RUN.gems.huge ? Loot.XpHuge : Loot.XpBig;
    const i = this.n++, a = run.rng.next() * 6.283, s = run.rng.range(0.5, 2.6);
    this.kind[i] = kind; this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y + 0.5; this.z[i] = this.pz[i] = z;
    this.value[i] = value; this.pull[i] = 0; this.vy[i] = 5; this.vx[i] = Math.sin(a) * s; this.vz[i] = Math.cos(a) * s; this.t[i] = 0;
  }
  pullAll() { for (let i = 0; i < this.n; i++) if (this.kind[i] !== Loot.Magnet) this.pull[i] = Math.max(this.pull[i], 0.01); }
  tick(run: Run, dt: number) {
    const p = run.player, range = run.stats.pickup, r2 = range * range;
    for (let i = this.n - 1; i >= 0; i--) {
      this.px[i] = this.x[i]; this.py[i] = this.y[i]; this.pz[i] = this.z[i]; this.t[i] += dt;
      const dx = p.x - this.x[i], dy = p.y + 0.8 - this.y[i], dz = p.z - this.z[i], d2 = dx * dx + dz * dz + dy * dy * 0.5;
      if (this.pull[i] > 0) {
        const s = (this.pull[i] += RUN.pickupAccel * dt) + RUN.pickupSpeed, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < 0.7 + s * dt) { run.collect(this.kind[i], this.value[i], this.x[i], this.y[i], this.z[i]); this.kill(i); continue; }
        this.x[i] += (dx / d) * s * dt; this.y[i] += (dy / d) * s * dt; this.z[i] += (dz / d) * s * dt;
      } else {
        if (this.vy[i] !== 0) {
          this.vy[i] -= 20 * dt;
          this.x[i] += this.vx[i] * dt; this.z[i] += this.vz[i] * dt; this.y[i] += this.vy[i] * dt;
          const f = Math.max(run.q.floorAt(this.x[i], this.z[i], this.y[i], 0.7), run.def.waterAt(this.x[i], this.z[i])) + 0.35;
          if (this.y[i] <= f) { this.y[i] = f; this.vy[i] = 0; }
        }
        if (d2 < r2 && this.t[i] > 0.25) this.pull[i] = 0.01;
      }
    }
  }
}

export enum Zone { Soap, Jam, Ember }
/** Ground patches that hurt or slow enemies. */
export class Zones extends Pool {
  kind = this.f(); x = this.f(); y = this.f(); z = this.f(); r = this.f(); life = this.f(); max = this.f(); dmg = this.f(); slot = this.f(); tickT = this.f(); pop = this.f();
  constructor() { super(260); }
  add(kind: Zone, slot: number, x: number, y: number, z: number, r: number, life: number, dmg: number, pop = 0) {
    if (this.n >= this.cap) this.kill(0);
    const i = this.n++;
    this.kind[i] = kind; this.slot[i] = slot; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.r[i] = r;
    this.life[i] = this.max[i] = life; this.dmg[i] = dmg; this.tickT[i] = 0; this.pop[i] = pop;
  }
}

export enum Tele { Circle, Sector, Lane, Wave }
/** Boss telegraphs. Each one shows its shape for `dur` seconds and then strikes. Waves expand and can be jumped. */
export class Teles extends Pool {
  shape = this.f(); x = this.f(); y = this.f(); z = this.f(); r = this.f(); yaw = this.f(); w = this.f();
  t = this.f(); dur = this.f(); dmg = this.f(); inner = this.f(); fx = this.f(); hit = this.f();
  constructor() { super(96); }
  /** r = radius or length; w = half angle (sector), half width (lane) or thickness (wave). */
  add(shape: Tele, x: number, y: number, z: number, r: number, dur: number, dmg: number, yaw = 0, w = 0, inner = 0, fx = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.shape[i] = shape; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.r[i] = r; this.dur[i] = dur; this.t[i] = 0;
    this.dmg[i] = dmg; this.yaw[i] = yaw; this.w[i] = w; this.inner[i] = inner; this.fx[i] = fx; this.hit[i] = 0;
  }
  private inside(i: number, x: number, z: number): boolean {
    const dx = x - this.x[i], dz = z - this.z[i], d = Math.hypot(dx, dz), pad = 0.3;
    if (this.shape[i] === Tele.Circle) return d < this.r[i] + pad && d > this.inner[i] - pad;
    const s = Math.sin(this.yaw[i]), c = Math.cos(this.yaw[i]);
    if (this.shape[i] === Tele.Lane) { const along = dx * s + dz * c, side = Math.abs(dx * c - dz * s); return along > -pad && along < this.r[i] + pad && side < this.w[i] + pad; }
    let a = Math.atan2(dx, dz) - this.yaw[i];
    a = Math.abs(((a + Math.PI) % 6.2831853 + 6.2831853) % 6.2831853 - Math.PI);
    return d < this.r[i] + pad && (a < this.w[i] || d < 1.2);
  }
  tick(run: Run, dt: number) {
    const p = run.player;
    for (let i = this.n - 1; i >= 0; i--) {
      this.t[i] += dt;
      if (this.shape[i] === Tele.Wave) {
        const r = this.inner[i] + (this.r[i] - this.inner[i]) * (this.t[i] / this.dur[i]);
        const d = Math.hypot(p.x - this.x[i], p.z - this.z[i]);
        if (!this.hit[i] && Math.abs(d - r) < this.w[i] + 0.25 && p.y < this.y[i] + 0.9) { this.hit[i] = 1; run.hurt(this.dmg[i], this.x[i], this.z[i]); }
        if (this.t[i] >= this.dur[i]) this.kill(i);
      } else if (this.t[i] >= this.dur[i]) {
        if (this.inside(i, p.x, p.z) && p.y < this.y[i] + 3.2) run.hurt(this.dmg[i], this.x[i], this.z[i]);
        run.ev.push(E.Slam, this.x[i], this.y[i], this.z[i], this.shape[i], this.r[i], this.yaw[i], this.fx[i]);
        this.kill(i);
      }
    }
  }
}
