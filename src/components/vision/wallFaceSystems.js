import { deviceBoxPlacement } from './deviceBox.js';

export function wallFaceSystems(project, face) {
  const wall = project.geometry.walls.find(item => item.id === face.wallId);
  if (!wall) return { devices: [], routes: [], warnings: [] };
  const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
  const ux = (wall.x2 - wall.x1) / length, uz = (wall.z2 - wall.z1) / length;
  const local = point => [(point[0] - wall.x1) * ux + (point[2] - wall.z1) * uz, point[1], (ux * (point[2] - wall.z1) - uz * (point[0] - wall.x1)) * face.side];
  const thickness = wall.thickness || .12;
  const warnings = [];
  const devices = (project.devices || []).flatMap(device => {
    if (device.equipmentId || device.baseboardId || device.virtualEquipmentPort || device.virtualBaseboardPort) return [];
    const point = local(device.point);
    const explicit = device.mountingBox?.faceId === face.id;
    // Never borrow a device from the reverse side or another explicit face.
    if (device.mountingBox && !explicit) return [];
    const facing = (-uz * face.side) * Math.sin(device.rotation) + (ux * face.side) * Math.cos(device.rotation);
    const near = point[0] >= face.from && point[0] <= face.to && point[1] >= 0 && point[1] <= project.geometry.height && point[2] >= thickness / 2 - .01 && point[2] <= thickness / 2 + .15 && facing > .9;
    if (!near && !explicit) return [];
    let warning = '';
    if (explicit) warning = deviceBoxPlacement(device, project.geometry, [face]).error || '';
    if (warning) warnings.push(`${device.name}: ${warning}`);
    return [{ device, u: point[0], y: point[1], warning, located: near, binding: explicit ? 'Монтажная привязка' : 'По положению на плане' }];
  });
  const ids = new Set(devices.map(item => item.device.id));
  const routes = (project.routes || []).filter(route => ids.has(route.sourceId) || ids.has(route.destinationId) || route.installationSections?.some(section => section.faceId === face.id)).map(route => {
    const segments = [];
    for (let i = 1; i < route.points.length; i++) {
      const a = local(route.points[i - 1]), b = local(route.points[i]);
      let lo = 0, hi = 1;
      for (const [axis, min, max] of [[0, face.from, face.to], [1, 0, project.geometry.height], [2, 0, thickness / 2 + .15]]) {
        const delta = b[axis] - a[axis];
        if (Math.abs(delta) < 1e-10) { if (a[axis] < min || a[axis] > max) { hi = -1; break; } }
        else { const t = (min - a[axis]) / delta, u = (max - a[axis]) / delta; lo = Math.max(lo, Math.min(t, u)); hi = Math.min(hi, Math.max(t, u)); }
      }
      if (hi > lo) segments.push([lo, hi].map(t => a.map((v, axis) => v + (b[axis] - v) * t)));
    }
    const totalLength = route.points.slice(1).reduce((sum, point, i) => sum + Math.hypot(...point.map((value, axis) => value - route.points[i][axis])), 0);
    return { route, segments, totalLength };
  });
  return { devices, routes, warnings };
}
