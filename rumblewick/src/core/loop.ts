export const TICK = 1 / 60;
const MAX_STEPS = 6;

/** Fixed-timestep driver. Rendering gets the interpolation factor between ticks. */
export class Loop {
  timeScale = 1;
  frameMs = 16;
  private acc = 0;
  private last = 0;
  constructor(private tick: () => void, private frame: (alpha: number, dt: number) => void) {}
  start() {
    const f = (now: number) => {
      requestAnimationFrame(f);
      const dt = Math.min(0.25, (now - (this.last || now)) / 1000);
      this.last = now;
      this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
      this.acc += dt * this.timeScale;
      let n = 0;
      while (this.acc >= TICK && n++ < MAX_STEPS) { this.tick(); this.acc -= TICK; }
      if (this.acc > TICK) this.acc = 0; // too slow to catch up: drop time instead of spiralling
      this.frame(this.acc / TICK, dt);
    };
    requestAnimationFrame(f);
  }
}
