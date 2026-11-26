import { CABINET_DIMENSIONS } from './cabinetGeometry.js';

// Interactive placement: the pointer chooses the face, never the project centre.
export function placeWallDevice(plan, pointer, height, previous = null, type = previous?.type) {
  const free = { point: [pointer.x, height, pointer.z], rotation: previous?.rotation ?? 0 };
  const size = CABINET_DIMENSIONS[type];
  const halfWidth = size ? size[0] / 2 : 0;
  const halfHeight = size ? size[1] / 2 : 0;
  const candidates = [];
  for (const wall of plan.walls) {
    const dx = wall.x2 - wall.x1, dz = wall.z2 - wall.z1;
    const length = Math.hypot(dx, dz);
    if (length < 1e-6 || !(wall.thickness > 0)) continue;
    const ux = dx / length, uz = dz / length, nx = -uz, nz = ux;
    const along = (pointer.x - wall.x1) * ux + (pointer.z - wall.z1) * uz;
    // Do not pull an item around a wall end or into an opening.
    if (along < halfWidth || along > length-halfWidth) continue;
    const signed = (pointer.x - wall.x1) * nx + (pointer.z - wall.z1) * nz;
    const distance = Math.abs(Math.abs(signed) - wall.thickness / 2);
    if (distance > .15 || height-halfHeight < 0 || height+halfHeight > (wall.height ?? plan.height)) continue;
    if ((plan.openings ?? []).some(o => o.wallId === wall.id &&
      along+halfWidth >= o.position - .04 && along-halfWidth <= o.position + o.width + .04 &&
      height+halfHeight >= (o.sillHeight ?? 0) - .04 && height-halfHeight <= (o.sillHeight ?? 0) + o.height + .04)) continue;
    let side = Math.sign(signed);
    if (Math.abs(signed) < .005) {
      // At the axis retain an existing item's side; a new item is ambiguous.
      if (!previous) continue;
      side = Math.sign(Math.sin(previous.rotation) * nx + Math.cos(previous.rotation) * nz);
      if (!side) continue;
    }
    const offset = side * (wall.thickness / 2 + (size ? size[2]/2+.001 : .04));
    candidates.push({ distance, wallId: wall.id, point: [wall.x1 + ux * along + nx * offset, height, wall.z1 + uz * along + nz * offset], rotation: Math.atan2(nx * side, nz * side) });
  }
  candidates.sort((a, b) => a.distance - b.distance || String(a.wallId).localeCompare(String(b.wallId)));
  const best = candidates[0];
  return best ? { point: best.point, rotation: best.rotation } : free;
}
