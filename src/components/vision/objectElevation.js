import {floorSurfaces} from './surfaceCommands.js';
import {surfaceFloorLevels} from './floorElevation.js';
import {pointInPolygon} from './polygonGeometry.js';
import {validRouteElevation} from './engineeringDatum.js';
import {isSewerRiser} from './engineeringSystems.js';

// Derived from the actual room construction. No second saved register of levels.
export function objectElevationContext(project, point, rooms=floorSurfaces(project)) {
  const room=Array.isArray(point)?rooms.find(r=>pointInPolygon({x:point[0],z:point[2]},r.contour,{includeBoundary:true})):null;
  const levels=room?surfaceFloorLevels(room.surfaceId||`floor:${room.id}`,project.surfaceFinishes):null;
  const floorMm=Number.isFinite(levels?.finishedMm)?levels.finishedMm:null;
  const projectMm=Number.isFinite(point?.[1])?point[1]*1000:null;
  return {room,levels,floorMm,projectMm,localMm:floorMm!==null&&projectMm!==null?projectMm-floorMm:null,
    mode:floorMm===null?'unavailable':levels.explicit?'explicit':'legacy'};
}

export function resolveObjectElevation(project, point, heightMm, reference='floor') {
  if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite)||!Number.isFinite(heightMm))throw Error('Задайте численную отметку в миллиметрах.');
  if(!['floor','project'].includes(reference))throw Error('Неизвестная база высоты.');
  const context=objectElevationContext(project,point);
  if(reference==='floor'&&context.floorMm===null)throw Error('Не определён чистый пол в этой точке. Сначала задайте помещение и состав пола.');
  const y=Number(((heightMm+(reference==='floor'?context.floorMm:0))/1000).toFixed(6));
  if(!validRouteElevation(y,project.geometry.height))throw Error('Отметка выходит за технический диапазон модели.');
  return [point[0],y,point[2]];
}

// These envelopes may deliberately pass through the floor. Their embedding is
// not approved by this helper: it needs a separate construction/mounting check.
export function equipmentVerticalIssue(project,item,position=item.position,rooms) {
  const context=objectElevationContext(project,position,rooms);
  if(context.floorMm===null)return 'Не определён уровень пола помещения. Проверьте состав пола.';
  if(item.type!=='convector-trench'&&!isSewerRiser(item.type)&&position[1]*1000<context.floorMm-.001)
    return 'Низ оборудования ниже чистого пола. Согласуйте высоту с полом помещения.';
  return '';
}
