/** Things that happened in the simulation, for rendering and audio. */
export enum E {
  Hit, Kill, Hurt, Xp, Coin, Heal, Magnet, LevelUp, Jump, Land, SlideOn, SlideOff, Splash,
  Fire, Bolt, Blast, Cone, Pop, Chest, Shrine, Item, Smash, Elite, BossWarn, BossHere, BossPhase, BossDead, Slam, Beat,
  Revive, Endless, Rush, Dead, Shoot, Skid, Clock,
}
const STRIDE = 8, CAP = 1500;

/** Flat ring of event records: type + 7 numbers. Dropped when full, never grows. */
export class Events {
  n = 0;
  readonly d = new Float32Array(CAP * STRIDE);
  push(t: E, x = 0, y = 0, z = 0, a = 0, b = 0, c = 0, e = 0) {
    if (this.n >= CAP) return;
    const o = this.n++ * STRIDE, d = this.d;
    d[o] = t; d[o + 1] = x; d[o + 2] = y; d[o + 3] = z; d[o + 4] = a; d[o + 5] = b; d[o + 6] = c; d[o + 7] = e;
  }
  /** Visit every record, then empty the buffer. */
  drain(f: (t: E, x: number, y: number, z: number, a: number, b: number, c: number, e: number) => void) {
    const d = this.d;
    for (let i = 0, o = 0; i < this.n; i++, o += STRIDE) f(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7]);
    this.n = 0;
  }
}
