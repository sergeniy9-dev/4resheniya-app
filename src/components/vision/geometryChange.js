import { reconcileRoomRegistry } from './roomIdentity.js';
import { floorSurfaces } from './surfaceCommands.js';
import { wallFinishFaces } from './wallFinishFaces.js';
import { wallRouteBindingReports } from './wallRouteBinding.js';

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const faceIdentity = face => JSON.stringify([face.wallId, face.roomId, face.side]);
const facesOf = project => {
  const plan = { ...project.geometry, floorSurfaces: floorSurfaces(project) };
  return plan.walls.flatMap(wall => wallFinishFaces(plan, wall));
};

export function planHistoryState(project) {
  const { geometry, roomRegistry, finishes, routes } = project;
  return { geometry, roomRegistry, finishes, routes };
}

export function matchesPlanHistory(project, snapshot) {
  return Boolean(snapshot && Object.keys(snapshot).every(key => same(project[key], snapshot[key])));
}

export function prepareGeometryChange(project, geometry) {
  const before = project.geometry;
  const roomRegistry = reconcileRoomRegistry(geometry, project.roomRegistry).registry;
  const next = { ...project, geometry, roomRegistry };
  const changes = [];
  const nextWalls = new Map(geometry.walls.map(wall => [wall.id, wall]));
  const changedWalls = new Set(before.walls.filter(wall => !same(wall, nextWalls.get(wall.id))).map(wall => wall.id));
  for (const wall of before.walls) {
    if (!nextWalls.has(wall.id)) changes.push({label:wall.id, message:'Стена будет удалена.'});
  }
  const openings = new Map(geometry.openings.map(opening => [opening.id, opening]));
  for (const opening of before.openings) {
    const updated = openings.get(opening.id);
    if (!updated) changes.push({label: opening.name || opening.id, message:'Проём будет удалён.'});
    else if (!same(opening, updated) || changedWalls.has(opening.wallId) || before.height !== geometry.height) {
      changes.push({label: opening.name || opening.id, message:'Геометрия проёма или его стены изменится.'});
    }
  }

  const assignments = project.finishes?.wallAssignments || [];
  if (assignments.length) {
    const oldFaces = facesOf(project), newFaces = facesOf(next);
    const preserved = new Set(newFaces.map(face => face.id));
    const claimed = new Set(assignments.filter(item => preserved.has(item.faceId)).map(item => item.faceId));
    const oldById = new Map(oldFaces.map(face => [face.id, face]));
    const wallAssignments = assignments.map(item => {
      const old = oldById.get(item.faceId);
      if (!old) return item;
      const label = `${old.roomName} · ${item.material || 'отделка стены'}`;
      if (preserved.has(item.faceId)) {
        if (changedWalls.has(item.wallId) || before.height !== geometry.height ||
          before.openings.some(opening => opening.wallId === item.wallId && !same(opening, openings.get(opening.id))) ||
          geometry.openings.some(opening => opening.wallId === item.wallId && !before.openings.some(oldOpening => oldOpening.id === opening.id))) {
          changes.push({label, message:'Площадь будет пересчитана по изменённой стене и проёмам.'});
        }
        return item;
      }
      const identity = faceIdentity(old);
      const candidates = newFaces.filter(face => faceIdentity(face) === identity);
      const uniqueSource = oldFaces.filter(face => faceIdentity(face) === identity).length === 1 &&
        assignments.filter(assignment => assignment.faceId === old.id).length === 1;
      if (uniqueSource && candidates.length === 1 && !claimed.has(candidates[0].id)) {
        const face = candidates[0];
        claimed.add(face.id);
        changes.push({label, message:'Отделка останется на той же стороне стены. Площадь будет пересчитана.'});
        return {...item, faceId:face.id, from:face.from, to:face.to};
      }
      changes.push({label, message:'Грань изменилась неоднозначно. Запись сохранится, назначение нужно проверить.'});
      return item;
    });
    next.finishes = { ...project.finishes, wallAssignments };
  }

  const oldReports = new Map(wallRouteBindingReports(project).map(row => [`${row.routeId}:${row.sectionIndex}`, row]));
  for (const row of wallRouteBindingReports(next)) {
    const previous = oldReports.get(`${row.routeId}:${row.sectionIndex}`);
    if (row.status!=='geometry-fit' && previous?.status==='geometry-fit') {
      changes.push({label:`${row.name || row.routeId} · участок ${previous.index+1}`,
        message:'Трасса останется на месте. Проверка привязки к стене устареет.', wallBinding:previous});
    }
  }
  return { project:next, changes };
}
