import type { Run } from './run';
import type { Intent } from './player';
import { Loot, Tele } from './pools';
import { Reach, type Node } from '../world/reach';

/** Simple test player: runs from crowds, picks up loot, opens chests, wakes the boss at a set time. */
export class Bot {
  it: Intent & { use: boolean } = { x: 0, z: 0, jump: false, slide: false, use: false };
  private a = 0; private jumpT = 0; private slideT = 0; private stuck = 0; private side = 1;
  private reach: Reach | null = null; private route: Node[] | null = null; private routeT = 0; private routeTo = '';
  constructor(private run: Run, public bossAt = 480, public skill = 1) {}
  step() {
    const r = this.run, p = r.player, en = r.en, it = this.it;
    if (r.choices) { this.pick(); return it; }
    let best = -1e9, ba = this.a;
    const goal = this.goal();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a);
      let s = Math.cos(a - this.a) * 1.2;
      for (const d of [2.5, 5.5]) {
        const x = p.x + sx * d, z = p.z + sz * d;
        let n = 0;
        const c = en.near(x, z, 1.4), R = d < 3 ? 1.5 : 2.6;
        for (let j = 0; j < c; j++) { const i = en.hash.out[j]; if (Math.hypot(en.x[i] - x, en.z[i] - z) < R + en.r[i]) n++; }
        // Keep the crowd at weapon range: avoid contact, tolerate company a little further out.
        s -= d < 3 ? Math.min(n, 10) * 3 * this.skill : Math.max(0, Math.min(n, 14) - 3) * 1.1 * this.skill;
        if (r.arena.on && Math.hypot(x - r.arena.x, z - r.arena.z) > r.arena.r - 1) s -= 14;
        if (Math.abs(x) > r.def.half - 5 || Math.abs(z) > r.def.half - 5) s -= 14;
        const f = r.q.blockTop(x, z, p.y, 1.8, 2);
        if (f > -Infinity) s -= 7;
        for (let t = 0; t < r.teles.n; t++) {
          const T = r.teles;
          if (T.shape[t] === Tele.Wave) continue;
          const dx = x - T.x[t], dz = z - T.z[t];
          if (T.shape[t] === Tele.Circle ? Math.hypot(dx, dz) < T.r[t] + 0.8 : T.shape[t] === Tele.Lane ? Math.abs(dx * Math.cos(T.yaw[t]) - dz * Math.sin(T.yaw[t])) < T.w[t] + 0.6 : Math.hypot(dx, dz) < T.r[t] && Math.cos(Math.atan2(dx, dz) - T.yaw[t]) > Math.cos(T.w[t] + 0.15)) s -= 6 * this.skill;
        }
        for (let f2 = 0; f2 < r.foes.n; f2++) if (Math.hypot(x - r.foes.x[f2], z - r.foes.z[f2]) < 1.6) s -= 5 * this.skill;
      }
      if (goal) s += (sx * goal.x + sz * goal.z) * goal.w;
      if (s > best) { best = s; ba = a; }
    }
    this.a = ba;
    it.x = Math.sin(ba); it.z = Math.cos(ba);
    this.jumpT--; this.slideT--;
    this.stuck = p.speed < 2 ? this.stuck + 1 : 0;
    if (this.stuck > 40) { this.a += 2 * this.side; this.side *= -1; this.stuck = 0; }
    let wave = false;
    for (let t = 0; t < r.teles.n; t++) if (r.teles.shape[t] === Tele.Wave) {
      const T = r.teles, rr = T.inner[t] + (T.r[t] - T.inner[t]) * (T.t[t] / T.dur[t]), d = Math.hypot(p.x - T.x[t], p.z - T.z[t]);
      if (d - rr < 3.2 && d - rr > -0.5) wave = true;
    }
    if (this.jumpT <= 0 && (this.stuck > 8 || wave || r.q.blockTop(p.x + it.x * 1.4, p.z + it.z * 1.4, p.y, 1.8, 0.45) > -Infinity)) this.jumpT = 18;
    it.jump = this.jumpT > 3;
    if (this.slideT <= -50 && p.speed > 7) this.slideT = 40;
    it.slide = this.slideT > 0;
    it.use = !!r.near && r.near.ok && (r.near.kind === 'chest' || (r.near.kind === 'gate' && r.time > this.bossAt) || (r.near.kind === 'shrine' && r.hp > r.stats.maxHp * 0.75)) && r.tickNo % 4 < 2;
    return it;
  }
  /** Direction along a planned route. Straight lines end in house walls. */
  private travel(x: number, y: number, z: number, w: number) {
    const p = this.run.player, key = x.toFixed(0) + ',' + z.toFixed(0);
    this.reach ??= new Reach(this.run.def);
    if ((--this.routeT <= 0 || key !== this.routeTo) && p.grounded) { this.route = this.reach.path(this.reach.at(p.x, p.z, p.y), this.reach.at(x, z, y)); this.routeT = 150; this.routeTo = key; }
    const R = this.route;
    while (R && R.length > 1 && Math.hypot(R[0].x - p.x, R[0].z - p.z) < 1.3) R.shift();
    const n = R?.[Math.min(2, R.length - 1)] ?? { x, y, z }, d = Math.hypot(n.x - p.x, n.z - p.z) || 1;
    if (R?.length && R[0].y - p.y > 0.42 && p.grounded && this.jumpT <= 0) this.jumpT = 18;
    return { x: (n.x - p.x) / d, z: (n.z - p.z) / d, w };
  }
  private goal(): { x: number; z: number; w: number } | null {
    const r = this.run, p = r.player;
    const to = (x: number, z: number, w: number) => { const d = Math.hypot(x - p.x, z - p.z) || 1; return { x: (x - p.x) / d, z: (z - p.z) / d, w }; };
    if (r.boss) { const e = r.en, d = Math.hypot(e.x[r.boss.i] - p.x, e.z[r.boss.i] - p.z); return to(e.x[r.boss.i], e.z[r.boss.i], d > 9 ? 5 : d < 6 ? -5 : 0); }
    if (r.time > this.bossAt && r.gate.state === 'idle') return this.travel(r.gate.x, r.gate.y, r.gate.z + 3, 9);
    let b = null, bd = 1e9;
    if (r.coins >= r.chestCost) for (const c of r.chests) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (!c.open && d < bd) { bd = d; b = c; } }
    if (b && bd < 70) return this.travel(b.x, (b as unknown as { y: number }).y, b.z, 5);
    for (let i = 0; i < r.loot.n; i++) { const d = Math.hypot(r.loot.x[i] - p.x, r.loot.z[i] - p.z) - (r.loot.kind[i] === Loot.Xp ? 0 : 3); if (d < bd) { bd = d; b = { x: r.loot.x[i], z: r.loot.z[i] }; } }
    if (b && bd < 40) return to(b.x, b.z, 3.2);
    const e = r.nearest(p.x, p.y, p.z, 30);
    return e >= 0 ? to(r.en.x[e], r.en.z[e], Math.hypot(r.en.x[e] - p.x, r.en.z[e] - p.z) > 3.5 ? 2.5 : 0) : null;
  }
  private pick() {
    const r = this.run, score = r.choices!.map((c) => (c.kind === 'weapon' ? (c.level === 1 ? 6 : 4) : c.kind === 'passive' ? ({ damage: 4, attackSpeed: 4, projectiles: 7, area: 3, crit: 3, lifeSteal: 3 } as Record<string, number>)[c.id] ?? 1.5 : 0) + c.rarity * 1.3);
    r.choose(score.indexOf(Math.max(...score)));
  }
}
