import { OPENING_TYPES } from '../../data/openingTypes.js';
import { floorSurfaces } from './surfaceCommands.js';
import { wallFinishFaces } from './wallFinishFaces.js';
import {wallFinishIntervals,wallFaceLevels} from './wallFinishElevation.js';

// Integrate the union of openings so intersecting holes are deducted only once.
export function wallFinishArea(geometry, face, heightM, bottomM = 0) {
  const wall = geometry.walls.find(item => item.id === face.wallId);
  if (!wall || ![face.from, face.to, heightM].every(Number.isFinite) || face.to <= face.from || heightM <= 0) {
    throw new Error('Проверьте границы поверхности и высоту отделки.');
  }
  const height = Math.min(heightM, wall.height??geometry.height);
  const bottom=Math.max(0,bottomM);
  if(!Number.isFinite(bottomM))throw Error('Проверьте отметку низа отделки.');
  if(height<=bottom)return 0;
  const holes = (geometry.openings || []).filter(item => item.wallId === wall.id).map(item => {
    const type = OPENING_TYPES[item.type] || OPENING_TYPES.door;
    const sill = item.sillHeight ?? type.defaultSill;
    return { from: Math.max(face.from, item.position), to: Math.min(face.to, item.position + (item.width || type.defaultWidth)),
      bottom: Math.max(bottom, sill), top: Math.min(height, sill + (item.height || type.defaultHeight)) };
  }).filter(hole => hole.to > hole.from && hole.top > hole.bottom);
  const xs = [...new Set([face.from, face.to, ...holes.flatMap(hole => [hole.from, hole.to])])].sort((a, b) => a - b);
  let area = 0;
  for (let i = 1; i < xs.length; i++) {
    const x = (xs[i - 1] + xs[i]) / 2;
    const spans = holes.filter(hole => x > hole.from && x < hole.to).sort((a, b) => a.bottom - b.bottom);
    let end = bottom, removed = 0;
    for (const hole of spans) {
      removed += Math.max(0, hole.top - Math.max(end, hole.bottom));
      end = Math.max(end, hole.top);
    }
    area += (xs[i] - xs[i - 1]) * (height - bottom - removed);
  }
  return Math.max(0, area);
}

export function wallFinishZones(assignment, roomHeight) {
  const split = assignment?.splitFinish;
  if (!split?.enabled || !Number.isFinite(split.heightM) || split.heightM <= 0 || split.heightM >= roomHeight) {
    return [{ ...assignment, heightM: Math.min(Number(assignment?.heightM) || roomHeight, roomHeight), zone: 'all' }];
  }
  const boundary = Math.min(split.heightM, roomHeight);
  return [
    { ...assignment, heightM: boundary, zone: 'lower' },
    { ...assignment, ...split, texture:split.texture, heightM: roomHeight - boundary, zone: 'upper', splitFinish: undefined },
  ];
}

export function wallFinishQuantities(project) {
  if (!project.geometry?.walls) return { rows: [], warnings: [] };
  const plan = { ...project.geometry, floorSurfaces: floorSurfaces(project) };
  const faces = plan.walls.flatMap(wall => wallFinishFaces(plan, wall));
  const assignments = project.finishes?.wallAssignments || [];
  const rows = [], warnings = [];
  for (const assignment of assignments) {
    // A preparation-only record is not a decorative material assignment.
    if (assignment.inheritFinish || !assignment.material || !assignment.finishType) continue;
    const face = faces.find(item => item.id === assignment.faceId);
    let error = '';
    if (!face) error = 'Назначение не связано с текущей гранью комнаты. Выберите поверхность заново.';
    else if (assignments.filter(item => item.faceId === face.id).length > 1 && !assignment.splitFinish) error = 'Для поверхности сохранено несколько назначений. Уточните материал в редакторе.';
    else if (assignment.heightM > plan.height && assignment.heightM > wallFaceLevels(project,face).clearHeightM) error = 'Высота отделки превышает высоту помещения. Уточните параметры.';
    if (error) {
      warnings.push({ code: 'wall-finish-binding', message: `${assignment.wallId}: ${error}`, source: { entityType: 'wall', entityId: assignment.wallId } });
      continue;
    }
    if(wallFaceLevels(project,face).floorM<0)warnings.push({code:'wall-finish-elevation',message:`${assignment.wallId}: пол ниже основания стены; участок ниже общего нуля не смоделирован и не включён в площадь.`,source:{entityType:'wall',entityId:assignment.wallId}});
    for (const zone of wallFinishIntervals(project,face,assignment)) {
      const area=wallFinishArea(plan,face,zone.topM,zone.bottomM);
      rows.push({ face, assignment: zone, area:Math.max(0,area), zone: zone.zone });
    }
  }
  return { rows, warnings };
}

export function resetWallFinish(finishes, faceId, height) {
  return { ...finishes, wallAssignments: (finishes.wallAssignments || []).flatMap(item => {
    if (item.faceId !== faceId) return [item];
    if (!item.preparation && !item.boxWork?.length) return [];
    return [{ ...item, inheritFinish: true, heightM: height }];
  }) };
}

// Copy only decorative properties. Each face keeps its own preparation and box work.
export function applyFinishToUnassignedFaces(finishes, sourceFaceId, faces) {
  const assignments = finishes.wallAssignments || [];
  const source = assignments.find(item => item.faceId === sourceFaceId && !item.inheritFinish);
  if (!source?.material) return finishes;
  const properties = ['finishType', 'material', 'color', 'heightM', 'fullHeight', 'tileWidthMm', 'tileHeightMm', 'jointMm', 'rollWidthM', 'rollLengthM', 'repeatMm', 'matchType', 'batch', 'splitFinish', 'texture'];
  const decoration = Object.fromEntries(properties.filter(key => source[key] !== undefined).map(key => [key, source[key]]));
  const changes = faces.filter(face => face.roomId === source.roomId && face.id !== sourceFaceId).flatMap(face => {
    const existing = assignments.find(item => item.faceId === face.id);
    if (existing?.material && existing.finishType && !existing.inheritFinish) return [];
    return [{ ...existing, ...decoration, inheritFinish: false, faceId: face.id, wallId: face.wallId, roomId: face.roomId, side: face.side, from: face.from, to: face.to }];
  });
  const changed = new Set(changes.map(item => item.faceId));
  return { ...finishes, wallAssignments: [...assignments.filter(item => !changed.has(item.faceId)), ...changes] };
}
