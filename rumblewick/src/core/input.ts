/** Keyboard and mouse state. Uses pointer lock, or drag-to-look when the lock is refused. */
export class Input {
  keys = new Set<string>();
  dx = 0; dy = 0; wheel = 0;
  locked = false;
  /** Fired once per key press. */
  onKey: (code: string) => void = () => {};
  onUnlock: () => void = () => {};
  private pressed = new Set<string>();
  private dragging = false;

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      const typing = e.target instanceof HTMLInputElement;
      if (!typing && ['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && this.captured) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code); this.onKey(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (this.locked || this.dragging) { this.dx += e.movementX; this.dy += e.movementY; }
    });
    el.addEventListener('mousedown', () => { this.dragging = true; if (this.captured) this.lock(); });
    addEventListener('mouseup', () => (this.dragging = false));
    addEventListener('wheel', (e) => (this.wheel += Math.sign(e.deltaY)), { passive: true });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.el;
      if (was && !this.locked && this.captured) this.onUnlock();
    });
  }
  /** True while gameplay wants the mouse. */
  captured = false;
  capture(on: boolean) {
    this.captured = on;
    if (on) this.lock();
    else { this.dragging = false; if (document.pointerLockElement) document.exitPointerLock(); }
  }
  private lock() {
    if (this.locked) return;
    try {
      const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => {}); // refused: dragging still turns the camera
    } catch { /* same fallback */ }
  }
  down(...codes: string[]) { return codes.some((c) => this.keys.has(c)); }
  /** Pressed since the last call. */
  hit(code: string) { return this.pressed.delete(code); }
  endFrame() { this.dx = this.dy = this.wheel = 0; }
  clearHits() { this.pressed.clear(); }
}
