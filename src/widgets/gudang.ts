/** A small warehouse (metres, x right, y up) shared by the SLAM and Nav2 widgets. */
export interface Rect { x0: number; y0: number; x1: number; y1: number }

export const W = 6, H = 4;
export const rak: Rect[] = [
  // outer walls
  { x0: 0, y0: 0, x1: W, y1: 0.08 }, { x0: 0, y0: H - 0.08, x1: W, y1: H },
  { x0: 0, y0: 0, x1: 0.08, y1: H }, { x0: W - 0.08, y0: 0, x1: W, y1: H },
  // inner wall with a door
  { x0: 3.9, y0: 0, x1: 4.0, y1: 1.6 }, { x0: 3.9, y0: 2.5, x1: 4.0, y1: H },
  // shelves (aisles between them)
  { x0: 0.9, y0: 0.9, x1: 3.0, y1: 1.2 }, { x0: 0.9, y0: 2.0, x1: 3.0, y1: 2.3 },
  { x0: 0.9, y0: 3.1, x1: 2.2, y1: 3.3 },
  { x0: 4.7, y0: 0.8, x1: 5.0, y1: 3.2 },
  // a pallet
  { x0: 4.3, y0: 3.3, x1: 4.6, y1: 3.6 },
];

export function inside(x: number, y: number, list: Rect[] = rak) {
  return list.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
}

/** Distance along a ray to the first rectangle (slab method), or max. */
export function ray(ox: number, oy: number, dx: number, dy: number, max: number, list: Rect[] = rak) {
  let best = max;
  for (const r of list) {
    let tmin = -Infinity, tmax = Infinity;
    if (Math.abs(dx) < 1e-9) { if (ox < r.x0 || ox > r.x1) continue; } else {
      const a = (r.x0 - ox) / dx, b = (r.x1 - ox) / dx; tmin = Math.max(tmin, Math.min(a, b)); tmax = Math.min(tmax, Math.max(a, b));
    }
    if (Math.abs(dy) < 1e-9) { if (oy < r.y0 || oy > r.y1) continue; } else {
      const a = (r.y0 - oy) / dy, b = (r.y1 - oy) / dy; tmin = Math.max(tmin, Math.min(a, b)); tmax = Math.min(tmax, Math.max(a, b));
    }
    if (tmax >= tmin && tmin > 0 && tmin < best) best = tmin;
  }
  return best;
}

/** Read a CSS custom property from an element (falls back to grey). */
export const cssVar = (el: Element, v: string) => getComputedStyle(el).getPropertyValue(v).trim() || '#888';

export function drawRobot(ctx: CanvasRenderingContext2D, x: number, y: number, th: number, r: number, ghost = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-th);
  ctx.globalAlpha = ghost ? 0.35 : 1;
  ctx.fillStyle = '#0f6e69';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ctx.lineTo(r * Math.cos(a), r * Math.sin(a)); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e0a030'; ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 1.1, 0); ctx.stroke();
  ctx.restore();
}
