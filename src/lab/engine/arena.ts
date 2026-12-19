/**
 * 2D world for driving machines, in the ROS ground plane (x forward, y left, metres).
 * In three.js the same point is (x, height, -y). Used for collisions, /scan and /range.
 */
export interface Box { x: number; y: number; w: number; h: number }  // centre + size, axis-aligned
export interface Circle { x: number; y: number; r: number }
export interface Arena { half: number; boxes: Box[]; circles: Circle[] }

export function defaultArena(): Arena {
  const half = 2.2;
  return {
    half,
    boxes: [
      { x: 0, y: half, w: 2 * half, h: 0.06 }, { x: 0, y: -half, w: 2 * half, h: 0.06 },
      { x: half, y: 0, w: 0.06, h: 2 * half }, { x: -half, y: 0, w: 0.06, h: 2 * half },
      { x: 1.1, y: 0.75, w: 0.5, h: 0.4 }, { x: -1.0, y: -1.15, w: 0.6, h: 0.3 },
      { x: -1.25, y: 1.05, w: 0.35, h: 0.35 }, { x: 0.9, y: -1.3, w: 0.3, h: 0.7 },
    ],
    circles: [{ x: 1.5, y: -0.25, r: 0.15 }, { x: -0.2, y: 1.55, r: 0.12 }],
  };
}

export const isWall = (b: Box) => b.w > 1 || b.h > 1;

/** Distance along a unit ray to the first obstacle, or `max`. */
export function rayHit(a: Arena, ox: number, oy: number, dx: number, dy: number, max: number) {
  let best = max;
  for (const b of a.boxes) {
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.h / 2, y1 = b.y + b.h / 2;
    let tmin = -Infinity, tmax = Infinity;
    if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) continue; } else {
      const p = (x0 - ox) / dx, q = (x1 - ox) / dx; tmin = Math.max(tmin, Math.min(p, q)); tmax = Math.min(tmax, Math.max(p, q));
    }
    if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) continue; } else {
      const p = (y0 - oy) / dy, q = (y1 - oy) / dy; tmin = Math.max(tmin, Math.min(p, q)); tmax = Math.min(tmax, Math.max(p, q));
    }
    if (tmax >= tmin && tmin > 0 && tmin < best) best = tmin;
  }
  for (const c of a.circles) {
    const fx = ox - c.x, fy = oy - c.y;
    const b = fx * dx + fy * dy, cc = fx * fx + fy * fy - c.r * c.r, disc = b * b - cc;
    if (disc >= 0) { const t = -b - Math.sqrt(disc); if (t > 0 && t < best) best = t; }
  }
  return best;
}

/** Would a robot of radius r at (x, y) overlap anything? */
export function collides(a: Arena, x: number, y: number, r: number) {
  for (const b of a.boxes) {
    const cx = Math.max(b.x - b.w / 2, Math.min(x, b.x + b.w / 2));
    const cy = Math.max(b.y - b.h / 2, Math.min(y, b.y + b.h / 2));
    if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
  }
  return a.circles.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 < (r + c.r) ** 2);
}
