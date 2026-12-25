import { CHOICE } from '../data/run';
import { WEAPON_FX as FX, type WeaponDef, type WeaponStats } from '../data/weapons';
import { MOVE } from '../data/movement';
import { TAU } from '../core/math';
import { E } from './events';
import { Shot, Zone } from './pools';
import type { Run } from './run';

export interface Weapon {
  def: WeaponDef; level: number; slot: number;
  /** Summed base stats for the current level. */
  s: WeaponStats;
  /** Extra share of base damage from upgrade rarity and overwinding. */
  bonus: number;
  cd: number; dealt: number; kills: number;
  /** Continuous state: orbit angle, swing progress and so on. */
  a: number; t: number; yaw: number; n: number;
  lx: number; lz: number;
}

export function makeWeapon(def: WeaponDef, slot: number): Weapon {
  return { def, level: 1, slot, s: { ...def.base }, bonus: 0, cd: 0.4, dealt: 0, kills: 0, a: 0, t: 0, yaw: 0, n: 0, lx: 1e9, lz: 1e9 };
}
export function levelWeapon(w: Weapon, rarityBonus: number) {
  w.level++;
  const l = w.def.levels[w.level - 2];
  if (l) for (const k in l.add) w.s[k as keyof WeaponStats] += l.add[k as keyof WeaponStats]!;
  else w.bonus += CHOICE.overwind;
  w.bonus += rarityBonus;
}
export const weaponDamage = (run: Run, w: Weapon) => w.s.damage * (1 + w.bonus) * run.power;
export const weaponCount = (run: Run, w: Weapon) => w.s.count + run.stats.projectiles;
export const weaponCooldown = (run: Run, w: Weapon) => w.s.cooldown / run.haste;

/** Advances one weapon. Timed weapons call fire() when their cooldown ends. */
export function tickWeapon(run: Run, w: Weapon, dt: number) {
  switch (w.def.id) {
    case 'bees': return bees(run, w, dt);
    case 'soap': return soap(run, w);
    case 'anchor': swing(run, w, dt); break;
  }
  w.cd -= dt;
  if (w.cd <= 0) {
    if (!fire(run, w)) { w.cd = 0.1; return; }
    w.cd += weaponCooldown(run, w);
    if (w.cd < 0) w.cd = 0;
    run.weaponFired(w);
  }
}

/** One activation of a timed weapon. Returns false when there was nothing to shoot at. */
export function fire(run: Run, w: Weapon): boolean {
  const p = run.player, st = run.stats, s = w.s, dmg = weaponDamage(run, w), px = p.x, pz = p.z, py = p.y + 0.9;
  switch (w.def.id) {
    case 'anchor': {
      const i = run.nearest(px, p.y, pz, s.area * st.area * 1.5);
      if (i < 0) return false;
      w.yaw = Math.atan2(run.en.x[i] - px, run.en.z[i] - pz);
      w.t = 1; w.n++;
      run.ev.push(E.Fire, px, py, pz, w.slot, 1);
      return true;
    }
    case 'letters': {
      const i = run.nearest(px, p.y, pz, FX.maxTargetRange);
      if (i < 0) return false;
      const n = weaponCount(run, w), a0 = Math.atan2(run.en.x[i] - px, run.en.z[i] - pz), d = Math.max(1, Math.hypot(run.en.x[i] - px, run.en.z[i] - pz));
      const vy = ((run.en.y[i] + run.en.h[i] * 0.5 - py) / d) * s.speed;
      for (let k = 0; k < n; k++) {
        const a = a0 + (k - (n - 1) / 2) * FX.letterSpread;
        run.shots.add(Shot.Letter, w.slot, px, py, pz, Math.sin(a) * s.speed, vy, Math.cos(a) * s.speed, s.duration * st.duration, dmg, FX.letterRadius * Math.sqrt(st.area), s.knock, s.bounces);
      }
      run.ev.push(E.Fire, px, py, pz, w.slot);
      return true;
    }
    case 'foghorn': {
      const i = run.nearest(px, p.y, pz, s.area * st.area);
      if (i < 0) return false;
      const a = Math.atan2(run.en.x[i] - px, run.en.z[i] - pz);
      const cones = s.count + Math.floor(st.projectiles / 2);
      for (let k = 0; k < cones; k++) cone(run, w, a + (k * TAU) / cones, dmg);
      run.ev.push(E.Fire, px, py, pz, w.slot);
      return true;
    }
    case 'mortar': {
      const n = weaponCount(run, w);
      let any = false;
      for (let k = 0; k < n; k++) {
        const i = run.crowded(px, p.y, pz, FX.mortarRange, s.area * st.area);
        if (i < 0) break;
        any = true;
        const T = FX.mortarFlight * run.rng.range(0.9, 1.2), en = run.en;
        const tx = en.x[i] + en.vx[i] * T * 0.6 + run.rng.range(-1, 1) * k * 0.5, tz = en.z[i] + en.vz[i] * T * 0.6 + run.rng.range(-1, 1) * k * 0.5, ty = en.y[i];
        const g = 22;
        run.shots.add(Shot.Brick, w.slot, px, p.y + 1.8, pz, (tx - px) / T, (ty - p.y - 1.8) / T + (g * T) / 2, (tz - pz) / T, T, dmg, s.area * st.area, s.knock, s.pierce, g);
      }
      if (any) run.ev.push(E.Fire, px, py, pz, w.slot);
      return any;
    }
    case 'kite': {
      const n = weaponCount(run, w);
      let any = false;
      for (let k = 0; k < n; k++) {
        const i = k === 0 ? run.nearest(px, p.y, pz, s.area * st.area) : run.randomNear(px, p.y, pz, s.area * st.area);
        if (i < 0) break;
        any = true;
        run.chain(p.x, p.y + FX.kiteHeight, p.z, i, s.bounces, s.speed * Math.sqrt(st.area), dmg, w.slot, s.knock);
      }
      if (any) run.ev.push(E.Fire, px, py, pz, w.slot);
      return any;
    }
    case 'ladle': {
      const i = run.nearest(px, p.y, pz, FX.maxTargetRange * 0.7);
      if (i < 0) return false;
      const n = weaponCount(run, w), a0 = Math.atan2(run.en.x[i] - px, run.en.z[i] - pz);
      for (let k = 0; k < n; k++) {
        const a = a0 + (n > 6 ? (k * TAU) / n : (k - (n - 1) / 2) * 0.45);
        run.shots.add(Shot.Ladle, w.slot, px, py, pz, Math.sin(a) * s.speed, 0, Math.cos(a) * s.speed, s.duration * st.duration, dmg, s.area * st.area, s.knock, 0, s.speed);
      }
      run.ev.push(E.Fire, px, py, pz, w.slot);
      return true;
    }
  }
  return false;
}

/** Position of bee k. Shared with the renderer so that the drawing matches the hits. */
export function beePos(run: Run, w: Weapon, k: number, n: number, out: { x: number; y: number; z: number; a: number }) {
  const outer = w.level >= 8, inner = outer ? Math.ceil(n * 0.45) : n, ring = k < inner ? 0 : 1;
  const m = ring ? n - inner : inner, i = ring ? k - inner : k;
  const r = w.s.area * run.stats.area * (ring ? FX.outerRing : 1), dir = ring ? -0.7 : 1;
  const a = w.a * dir + (i / m) * TAU;
  out.a = a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  out.x = Math.sin(a) * r; out.z = Math.cos(a) * r; out.y = FX.beeHeight + Math.sin(w.a * 2 + k * 1.7) * 0.18;
  return out;
}
const bp = { x: 0, y: 0, z: 0, a: 0 };
function bees(run: Run, w: Weapon, dt: number) {
  w.a += w.s.speed * Math.sqrt(run.haste) * dt;
  const n = weaponCount(run, w), dmg = weaponDamage(run, w), cd = weaponCooldown(run, w), en = run.en, p = run.player, br = FX.beeRadius * Math.sqrt(run.stats.area);
  w.cd -= dt;
  if (w.cd <= 0) { w.cd = Math.max(0.12, cd); w.n++; run.weaponFired(w); }
  for (let k = 0; k < n; k++) {
    beePos(run, w, k, n, bp);
    const x = p.x + bp.x, z = p.z + bp.z, c = en.near(x, z, br), o = en.hash.out;
    for (let j = 0; j < c; j++) {
      const i = o[j];
      if (en.hitAt[i * 8 + w.slot] > run.time || !en.touches(i, x, z, br, p.y - 0.4, p.y + 2.4)) continue;
      en.hitAt[i * 8 + w.slot] = run.time + cd;
      run.hit(i, dmg, w.slot, en.x[i] - p.x, en.z[i] - p.z, w.s.knock);
    }
  }
}

/** Angle of the anchor for swing progress t (1 to 0). */
export const swingAngle = (w: Weapon, k: number, n: number) => w.yaw + (w.n & 1 ? 1 : -1) * (0.5 - w.t) * w.s.duration + (k * TAU) / n;
function swing(run: Run, w: Weapon, dt: number) {
  if (w.t <= 0) return;
  const n = weaponCount(run, w) >= 2 ? Math.min(4, weaponCount(run, w)) : 1;
  const a0 = swingAngle(w, 0, n);
  w.t = Math.max(0, w.t - (dt / w.s.speed) * Math.sqrt(run.haste));
  const a1 = swingAngle(w, 0, n), from = Math.min(a0, a1) - 0.16, to = Math.max(a0, a1) + 0.16;
  const p = run.player, en = run.en, R = w.s.area * run.stats.area, dmg = weaponDamage(run, w), c = en.near(p.x, p.z, R), o = en.hash.out;
  for (let j = 0; j < c; j++) {
    const i = o[j];
    if (en.hitAt[i * 8 + w.slot] > run.time || !en.touches(i, p.x, p.z, R, p.y - 1, p.y + 2.8)) continue;
    const a = Math.atan2(en.x[i] - p.x, en.z[i] - p.z);
    for (let k = 0; k < n; k++) {
      const off = (k * TAU) / n, mid = (from + to) / 2 + off, half = (to - from) / 2;
      let d = Math.abs(((a - mid + Math.PI) % TAU + TAU) % TAU - Math.PI);
      if (en.type[i] >= 6) d -= 0.5;
      if (d > half) continue;
      en.hitAt[i * 8 + w.slot] = run.time + w.s.speed * 0.5;
      run.hit(i, dmg, w.slot, en.x[i] - p.x, en.z[i] - p.z, w.s.knock);
      break;
    }
  }
}

function cone(run: Run, w: Weapon, yaw: number, dmg: number) {
  const p = run.player, en = run.en, R = w.s.area * run.stats.area, half = Math.min(Math.PI, w.s.duration), c = en.near(p.x, p.z, R), o = en.hash.out;
  run.ev.push(E.Cone, p.x, p.y + 0.8, p.z, yaw, R, half);
  for (let j = 0; j < c; j++) {
    const i = o[j];
    if (!en.touches(i, p.x, p.z, R, p.y - 2, p.y + 4)) continue;
    const dx = en.x[i] - p.x, dz = en.z[i] - p.z;
    const d = Math.abs(((Math.atan2(dx, dz) - yaw + Math.PI) % TAU + TAU) % TAU - Math.PI);
    if (d > half && Math.hypot(dx, dz) > 1.6) continue;
    run.slowEnemy(i, FX.foghornSlow, FX.foghornSlowTime * run.stats.duration);
    run.hit(i, dmg, w.slot, dx, dz, w.s.knock);
  }
}

function soap(run: Run, w: Weapon) {
  const p = run.player, s = w.s, st = run.stats, d = Math.hypot(p.x - w.lx, p.z - w.lz);
  if (d < (s.cooldown / Math.sqrt(run.haste)) * MOVE.runSpeed * 0.75) return;
  if (!p.grounded) return;
  w.lx = p.x; w.lz = p.z;
  const n = Math.min(5, 1 + st.projectiles);
  for (let k = 0; k < n; k++) {
    const side = (k - (n - 1) / 2) * s.area * 1.2 * st.area, x = p.x + Math.cos(p.yaw) * side, z = p.z - Math.sin(p.yaw) * side;
    run.zones.add(Zone.Soap, w.slot, x, run.q.floorAt(x, z, p.y, 0.8), z, s.area * st.area, s.duration * st.duration, weaponDamage(run, w), s.pierce);
  }
  run.ev.push(E.Fire, p.x, p.y, p.z, w.slot);
  run.weaponFired(w);
}

export function tickShots(run: Run, dt: number) {
  const sh = run.shots, en = run.en, p = run.player;
  for (let i = sh.n - 1; i >= 0; i--) {
    sh.px[i] = sh.x[i]; sh.py[i] = sh.y[i]; sh.pz[i] = sh.z[i];
    sh.t[i] += dt;
    const kind = sh.kind[i] as Shot, slot = sh.slot[i];
    if (kind === Shot.Brick) {
      sh.vy[i] -= sh.extra[i] * dt; sh.spin[i] += dt * 9;
      sh.x[i] += sh.vx[i] * dt; sh.y[i] += sh.vy[i] * dt; sh.z[i] += sh.vz[i] * dt;
      if (sh.t[i] >= sh.life[i]) {
        run.blast(sh.x[i], sh.y[i], sh.z[i], sh.r[i], sh.dmg[i], slot, sh.knock[i], 1);
        if (sh.bounces[i]) run.zones.add(Zone.Ember, slot, sh.x[i], run.q.floorAt(sh.x[i], sh.z[i], sh.y[i], 1), sh.z[i], sh.r[i] * 0.75, FX.emberTime * run.stats.duration, sh.dmg[i] * FX.emberDamage);
        sh.kill(i);
      }
      continue;
    }
    if (kind === Shot.Ladle) {
      sh.spin[i] += dt * 22;
      const back = sh.t[i] > sh.life[i];
      if (back) {
        if (!sh.bounces[i]) { sh.bounces[i] = 1; sh.clearHits(i); }
        const dx = p.x - sh.x[i], dy = p.y + 0.9 - sh.y[i], dz = p.z - sh.z[i], d = Math.hypot(dx, dy, dz), v = sh.extra[i] * Math.min(1.7, (sh.t[i] - sh.life[i]) * 3.2);
        if (d < 0.9 || sh.t[i] > 6) { sh.kill(i); continue; }
        sh.vx[i] = (dx / d) * v; sh.vy[i] = (dy / d) * v; sh.vz[i] = (dz / d) * v;
      } else {
        const k = Math.max(0.05, 1 - (sh.t[i] / sh.life[i]) ** 2);
        const a = Math.hypot(sh.vx[i], sh.vz[i]) || 1;
        sh.vx[i] *= (sh.extra[i] * k) / a; sh.vz[i] *= (sh.extra[i] * k) / a;
        // Hug the ground so that hills do not swallow the throw.
        const f = run.q.floorAt(sh.x[i], sh.z[i], sh.y[i], 1.5) + 0.8;
        sh.vy[i] = (f - sh.y[i]) * 8;
      }
      sh.x[i] += sh.vx[i] * dt; sh.y[i] += sh.vy[i] * dt; sh.z[i] += sh.vz[i] * dt;
    } else {
      sh.x[i] += sh.vx[i] * dt; sh.y[i] += sh.vy[i] * dt; sh.z[i] += sh.vz[i] * dt; sh.spin[i] += dt * 14;
      if (sh.t[i] > sh.life[i]) { sh.kill(i); continue; }
      if (run.q.blockTop(sh.x[i], sh.z[i], sh.y[i], 0.1, 0) > -Infinity) {
        // Mail bounces off walls too.
        if (sh.bounces[i]-- <= 0) { sh.kill(i); continue; }
        const xOnly = run.q.blockTop(sh.x[i], sh.pz[i], sh.y[i], 0.1, 0) > -Infinity;
        if (xOnly) sh.vx[i] *= -1; else sh.vz[i] *= -1;
        sh.vy[i] = Math.abs(sh.vy[i]) + 1;
        sh.x[i] = sh.px[i]; sh.y[i] = sh.py[i] + 0.05; sh.z[i] = sh.pz[i];
        continue;
      }
    }
    const r = sh.r[i], c = en.near(sh.x[i], sh.z[i], r), o = en.hash.out;
    for (let j = 0; j < c; j++) {
      const e = o[j], tag = e * 65536 + en.gen[e];
      if (!en.alive[e] || !en.touches(e, sh.x[i], sh.z[i], r, sh.y[i] - r - 0.3, sh.y[i] + r + 0.3) || sh.wasHit(i, tag)) continue;
      sh.mark(i, tag);
      run.hit(e, sh.dmg[i], slot, sh.vx[i], sh.vz[i], sh.knock[i]);
      if (kind === Shot.Ladle) continue;
      if (sh.bounces[i]-- <= 0) { sh.kill(i); break; }
      const next = run.nearest(sh.x[i], sh.y[i], sh.z[i], FX.letterSeek, i);
      if (next < 0) { sh.kill(i); break; }
      const dx = en.x[next] - sh.x[i], dy = en.y[next] + en.h[next] * 0.5 - sh.y[i], dz = en.z[next] - sh.z[i], d = Math.hypot(dx, dy, dz) || 1, v = run.weapons[slot].s.speed;
      sh.vx[i] = (dx / d) * v; sh.vy[i] = (dy / d) * v; sh.vz[i] = (dz / d) * v;
      sh.life[i] = Math.max(sh.life[i], sh.t[i] + 0.6);
      break;
    }
  }
}

export function tickZones(run: Run, dt: number) {
  const zo = run.zones, en = run.en;
  for (let i = zo.n - 1; i >= 0; i--) {
    zo.life[i] -= dt;
    const slot = zo.slot[i];
    if (zo.life[i] <= 0) {
      if (zo.pop[i]) run.blast(zo.x[i], zo.y[i] + 0.3, zo.z[i], zo.r[i] * 1.25, zo.dmg[i] * FX.soapPop, slot, 5, 2);
      zo.kill(i); continue;
    }
    zo.tickT[i] -= dt;
    if (zo.tickT[i] > 0) continue;
    zo.tickT[i] = FX.soapTick;
    const c = en.near(zo.x[i], zo.z[i], zo.r[i]), o = en.hash.out, slow = zo.kind[i] === Zone.Ember ? 0 : FX.soapSlow;
    for (let j = 0; j < c; j++) {
      const e = o[j];
      if (!en.touches(e, zo.x[i], zo.z[i], zo.r[i], zo.y[i] - 1, zo.y[i] + 1.5)) continue;
      if (slow) run.slowEnemy(e, slow, 0.5);
      // Overlapping puddles share one timer per enemy, so stacking is not free.
      if (en.hitAt[e * 8 + slot] > run.time) continue;
      en.hitAt[e * 8 + slot] = run.time + FX.soapTick * 0.8;
      run.hit(e, zo.dmg[i], slot, 0, 0, 0);
    }
  }
}
