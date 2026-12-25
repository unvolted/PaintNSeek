import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { complete } from './material';

export interface Part { geo: THREE.BufferGeometry; glass: boolean }
export interface Rig { root: THREE.Object3D; clips: THREE.AnimationClip[] }

/**
 * Loads GLB files and flattens their materials into vertex data.
 * Blender material names carry extras: `brass@1~0.8` = animation part 1, glow 0.8. `glass` is drawn transparent.
 */
export class Models {
  private raw = new Map<string, { scene: THREE.Group; clips: THREE.AnimationClip[] }>();
  private cache = new Map<string, Part[]>();

  async load(names: string[], progress: (k: number) => void = () => {}) {
    const loader = new GLTFLoader(); let n = 0;
    await Promise.all(names.map(async (name) => {
      const g = await loader.loadAsync(`./models/${name}.glb`);
      this.raw.set(name, { scene: g.scene, clips: g.animations });
      progress(++n / names.length);
    }));
  }
  has(name: string) { return this.raw.has(name); }

  /** Whole model as at most two geometries: solid and glass. */
  parts(name: string): Part[] {
    const hit = this.cache.get(name);
    if (hit) return hit;
    const r = this.raw.get(name);
    if (!r) throw new Error('model not loaded: ' + name);
    r.scene.updateMatrixWorld(true);
    const solid: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [];
    r.scene.traverse((o) => { if (o instanceof THREE.Mesh) { const m = o.material as THREE.MeshStandardMaterial; (m.name.startsWith('glass') ? glass : solid).push(bake(o, o.matrixWorld)); } });
    const out: Part[] = [];
    if (solid.length) out.push({ geo: mergeGeometries(solid), glass: false });
    if (glass.length) out.push({ geo: mergeGeometries(glass), glass: true });
    this.cache.set(name, out);
    return out;
  }
  geo(name: string): THREE.BufferGeometry { return this.parts(name)[0].geo; }

  /** Skinned character with one merged mesh, or a node hierarchy for jointed bosses. */
  rig(name: string, mat: THREE.Material): Rig {
    const r = this.raw.get(name);
    if (!r) throw new Error('model not loaded: ' + name);
    const skins: THREE.SkinnedMesh[] = [];
    r.scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skins.push(o); });
    if (skins.length) {
      const g = mergeGeometries(skins.map((s) => bake(s, null)));
      const src = skins[0], bones = src.skeleton.bones;
      let rootBone: THREE.Object3D = bones[0];
      while (rootBone.parent && (rootBone.parent as THREE.Bone).isBone) rootBone = rootBone.parent;
      const arm = rootBone.parent!.clone(true), byName = new Map<string, THREE.Bone>();
      arm.traverse((o) => { if ((o as THREE.Bone).isBone) byName.set(o.name, o as THREE.Bone); });
      arm.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.visible = false; });
      const drop: THREE.Object3D[] = []; arm.traverse((o) => { if (o instanceof THREE.Mesh) drop.push(o); }); drop.forEach((d) => d.removeFromParent());
      const mesh = new THREE.SkinnedMesh(g, mat);
      mesh.bind(new THREE.Skeleton(bones.map((b) => byName.get(b.name)!), src.skeleton.boneInverses), src.bindMatrix);
      mesh.frustumCulled = false;
      const root = new THREE.Group(); root.add(arm, mesh);
      return { root, clips: r.clips };
    }
    const root = r.scene.clone(true), nodes: THREE.Object3D[] = [];
    root.traverse((o) => nodes.push(o));
    // A node with several materials arrives as a group of meshes named m_<node>. Merge them so each joint is one draw call.
    for (const o of nodes) {
      const own = o instanceof THREE.Mesh ? [o] : (o.children.filter((c) => c instanceof THREE.Mesh && c.name.startsWith('m_')) as THREE.Mesh[]);
      if (!own.length || (o instanceof THREE.Mesh && o.name.startsWith('m_'))) continue;
      const g = mergeGeometries(own.map((m) => bake(m, null)));
      if (o instanceof THREE.Mesh) { o.geometry = g; o.material = mat; o.frustumCulled = false; }
      else { own.forEach((m) => m.removeFromParent()); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; o.add(m); }
    }
    return { root, clips: r.clips };
  }
}

function bake(o: THREE.Mesh, mtx: THREE.Matrix4 | null): THREE.BufferGeometry {
  let g = o.geometry.clone();
  const mat = o.material as THREE.MeshStandardMaterial, n0 = mat.name;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
  if (g.index) g = g.toNonIndexed();
  if (mtx) g.applyMatrix4(mtx);
  const n = g.attributes.position.count, part = +(n0.match(/@(\d+)/)?.[1] ?? 0), glow = +(n0.match(/~([\d.]+)/)?.[1]?.replace(/\.$/, '') ?? 0);
  const c = new Float32Array(n * 3), a = new Float32Array(n).fill(glow), p = new Float32Array(n).fill(part);
  for (let i = 0; i < n; i++) mat.color.toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(a, 1)); g.setAttribute('aPart', new THREE.BufferAttribute(p, 1));
  return complete(g);
}
