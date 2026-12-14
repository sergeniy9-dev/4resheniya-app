const EPS = .001;

// WorkspaceScene centers the apartment at (-width/2, 0, -depth/2).
export function wallFinishFaceAtScenePoint(plan, wall, point, width, depth) {
  return wallFinishFaceAtPoint(plan, wall, { x: point.x + width / 2, z: point.z + depth / 2 });
}

export function wallFinishFaces(plan, wall) {
  const dx = wall.x2 - wall.x1, dz = wall.z2 - wall.z1;
  const length = Math.hypot(dx, dz);
  if (!length) return [];
  const ux = dx / length, uz = dz / length;
  const rooms = plan.floorSurfaces || [];
  const result = [];
  for (const room of rooms) for (let index = 0; index < room.contour.length; index += 1) {
    const a = room.contour[index], b = room.contour[(index + 1) % room.contour.length];
    const ex = b.x - a.x, ez = b.z - a.z, edgeLength = Math.hypot(ex, ez);
    if (!edgeLength) continue;
    const parallel = Math.abs(dx * ez - dz * ex) / (length * edgeLength);
    const middle = { x:(a.x + b.x) / 2, z:(a.z + b.z) / 2 };
    const signed = ux * (middle.z - wall.z1) - uz * (middle.x - wall.x1);
    if (parallel > .025 || Math.abs(signed) > (wall.thickness || .12) / 2 + .08) continue;
    const ta = (a.x - wall.x1) * ux + (a.z - wall.z1) * uz;
    const tb = (b.x - wall.x1) * ux + (b.z - wall.z1) * uz;
    const from = Math.max(0, Math.min(ta, tb)), to = Math.min(length, Math.max(ta, tb));
    if (to - from < EPS) continue;
    const side = signed >= 0 ? 1 : -1;
    result.push({ id:`${wall.id}:${room.id}:${side}:${from.toFixed(3)}:${to.toFixed(3)}`, wallId:wall.id, roomId:room.id, roomName:room.name || room.displayName || 'Помещение', side, from, to });
  }
  return result;
}

export function wallFinishFaceAtPoint(plan, wall, point) {
  const dx = wall.x2 - wall.x1, dz = wall.z2 - wall.z1, length = Math.hypot(dx, dz);
  if (!length) return null;
  const ux = dx / length, uz = dz / length;
  const position = (point.x - wall.x1) * ux + (point.z - wall.z1) * uz;
  const signed = ux * (point.z - wall.z1) - uz * (point.x - wall.x1);
  const side = signed >= 0 ? 1 : -1;
  const faces = wallFinishFaces(plan, wall);
  return faces.find(face => face.side === side && position >= face.from - .03 && position <= face.to + .03)
    || null;
}
