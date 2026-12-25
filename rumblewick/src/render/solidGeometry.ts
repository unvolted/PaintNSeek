import * as THREE from 'three';
import type { Solid } from '../world/solids';
import { hullPoints } from '../world/solids';

// Draws raw solids, for the test map and for plain structural pieces.
const QUADS: Record<string, number[][]> = {
  box: [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]],
  plank: [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]],
  wedge: [[0, 1, 3, 2], [0, 4, 5, 1], [2, 3, 5, 4], [0, 2, 4], [1, 5, 3]],
  gable: [[0, 1, 3, 2], [0, 4, 5, 1], [2, 3, 5, 4], [0, 2, 4], [1, 5, 3]],
};

export function solidGeometry(s: Solid): THREE.BufferGeometry {
  if (s.k === 'cyl') {
    const g = new THREE.CylinderGeometry(s.r, s.r, s.y1 - s.y0, 14).toNonIndexed();
    g.translate(s.x, (s.y0 + s.y1) / 2, s.z);
    g.computeVertexNormals(); g.deleteAttribute('uv');
    return g;
  }
  const p = hullPoints(s), v: number[] = [];
  for (const f of QUADS[s.k])
    for (let i = 1; i < f.length - 1; i++) for (const q of [f[0], f[i], f[i + 1]]) v.push(p[q * 3], p[q * 3 + 1], p[q * 3 + 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.rotateY(s.yaw); g.translate(s.x, 0, s.z);
  g.computeVertexNormals();
  return g;
}
