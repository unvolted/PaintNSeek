import type { Run } from '../sim/run';
import { h } from './dom';

const N = 256, SIZE = 176, VIEW = 46; // metres shown from centre to edge
/** Round map that turns with the camera. The town plan is painted once from level queries. */
export class MiniMap {
  readonly root: HTMLCanvasElement; private g: CanvasRenderingContext2D; private plan: HTMLCanvasElement; private t = 1; private pulse = 0;
  constructor(private run: Run) {
    this.root = h('canvas.minimap', { width: SIZE * 2, height: SIZE * 2 }); this.g = this.root.getContext('2d')!;
    this.plan = document.createElement('canvas'); this.plan.width = this.plan.height = N;
    const g = this.plan.getContext('2d')!, im = g.createImageData(N, N), d = run.def, px = (d.half * 2) / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * px - d.half, z = (j + 0.5) * px - d.half, base = d.terrain.height(x, z), top = run.q.topAt(x, z), o = (j * N + i) * 4;
      let c = [52, 76, 88]; const k = Math.max(-0.2, Math.min(0.5, base / 30)); c = c.map((v) => v * (1 + k));
      if (top > base + 1) { const f = Math.min(1, (top - base) / 12); c = [150 + 70 * f, 120 + 70 * f, 84 + 50 * f]; } else if (d.waterAt(x, z) > base) c = [38, 122, 142];
      im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  draw(yaw: number, dt: number) {
    this.pulse += dt; this.t += dt; if (this.t < 1 / 24) return; this.t = 0;
    const g = this.g, S = SIZE, r = this.run, p = r.player, k = S / VIEW, R = S - 6;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S * 2, S * 2);
    g.save(); g.beginPath(); g.arc(S, S, R, 0, 7); g.clip(); g.fillStyle = '#101c26'; g.fillRect(0, 0, S * 2, S * 2);
    // World +x is screen left when looking along +z, so the plan is mirrored.
    g.translate(S, S); g.rotate(yaw); g.scale(-k, -k); g.translate(-p.x, -p.z);
    const w = r.def.half; g.imageSmoothingEnabled = true; g.drawImage(this.plan, -w, -w, w * 2, w * 2);
    const en = r.en; g.fillStyle = '#ff6a4d'; for (let i = 0; i < en.n; i++) if (en.alive[i] === 1 && !en.elite[i]) g.fillRect(en.x[i] - 0.5, en.z[i] - 0.5, 1, 1);
    g.fillStyle = '#ffd257'; for (let i = 0; i < en.n; i++) if (en.alive[i] === 1 && en.elite[i]) { g.beginPath(); g.arc(en.x[i], en.z[i], 1.5, 0, 7); g.fill(); }
    g.restore();
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const mark = (x: number, z: number, col: string, size: number, shape: 'box' | 'dot' | 'gate', edge = false) => {
      const dx = -(x - p.x) * k, dz = -(z - p.z) * k; let mx = dx * c - dz * s, my = dx * s + dz * c; const d = Math.hypot(mx, my), lim = R - 12;
      if (d > lim) { if (!edge) return; mx *= lim / d; my *= lim / d; }
      g.fillStyle = col; g.strokeStyle = '#140f1c'; g.lineWidth = 4; g.beginPath();
      if (shape === 'box') g.rect(S + mx - size, S + my - size * 0.75, size * 2, size * 1.5); else if (shape === 'dot') g.arc(S + mx, S + my, size, 0, 7); else { g.moveTo(S + mx - size, S + my + size); g.lineTo(S + mx - size, S + my - size * 0.4); g.arc(S + mx, S + my - size * 0.4, size, Math.PI, 0); g.lineTo(S + mx + size, S + my + size); g.closePath(); }
      g.stroke(); g.fill();
    };
    for (const q of r.chests) if (!q.open) mark(q.x, q.z, '#f2b447', 8, 'box');
    for (const q of r.shrines) if (!q.used) mark(q.x, q.z, '#b79cff', 8, 'dot');
    if (r.gate.state === 'idle' && !r.endless) mark(r.gate.x, r.gate.z, '#ff5a3c', 11 + Math.sin(this.pulse * 4) * 1.5, 'gate', true);
    if (r.boss) mark(en.x[r.boss.i], en.z[r.boss.i], '#ff3b24', 14, 'dot', true);
    g.fillStyle = '#fff6e0'; g.strokeStyle = '#140f1c'; g.lineWidth = 5; g.save(); g.translate(S, S); let a = -(p.yaw - yaw); if (!Number.isFinite(a)) a = 0; g.rotate(a); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.stroke(); g.fill(); g.restore();
    g.lineWidth = 9; g.strokeStyle = '#1b1420'; g.beginPath(); g.arc(S, S, R, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#f2b447'; g.beginPath(); g.arc(S, S, R - 1, 0, 7); g.stroke();
  }
}
