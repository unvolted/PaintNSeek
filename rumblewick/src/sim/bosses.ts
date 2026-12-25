import { BOSS } from '../data/bosses';
import { ENEMIES, EN } from '../data/enemies';
import { TAU, angDiff, clamp, damp } from '../core/math';
import { E } from './events';
import { Foe, Tele } from './pools';
import type { Run } from './run';

type Task = { t: number; f: () => void };
export type BossAct = 'idle' | 'walk' | 'sweep' | 'leap' | 'throw' | 'hands' | 'chime' | 'keys' | 'chord' | 'charge' | 'notes' | 'roar';

/** Boss brain. Position and health live in the enemy arrays so that every weapon can hit it. */
export class Boss {
  t = 0; phase = 1; shielded = true;
  act: BossAct = 'roar'; actT = 0; actDur: number = BOSS.intro;
  lift = 0; beatNo = 0;
  readonly name: string;
  private queue: Task[] = [];
  private rest = BOSS.intro; private last = -1; private beatAcc = 0;
  private from = { x: 0, z: 0 }; private to = { x: 0, z: 0 }; private moveT = 0; private moveDur = 0;
  constructor(private run: Run, readonly i: number, readonly kind: 'clock' | 'piano') { this.name = ENEMIES[run.en.type[i]].name; }
  get hp() { return this.run.en.hp[this.i] / this.run.en.maxHp[this.i]; }

  private at(t: number, f: () => void) { this.queue.push({ t: this.t + t, f }); }
  private set(a: BossAct, dur: number) { this.act = a; this.actT = 0; this.actDur = dur; }
  private get haste() { return this.phase === 2 ? BOSS.phase2Haste : 1; }
  /** Position kept inside the arena. */
  private inside(x: number, z: number, pad = 3) {
    const a = this.run.arena, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), R = a.r - pad;
    return d > R ? { x: a.x + (dx / d) * R, z: a.z + (dz / d) * R } : { x, z };
  }

  tick(run: Run, dt: number) {
    const en = run.en, i = this.i, p = run.player;
    en.px[i] = en.x[i]; en.py[i] = en.y[i]; en.pz[i] = en.z[i]; en.pyaw[i] = en.yaw[i];
    this.t += dt; this.actT += dt;
    if (en.flash[i] > 0) en.flash[i] -= dt;
    if (this.kind === 'piano') {
      this.beatAcc += dt * this.haste;
      if (this.beatAcc >= BOSS.piano.beat) { this.beatAcc -= BOSS.piano.beat; this.beatNo++; run.ev.push(E.Beat, en.x[i], en.y[i], en.z[i], this.beatNo & 3); }
    }
    for (let k = this.queue.length - 1; k >= 0; k--) if (this.queue[k].t <= this.t) { const [q] = this.queue.splice(k, 1); q.f(); }

    const dx = p.x - en.x[i], dz = p.z - en.z[i], dist = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    if (this.moveDur > 0) {
      this.moveT += dt;
      const k = clamp(this.moveT / this.moveDur, 0, 1);
      en.x[i] = this.from.x + (this.to.x - this.from.x) * k; en.z[i] = this.from.z + (this.to.z - this.from.z) * k;
      if (this.act === 'leap') this.lift = Math.sin(k * Math.PI) * 6.5;
      if (k >= 1) { this.moveDur = 0; this.lift = 0; }
    } else if (this.act === 'walk' || this.act === 'idle') {
      en.yaw[i] += angDiff(en.yaw[i], face) * damp(5, dt);
      if (dist > 6.5) {
        const s = ENEMIES[en.type[i]].speed * this.haste * dt, t = this.inside(en.x[i] + (dx / dist) * s, en.z[i] + (dz / dist) * s);
        en.x[i] = t.x; en.z[i] = t.z; this.act = 'walk';
      } else this.act = 'idle';
    }
    en.y[i] = run.arena.y + this.lift;
    if (this.lift < 1 && dist < en.r[i] * 0.8 + 0.45 && p.y < en.y[i] + 3) run.hurt(en.dmg[i] * 0.7, en.x[i], en.z[i]);

    if (this.phase === 1 && this.hp < BOSS.phase2At) {
      this.phase = 2; this.queue.length = 0; run.teles.n = 0; this.moveDur = 0; this.lift = 0; this.shielded = true;
      this.set('roar', BOSS.phasePause); this.rest = BOSS.phasePause;
      run.ev.push(E.BossPhase, en.x[i], en.y[i], en.z[i]);
      this.at(BOSS.phasePause, () => (this.shielded = false));
      this.summon(this.kind === 'clock' ? BOSS.clock.summon : BOSS.piano.summon);
      return;
    }
    this.rest -= dt;
    if (this.rest <= 0) {
      if (this.shielded) { this.shielded = false; run.ev.push(E.BossHere, en.x[i], en.y[i], en.z[i]); }
      this.rest = this.kind === 'clock' ? this.clockAttack(dist, face) : this.pianoAttack(face);
    }
  }
  private pick(n: number): number { let k = this.run.rng.int(0, n - 1); if (k === this.last) k = (k + 1) % n; return (this.last = k); }
  private summon(n: number) { for (let k = 0; k < n; k++) this.run.spawnType(k % 3 === 2 ? 'umbrella' : 'teapot', false, 10, 18); }
  private idle(after: number) { this.at(after, () => this.set('idle', 9)); }

  // ------------------------------------------------------------ Old Tock
  private clockAttack(dist: number, face: number): number {
    const run = this.run, en = run.en, i = this.i, C = BOSS.clock, H = this.haste, x = en.x[i], z = en.z[i], y = run.arena.y, m = run.dmgMul, gap = C.gap[this.phase - 1];
    const k = dist > 13 ? [1, 2, 3][run.rng.int(0, 2)] : this.pick(this.phase === 2 ? 6 : 4);
    en.yaw[i] = face;
    if (k === 0) {
      const S = C.sweep, tell = S.tell / H;
      this.set('sweep', tell * 2 + 0.4);
      run.teles.add(Tele.Sector, x, y, z, S.r, tell, S.dmg * m, face + 0.55, S.half, 0, 1);
      this.at(tell * 0.75, () => run.teles.add(Tele.Sector, x, y, z, S.r, tell, S.dmg * m, face - 0.55, S.half, 0, 1));
      this.idle(tell * 1.75 + 0.2);
      return tell * 1.75 + gap;
    }
    if (k === 1) {
      const S = C.stomp, tell = S.tell / H, t = this.inside(run.player.x + run.player.vx * 0.35, run.player.z + run.player.vz * 0.35);
      this.set('leap', tell);
      this.from = { x, z }; this.to = t; this.moveT = 0; this.moveDur = tell;
      run.teles.add(Tele.Circle, t.x, y, t.z, S.r, tell, S.dmg * m, 0, 0, 0, 2);
      this.at(tell, () => { run.teles.add(Tele.Wave, t.x, y, t.z, S.waveR, S.waveTime / H, S.waveDmg * m, 0, S.waveW, S.r * 0.6); this.set('idle', 9); });
      return tell + gap;
    }
    if (k === 2) {
      const S = C.gears, tell = S.tell / H, n = S.n + (this.phase === 2 ? 2 : 0);
      this.set('throw', tell + 0.3);
      for (let j = 0; j < n; j++) {
        const a = face + (j - (n - 1) / 2) * S.spread;
        run.teles.add(Tele.Lane, x, y, z, S.len, tell, 0, a, S.w, 0, 3);
        this.at(tell, () => run.foes.add(Foe.Gear, x + Math.sin(a) * 2, y + 0.9, z + Math.cos(a) * 2, Math.sin(a) * S.speed, 0, Math.cos(a) * S.speed, S.len / S.speed, S.dmg * m, 0.9));
      }
      this.idle(tell + 0.3);
      return tell + gap;
    }
    if (k === 3 || k === 5) {
      const S = C.hands, tell = S.tell / H, dir = run.rng.chance(0.5) ? 1 : -1, a0 = face - dir * 0.7;
      this.set('hands', tell + S.steps * S.every);
      for (let j = 0; j < S.steps; j++) {
        const a = a0 + dir * j * 0.36;
        this.at((j * S.every) / H, () => {
          run.teles.add(Tele.Lane, x, y, z, S.len, tell, S.dmg * m, a, S.w, 0, 4);
          if (this.phase === 2) run.teles.add(Tele.Lane, x, y, z, S.len, tell, S.dmg * m, a + Math.PI, S.w, 0, 4);
        });
      }
      const d = tell + (S.steps * S.every) / H;
      this.idle(d);
      return d + gap * 0.7;
    }
    const S = C.chimes, tell = S.tell / H;
    this.set('chime', S.n * S.every + tell);
    for (let j = 0; j < S.n; j++) this.at((j * S.every) / H, () => {
      const p = run.player, t = this.inside(p.x + p.vx * (j % 2 ? 0.7 : 0.1), p.z + p.vz * (j % 2 ? 0.7 : 0.1), 0);
      run.teles.add(Tele.Circle, t.x, y, t.z, S.r, tell, S.dmg * m, 0, 0, 0, 5);
    });
    const d = (S.n * S.every) / H + tell;
    this.idle(d);
    return d + gap;
  }

  // ------------------------------------------------------------ Baroness Forte
  private pianoAttack(face: number): number {
    const run = this.run, en = run.en, i = this.i, C = BOSS.piano, b = C.beat / this.haste, x = en.x[i], z = en.z[i], y = run.arena.y, m = run.dmgMul, arena = run.arena;
    const sync = (C.beat - this.beatAcc) / this.haste, rest = C.rest[this.phase - 1] * b; // start on the next beat
    en.yaw[i] = face;
    const k = this.pick(this.phase === 2 ? 5 : 4);
    if (k === 0) { // the arena becomes a keyboard: white keys strike, then black, then white
      const K = C.keys, half = K.len / 2, sx = Math.cos(face), sz = -Math.sin(face);
      this.set('keys', sync + 8 * b);
      K.strikes.forEach((beat, s) => {
        const tell = (s === 0 ? K.strikes[0] : K.strikes[s] - K.strikes[s - 1]) * b;
        this.at(sync + beat * b - tell, () => {
          for (let j = 0; j < K.lanes; j++) {
            if ((j + s) % 2) continue;
            const o = (j - (K.lanes - 1) / 2) * K.w, cx = arena.x + sx * o, cz = arena.z + sz * o;
            run.teles.add(Tele.Lane, cx - Math.sin(face) * half, y, cz - Math.cos(face) * half, K.len, tell, K.dmg * m, face, K.w / 2, 0, 6);
          }
        });
      });
      const d = sync + 7 * b;
      this.idle(d);
      return d + rest;
    }
    if (k === 1) { // a running scale of blasts that follows the player
      const S = C.scale;
      this.set('notes', sync + S.n * b);
      for (let j = 0; j < S.n; j++) this.at(sync + j * b, () => {
        const p = run.player, lead = S.tell * b * 0.55, t = this.inside(p.x + p.vx * lead, p.z + p.vz * lead, 0);
        run.teles.add(Tele.Circle, t.x, y, t.z, S.r, S.tell * b, S.dmg * m, 0, 0, 0, 7);
      });
      const d = sync + (S.n + S.tell) * b;
      this.idle(d);
      return d + rest;
    }
    if (k === 2) { // chords: rings to jump, two beats apart
      const S = C.chord, n = S.waves + (this.phase === 2 ? 1 : 0);
      this.set('chord', sync + (n * 2 + 1) * b);
      run.teles.add(Tele.Circle, x, y, z, 4.2, sync + 2 * b, S.dmg * m, 0, 0, 0, 2);
      for (let j = 0; j < n; j++) this.at(sync + (2 + j * 2) * b, () => { run.teles.add(Tele.Wave, x, y, z, S.r, S.time * b * 1.6, S.dmg * m, 0, S.w, 2.5); run.ev.push(E.Slam, x, y, z, Tele.Circle, 3, 0, 2); });
      const d = sync + (2 + n * 2) * b;
      this.idle(d);
      return d + rest;
    }
    if (k === 3) { // four beats of count-in, then a charge on the one
      const S = C.charge, times = this.phase === 2 ? 2 : 1;
      let d = sync;
      for (let r = 0; r < times; r++) {
        this.at(d, () => {
          const p = run.player, a = Math.atan2(p.x - en.x[i], p.z - en.z[i]), ox = en.x[i], oz = en.z[i], end = this.inside(ox + Math.sin(a) * S.len, oz + Math.cos(a) * S.len);
          const len = Math.hypot(end.x - ox, end.z - oz) + 1.5;
          en.yaw[i] = a; this.set('charge', (S.count + 1) * b);
          run.teles.add(Tele.Lane, ox, y, oz, len, S.count * b, S.dmg * m, a, S.w, 0, 2);
          this.at(S.count * b - 0.12, () => { this.from = { x: ox, z: oz }; this.to = end; this.moveT = 0; this.moveDur = 0.45; });
        });
        d += (S.count + 1) * b;
      }
      this.idle(d);
      return d + rest;
    }
    const S = C.notes; // rings of notes on every beat
    this.set('notes', sync + S.volleys * b);
    run.teles.add(Tele.Circle, x, y, z, 3.6, sync + b, S.dmg * m, 0, 0, 0, 2);
    for (let v = 0; v < S.volleys; v++) this.at(sync + (v + 1) * b, () => {
      for (let j = 0; j < S.n; j++) { const a = face + ((j + (v & 1) * 0.5) / S.n) * TAU; run.foes.add(Foe.Note, x + Math.sin(a) * 2.4, y + 1.1, z + Math.cos(a) * 2.4, Math.sin(a) * S.speed, 0, Math.cos(a) * S.speed, S.life, S.dmg * m, 0.5); }
    });
    const d = sync + (S.volleys + 1) * b;
    this.idle(d);
    return d + rest;
  }
}

export function spawnBoss(run: Run): Boss {
  const kind = run.opt.map === 'greenhouse' ? 'piano' : 'clock', g = run.gate, en = run.en;
  const i = en.spawn(run, EN[kind], g.x, g.y, g.z), hp = ENEMIES[EN[kind]].hp * (1 + BOSS.hpPerMinute * run.minute) * (1 + run.curse);
  en.hp[i] = en.maxHp[i] = hp;
  return new Boss(run, i, kind);
}
