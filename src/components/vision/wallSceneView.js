import { pointInPolygon } from './polygonGeometry.js';

export function wallSceneView(wall, face, room, height) {
  const dx = wall.x2 - wall.x1, dz = wall.z2 - wall.z1;
  const length = Math.hypot(dx,dz);
  if (!length) return null;
  const span = face ? face.to - face.from : length;
  const at = face ? (face.from + face.to) / 2 : length / 2;
  const x = wall.x1 + dx / length * at, z = wall.z1 + dz / length * at;
  const side = face?.side || 1;
  const nx = -dz / length * side, nz = dx / length * side;
  const distance = Math.min(9, Math.max(2.6, span * 1.25));
  const y = Math.min(height * .5, 1.55);
  if (room?.contour?.length) {
    let last = 0;
    const start = wall.thickness / 2 + .015;
    const inside = d => pointInPolygon({ x:x+nx*d, z:z+nz*d }, room.contour, {includeBoundary:false});
    for (let d = start; d <= distance && inside(d); d += .08) last = d;
    if (last > .25) {
      const offset = Math.max(start, last - .08);
      return {target:[x,y,z], position:[x+nx*offset,Math.min(height-.16, y+.28),z+nz*offset]};
    }
  }
  return {
    target:[x,y,z],
    position:[x+nx*distance+dx/length*.7, height+distance*.35, z+nz*distance+dz/length*.7],
  };
}
