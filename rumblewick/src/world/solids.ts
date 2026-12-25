import RAPIER from '@dimforge/rapier3d-compat';

/**
 * Analytic world solids. Each kind provides a Rapier collider for the player and
 * a `column` query (vertical span at x,z) for everything else. Yaw follows the
 * Three.js convention: local +z maps to (sin yaw, cos yaw).
 */
export type Solid = (
  | { k: 'box'; x: number; z: number; hx: number; hz: number; y0: number; y1: number; yaw: number }
  /** Ramp rising along local +z from y0 to y1, solid underneath. */
  | { k: 'wedge'; x: number; z: number; hx: number; hz: number; y0: number; y1: number; yaw: number }
  /** Tilted board: top is y0 at local -z and y1 at local +z, `t` thick. */
  | { k: 'plank'; x: number; z: number; hx: number; hz: number; y0: number; y1: number; t: number; yaw: number }
  /** Gable roof: ridge along local x, eaves at y0, ridge at y1. */
  | { k: 'gable'; x: number; z: number; hx: number; hz: number; y0: number; y1: number; yaw: number }
  | { k: 'cyl'; x: number; z: number; r: number; y0: number; y1: number }
) & { /** Colour for solids drawn as plain geometry. Without it the solid is invisible and a prop shows it. */ c?: string };

export interface Span { lo: number; hi: number }

/** Vertical span of the solid at (x,z), or false when the column misses it. */
export function column(s: Solid, x: number, z: number, out: Span): boolean {
  const dx = x - s.x, dz = z - s.z;
  if (s.k === 'cyl') {
    if (dx * dx + dz * dz > s.r * s.r) return false;
    out.lo = s.y0; out.hi = s.y1;
    return true;
  }
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  const lx = dx * c - dz * n, lz = dx * n + dz * c;
  if (lx < -s.hx || lx > s.hx || lz < -s.hz || lz > s.hz) return false;
  const t = (lz + s.hz) / (2 * s.hz);
  switch (s.k) {
    case 'box': out.lo = s.y0; out.hi = s.y1; break;
    case 'wedge': out.lo = s.y0; out.hi = s.y0 + (s.y1 - s.y0) * t; break;
    case 'plank': out.hi = s.y0 + (s.y1 - s.y0) * t; out.lo = out.hi - s.t; break;
    case 'gable': out.lo = s.y0; out.hi = s.y1 - (s.y1 - s.y0) * Math.abs(lz) / s.hz; break;
  }
  return true;
}

/** Horizontal bounding radius. */
export const boundR = (s: Solid) => (s.k === 'cyl' ? s.r : Math.hypot(s.hx, s.hz));

/** Corner points for the convex kinds, in local space with y absolute. */
export function hullPoints(s: Extract<Solid, { hx: number }>): number[] {
  const { hx, hz, y0, y1 } = s;
  switch (s.k) {
    case 'box': return [-hx, y0, -hz, hx, y0, -hz, -hx, y0, hz, hx, y0, hz, -hx, y1, -hz, hx, y1, -hz, -hx, y1, hz, hx, y1, hz];
    case 'wedge': return [-hx, y0, -hz, hx, y0, -hz, -hx, y0, hz, hx, y0, hz, -hx, y1, hz, hx, y1, hz];
    case 'plank': {
      const t = s.t;
      return [-hx, y0 - t, -hz, hx, y0 - t, -hz, -hx, y1 - t, hz, hx, y1 - t, hz, -hx, y0, -hz, hx, y0, -hz, -hx, y1, hz, hx, y1, hz];
    }
    case 'gable': return [-hx, y0, -hz, hx, y0, -hz, -hx, y0, hz, hx, y0, hz, -hx, y1, 0, hx, y1, 0];
  }
}

export function colliderFor(s: Solid): RAPIER.ColliderDesc {
  if (s.k === 'cyl') {
    const h = (s.y1 - s.y0) / 2;
    return RAPIER.ColliderDesc.cylinder(h, s.r).setTranslation(s.x, s.y0 + h, s.z);
  }
  const rot = { x: 0, y: Math.sin(s.yaw / 2), z: 0, w: Math.cos(s.yaw / 2) };
  if (s.k === 'box') {
    const h = (s.y1 - s.y0) / 2;
    return RAPIER.ColliderDesc.cuboid(s.hx, h, s.hz).setTranslation(s.x, s.y0 + h, s.z).setRotation(rot);
  }
  const d = RAPIER.ColliderDesc.convexHull(new Float32Array(hullPoints(s)));
  if (!d) throw new Error('degenerate solid ' + JSON.stringify(s));
  return d.setTranslation(s.x, 0, s.z).setRotation(rot);
}
