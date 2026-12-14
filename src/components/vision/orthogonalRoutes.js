const EPSILON = 1e-7;
const samePoint = (a, b) => a.every((value, axis) => Math.abs(value - b[axis]) < EPSILON);
const changedAxes = (a, b) => a.reduce((count, value, axis) => count + (Math.abs(value - b[axis]) >= EPSILON ? 1 : 0), 0);

export function orthogonalRoutePoints(points = [], { preserveSlope = false } = {}) {
  if (!Array.isArray(points) || points.length < 2) return points;
  const result = [[...points[0]]];
  for (const target of points.slice(1)) {
    const start = result.at(-1);
    // Orthogonality in plan must not turn a gravity run into a vertical drop.
    // Distribute the given height difference over the X/Z leg lengths. Explicit
    // vertical legs (no plan displacement) remain vertical.
    const dx = Math.abs(target[0] - start[0]), dz = Math.abs(target[2] - start[2]);
    const candidates = preserveSlope && dx + dz > EPSILON ? [
      [target[0], start[1] + (target[1] - start[1]) * dx / (dx + dz), start[2]],
      [...target],
    ] : [
      [start[0], target[1], start[2]],
      [target[0], target[1], start[2]],
      [...target],
    ];
    for (const point of candidates) {
      if (!samePoint(result.at(-1), point)) result.push(point);
    }
  }
  if (preserveSlope) return result;
  return result.filter((point, index, all) => {
    if (index === 0 || index === all.length - 1) return true;
    return changedAxes(all[index - 1], all[index + 1]) > 1;
  });
}

export function routeIsOrthogonal(route) {
  return Boolean(route?.points?.slice(1).every((point, index) => changedAxes(route.points[index], point) <= 1));
}
