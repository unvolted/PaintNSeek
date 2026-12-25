import * as THREE from 'three';

/** Renderer, scene and adaptive resolution. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  maxRatio = Math.min(devicePixelRatio, 1.75);
  adaptive = true;
  private ratio = this.maxRatio;
  private slow = 0; private fast = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.info.autoReset = false;
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  onResize: (aspect: number) => void = () => {};
  resize() {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(innerWidth, innerHeight);
    this.onResize(innerWidth / innerHeight);
  }
  setMaxRatio(r: number) { this.maxRatio = r; this.ratio = r; this.resize(); }
  /** Lowers resolution when frames are slow and restores it when there is room. */
  adapt(frameMs: number, dt: number) {
    if (!this.adaptive) return;
    if (frameMs > 19) { this.slow += dt; this.fast = 0; } else if (frameMs < 17.2) { this.fast += dt; this.slow = 0; } else this.slow = this.fast = 0;
    if (this.slow > 1.2 && this.ratio > 0.6) { this.ratio = Math.max(0.6, this.ratio * 0.85); this.slow = 0; this.resize(); }
    if (this.fast > 8 && this.ratio < this.maxRatio) { this.ratio = Math.min(this.maxRatio, this.ratio * 1.1); this.fast = 0; this.resize(); }
  }
  render(cam: THREE.Camera) { this.renderer.info.reset(); this.renderer.render(this.scene, cam); }
}
