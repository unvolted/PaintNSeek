import * as THREE from 'three';
import type { Models } from './models';
import { LevelView } from './levelView';
import { flatMaterial, shared } from './material';
import { Batch } from './instances';
import { menuDiorama } from '../world/diorama';
import { damp } from '../core/math';

/** Backdrop for the menus: a small quay with the chosen hero and a few restless teapots. */
export class MenuScene {
  readonly cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 400);
  private level: LevelView | null = null; private group = new THREE.Group(); private heroRoot: THREE.Object3D | null = null; private mixer: THREE.AnimationMixer | null = null; private heroId = '';
  private crowd: Batch[] = []; private t = 0; private mode: 'menu' | 'select' | null = null; private pos = new THREE.Vector3(); private look = new THREE.Vector3(); private lookNow = new THREE.Vector3(0, 1.4, 0); private fresh = true; private mat = flatMaterial();
  constructor(private models: Models, private scene: THREE.Scene) {
    this.crowd = ['teapot', 'umbrella', 'candlestick', 'slipper'].map((n) => { const b = new Batch(models.geo(n), 20, n); this.group.add(b.mesh); return b; });
  }
  resize(a: number) { this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  show(mode: 'menu' | 'select' | null, hero = 'maud') {
    this.mode = mode;
    if (!mode) { this.level?.dispose(this.scene); this.level = null; this.scene.remove(this.group); this.fresh = true; return; }
    if (!this.level) { this.level = new LevelView(menuDiorama(), this.models, this.scene, true); this.scene.add(this.group); this.wantShadow = true; }
    this.hero(hero);
  }
  wantShadow = false;
  hero(id: string) {
    if (id === this.heroId) return; this.heroId = id; this.heroRoot?.removeFromParent();
    const { root, clips } = this.models.rig(id, this.mat); this.heroRoot = root; this.group.add(root); root.rotation.y = 0.15;
    this.mixer = new THREE.AnimationMixer(root); const idle = clips.find((c) => c.name === 'idle'); if (idle) this.mixer.clipAction(idle).play();
  }
  update(dt: number) {
    this.t += dt; shared.uTime.value = this.t; if (!this.mode) return;
    const sel = this.mode === 'select'; this.level?.update(this.t); this.mixer?.update(dt);
    this.pos.set(sel ? -0.1 : -2.1 + Math.sin(this.t * 0.13) * 0.5, sel ? 1.7 : 1.9, sel ? 5.6 : 8.2); this.look.set(sel ? 0 : -2.3, sel ? 1.15 : 1.9, 0);
    const k = this.fresh ? 1 : damp(4, dt); this.fresh = false; this.cam.position.lerp(this.pos, k); this.lookNow.lerp(this.look, k); this.cam.lookAt(this.lookNow);
    if (this.heroRoot) this.heroRoot.rotation.y = 0.15 + Math.sin(this.t * 0.4) * 0.25;
    this.crowd.forEach((b, q) => { b.begin(); for (let i = 0; i < 6; i++) { const a = i * 1.9 + q * 0.8, d = 6 + ((i * 7 + q * 3) % 9), x = Math.sin(a) * d * 0.9 + 2, z = -3 - Math.abs(Math.cos(a)) * d; b.add(x, q === 1 ? 2.6 + Math.sin(this.t + i) * 0.4 : 0, z, Math.atan2(-x, -z) + Math.sin(this.t + i) * 0.3, 1, 1, this.t * (5 + (i % 3)) + i * 2); } b.end(); });
  }
}
