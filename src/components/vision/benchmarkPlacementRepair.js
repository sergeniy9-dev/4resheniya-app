import { editEquipment } from './equipmentModel.js';
import { orthogonalRoutePoints } from './orthogonalRoutes.js';

// Only repair known factory placements. User-moved objects stay put.
export function repairBenchmarkPlacement(project) {
  let result = project;
  const changes = [
    ['b86-eq-washer-2', [10.46, 0, 1.52], -90, [10.46, 0, 1.44], -90],
    ['b86-eq-valve-cws', [8.90, .72, 2.58], 180, [10.62, .30, 2.20], 270],
    ['b86-eq-valve-hws', [9.30, .98, 2.58], 180, [10.62, .30, 2.65], 270],
    ['b86-eq-convector-trench', [9.25, 0, 7.56], 180, [8.3, 0, 7.56], 180],
    ['b86-eq-water-manifold', [9.55, .72, 2.72], 180, [10.62, .72, 2.40], 270],
  ];
  for (const [id, before, oldRotation, position, rotation] of changes) {
    const item = result.equipment?.find(candidate => candidate.id === id);
    if (!item || item.rotation !== oldRotation || !before.every((value, axis) => Math.abs(value - item.position[axis]) < 1e-6)) continue;
    try {
      const moved = editEquipment(result, id, { position, rotation });
      moved.routes = moved.routes.map((route, index) => JSON.stringify(route.points) === JSON.stringify(result.routes[index].points)
        ? route : { ...route, points: orthogonalRoutePoints(route.points) });
      result = moved;
    } catch {
      // A changed room may no longer fit the factory placement; preserve it.
    }
  }
  return result;
}
