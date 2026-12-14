import { pointInPolygon, segmentsIntersect2D } from './polygonGeometry.js';

const distanceToSegment = (p, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z;
  const length2 = dx * dx + dz * dz;
  const t = length2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / length2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
};

// Clip to height first; use the real footprint rather than its bounding box.
export function segmentHitsCeiling(a, b, contour, bottom, top, radius = 0) {
  let low = 0, high = 1;
  const dy = b[1] - a[1];
  if (Math.abs(dy) < 1e-12) {
    if (a[1] < bottom - radius || a[1] > top + radius) return false;
  } else {
    const t1 = (bottom - radius - a[1]) / dy;
    const t2 = (top + radius - a[1]) / dy;
    low = Math.max(0, Math.min(t1, t2));
    high = Math.min(1, Math.max(t1, t2));
    if (low > high) return false;
  }
  const at = t => ({ x: a[0] + (b[0] - a[0]) * t, z: a[2] + (b[2] - a[2]) * t });
  const start = at(low), end = at(high);
  if (pointInPolygon(start, contour) || pointInPolygon(end, contour)) return true;
  return contour.some((p, i) => {
    const q = contour[(i + 1) % contour.length];
    return segmentsIntersect2D(start, end, p, q) ||
      Math.min(distanceToSegment(start, p, q), distanceToSegment(end, p, q),
        distanceToSegment(p, start, end), distanceToSegment(q, start, end)) <= radius + 1e-9;
  });
}
