import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODEL_NAMES } from '../src/render/modelList';
import { HEROES } from '../src/data/heroes';
import { ENEMIES } from '../src/data/enemies';
import { SHRINES } from '../src/data/run';

const dir = 'public/models';
function gltf(name: string) {
  const b = readFileSync(`${dir}/${name}.glb`), n = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + n).toString()) as { meshes: { primitives: { indices: number }[] }[]; accessors: { count: number }[]; animations?: { name: string }[]; nodes: { name: string }[] };
}
const tris = (name: string) => { const g = gltf(name); let n = 0; for (const m of g.meshes) for (const p of m.primitives) n += g.accessors[p.indices].count / 3; return n; };

describe('models', () => {
  it('list and folder agree', () => expect(readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).sort()).toEqual([...MODEL_NAMES].sort()));
  it('heroes have all clips and stay under 3000 triangles', () => {
    for (const h of HEROES) { expect(gltf(h.id).animations!.map((a) => a.name).sort()).toEqual(['death', 'hit', 'idle', 'jump', 'run', 'slide']); expect(tris(h.id)).toBeLessThanOrEqual(3000); }
  });
  it('enemies stay under 600 and bosses under 8000 triangles', () => { for (const e of ENEMIES) expect(tris(e.id), e.id).toBeLessThanOrEqual(e.move === 'boss' ? 8000 : 600); });
  it('boss joints used by the renderer exist', () => {
    const c = gltf('clock').nodes.map((n) => n.name), p = gltf('piano').nodes.map((n) => n.name);
    for (const n of ['body', 'pendulum', 'hand_long', 'hand_short', 'hatL', ...Array.from({ length: 8 }, (_, i) => [`hip${i}`, `knee${i}`]).flat()]) expect(c).toContain(n);
    for (const n of ['body', 'lid', 'jaw', 'leg0', 'leg3', 'key0', 'key9']) expect(p).toContain(n);
  });
  it('every shrine has a model', () => { for (const s of Object.keys(SHRINES)) expect(MODEL_NAMES).toContain('shrine_' + s); });
});
