import {validRoutePoint} from './engineeringDatum.js';
import { equipmentPorts } from './equipmentModel.js';
import { validateSegmentReplacement } from './routeGeometryReview.js';
import { orthogonalRoutePoints } from './orthogonalRoutes.js';
import {validateRoutePurpose,routePortPurposeIssue} from './engineeringSystems.js';
import {validateShowerSource} from './showerDrainLink.js';
export const SERVICE_KINDS = ['pipe-cws', 'pipe-hws', 'pipe-heating', 'pipe-sewer', 'vent', 'cable-data'];
export const SERVICE_SYSTEMS = [
  { kind: 'pipe-cws', id: 'cws', label: 'ХВС', color: '#69b5ea' },
  { kind: 'pipe-hws', id: 'hws', label: 'ГВС', color: '#ed8275' },
  { kind: 'pipe-heating', id: 'heating', label: 'Отопление', color: '#d99564' },
  { kind: 'pipe-sewer', id: 'sewer', label: 'Канализация', color: '#b19bca' },
  { kind: 'vent', id: 'vent', label: 'Вентиляция', color: '#9dbbb2' },
  { kind: 'cable-data', id: 'data', label: 'СКС', color: '#8ebc79' },
];
const FIELDS = ['name', 'material', 'installation', 'protection', 'source', 'destination', 'covering', 'hiddenWorkStatus', 'hiddenWorkAct'];
const HIDDEN_WORK_STATUSES = new Set(['not-required', 'planned', 'ready', 'accepted']);
const samePoint = (a, b) => a.every((value, index) => Math.abs(value - b[index]) < 1e-7);
const pointValid = validRoutePoint;
export const isServiceRoute = route => SERVICE_KINDS.includes(route?.kind);
export const serviceSystem = route => SERVICE_SYSTEMS.find(system => system.kind === route.kind);
export const serviceRoutePoints = (route, points) => orthogonalRoutePoints(points, {
  preserveSlope: route.kind === 'pipe-sewer' && route.purpose !== 'condensate-pumped',
});
const editedPoints=(route,points)=>route.points.slice(1).every((p,i)=>Math.abs(p[0]-route.points[i][0])<1e-7 || Math.abs(p[2]-route.points[i][2])<1e-7)?serviceRoutePoints(route,points):points;

function checkedRoute(route, height, requireDiameter) {
  validateRoutePurpose(route||{});
  validateShowerSource(route||{});
  if (route?.installationSections !== undefined) validateInstallationSections(route.installationSections);
  if (!route || !isServiceRoute(route)) throw new Error('Выберите инженерную трассу.');
  for (const field of ['sourcePort','destinationPort']) {
    const ref=route[field];
    if(ref!=null && (!ref || typeof ref!=='object' || !['equipmentId','portId'].every(key=>typeof ref[key]==='string' && ref[key].length>0 && ref[key].length<=120))) throw new Error('Некорректная ссылка на порт трассы.');
  }
  if (typeof route.id !== 'string' || !route.id || route.id.length > 120) throw new Error('Некорректный идентификатор трассы.');
  if (!Number.isFinite(height) || height <= 0) throw new Error('Проверьте высоту помещения.');
  if (!FIELDS.every(field => route[field] === undefined || (typeof route[field] === 'string' && route[field].length <= 160))) throw new Error('Свойства трассы должны быть текстом до 160 символов.');
  if (route.hiddenWorkStatus !== undefined && !HIDDEN_WORK_STATUSES.has(route.hiddenWorkStatus)) throw new Error('Проверьте статус скрытых работ.');
  if (route.mountingDepthMm !== undefined && (!Number.isFinite(route.mountingDepthMm) || route.mountingDepthMm < 0 || route.mountingDepthMm > 2000)) throw new Error('Глубина прокладки должна быть от 0 до 2000 мм.');
  if (!Array.isArray(route.points) || route.points.length < 2 || route.points.length > 200 || !route.points.every(point => pointValid(point, height))) throw new Error('Нужны от 2 до 200 точек в пределах модели и высоты помещения.');
  if ((requireDiameter || route.diameterMm !== undefined) && (!Number.isFinite(route.diameterMm) || route.diameterMm < 5 || route.diameterMm > 500)) throw new Error('Укажите диаметр от 5 до 500 мм.');
  return route;
}
export function validateServiceRoute(route, height) {
  if (route?.origin !== 'service') throw new Error('Неизвестное происхождение инженерной трассы.');
  return checkedRoute(route, height, true);
}
function validated(project, route) {
  if (!Array.isArray(project.routes) || project.routes.length > 500) throw new Error('Допускается не более 500 трасс.');
  if (new Set(project.routes.map(item => item.id)).size !== project.routes.length) throw new Error('Идентификаторы трасс должны быть уникальны.');
  checkedRoute(route, project.geometry.height, route.origin === 'service');
  for(const field of ['sourcePort','destinationPort']){
    const ref=route[field];if(!ref)continue;
    const item=(project.equipment||[]).find(e=>e.id===ref.equipmentId);
    const port=item&&equipmentPorts(item).find(p=>p.id===ref.portId);
    if(port){const message=routePortPurposeIssue(route,port,item,field);if(message)throw Error(message);}
  }
  return project;
}
export function createServiceRoute(project, kind, points, id, options={}) {
  if (!Array.isArray(points)) throw new Error('Добавьте точки трассы на плане.');
  if (!options || typeof options !== 'object' || Array.isArray(options) ||
      Object.keys(options).some(key=>!['purpose','orthogonal','sourcePort','destinationPort'].includes(key)) ||
      (options.orthogonal !== undefined && typeof options.orthogonal !== 'boolean')) {
    throw Error('Неизвестные параметры новой трассы.');
  }
  const route = {
    id, origin: 'service', kind,...(options.purpose?{purpose:options.purpose}:{}),
    name: (SERVICE_SYSTEMS.find(system => system.kind === kind)?.label || 'Трасса') + ' ' + (project.routes.filter(item => item.kind === kind).length + 1),
    material: '', installation: '', protection: '', source: '', destination: '', diameterMm: 25,
    covering: '', mountingDepthMm: 0, hiddenWorkStatus: 'planned', hiddenWorkAct: '',
    points: points.map(point => Array.isArray(point) ? [...point] : point),
  };
  validateServiceRoute(route, project.geometry.height);
  route.points = route.points.filter((point,index,all)=>!index || !samePoint(point,all[index-1]));
  if (options.orthogonal !== false) route.points = serviceRoutePoints(route, route.points);
  validateServiceRoute(route, project.geometry.height);
  const system = {'pipe-cws':'cws','pipe-hws':'hws','pipe-heating':'heating','pipe-sewer':'sewer',vent:'vent','cable-data':'data'}[kind];
  const ports=(project.equipment || []).flatMap(equipmentPorts);
  for (const [field,point] of [['sourcePort',route.points[0]],['destinationPort',route.points.at(-1)]]) {
    const selected = options[field];
    if (selected === null) continue;
    const matches=ports.filter(port=>port.system===system && port.point.every((v,i)=>Math.abs(v-point[i])<1e-7));
    if (selected !== undefined) {
      const port = matches.find(port=>port.equipmentId === selected?.equipmentId && port.id === selected?.portId);
      if (!port) throw Error('Конец трассы не совпадает с выбранным портом.');
      route[field] = {equipmentId:port.equipmentId,portId:port.id};
      continue;
    }
    if(matches.length>1) throw new Error('В точке несколько совместимых портов. Разнесите их или выберите другой конец трассы.');
    if(matches.length===1) route[field]={equipmentId:matches[0].equipmentId,portId:matches[0].id};
  }
  return validated({ ...project, routes: [...project.routes, route] }, route);
}
export function editServiceRoute(project, id, patch) {
  const current = project.routes.find(route => route.id === id && isServiceRoute(route));
  if (!current) throw new Error('Инженерная трасса не найдена.');
  if (!patch || Object.keys(patch).some(key => ![...FIELDS, 'purpose', 'diameterMm', 'mountingDepthMm', 'points', 'sourcePort', 'destinationPort', 'sourceShowerId', 'installationSections'].includes(key))) throw new Error('Неизвестное свойство трассы.');
  if (patch.installationSections !== undefined) patch = {...patch, installationSections: validateInstallationSections(patch.installationSections)};
  const next = { ...current, ...patch };
  checkedRoute(next, project.geometry.height, current.origin === 'service');
  const route = { ...next, points: next.points.map(point => [...point]) };
  if ((patch.points && JSON.stringify(current.points)!==JSON.stringify(route.points)) || (patch.diameterMm!==undefined && patch.diameterMm!==current.diameterMm) || (patch.purpose!==undefined && patch.purpose!==current.purpose)) {
    if(['accepted','ready'].includes(current.hiddenWorkStatus))route.hiddenWorkStatus='planned';
  }
  return validated({ ...project, routes: project.routes.map(item => item.id === id ? route : item) }, route);
}
export function moveServicePoint(project, id, index, point) {
  const route = project.routes.find(item => item.id === id && isServiceRoute(item));
  if (!route || !Number.isInteger(index) || !route.points[index]) throw new Error('Точка не найдена.');
  if (index === 0 && route.sourceShowerId) {
    throw Error('Начало трубы привязано к трапу. Измените подключение в редакторе душевой.');
  }
  if (!pointValid(point, project.geometry.height)) throw Error('Точка вне допустимого диапазона модели.');
  return editServiceRoute(project, id, { points: editedPoints(route, route.points.map((old, i) => i === index ? point : old)), ...(index===0 ? {sourcePort:null} : index===route.points.length-1 ? {destinationPort:null} : {}) });
}
export function moveServiceSegment(project, id, segmentIndex, point) {
  const route = project.routes.find(item => item.id === id && isServiceRoute(item));
  const start = route?.points?.[segmentIndex], end = route?.points?.[segmentIndex + 1];
  if (!start || !end) throw new Error('Участок трассы не найден.');
  if (segmentIndex === 0 || segmentIndex + 1 === route.points.length - 1) throw new Error('Концевой участок перемещается через точку подключения.');
  const dx = Math.abs(end[0] - start[0]), dz = Math.abs(end[2] - start[2]);
  if (dx > .001 && dz > .001) throw new Error('Участок должен быть горизонтальным или вертикальным.');
  const points = route.points.map(item => [...item]);
  if (dx >= dz) points[segmentIndex][2] = points[segmentIndex + 1][2] = point.z;
  else points[segmentIndex][0] = points[segmentIndex + 1][0] = point.x;
  return editServiceRoute(project, id, { points });
}
export function applyServiceSegmentRepair(project, id, segmentIndex, replacement) {
  const route = project.routes.find(item => item.id === id && isServiceRoute(item));
  if (!route?.points?.[segmentIndex + 1] || !Array.isArray(replacement) || replacement.length < 2) throw new Error('Предложение обхода устарело.');
  validateSegmentReplacement(project, route, segmentIndex, replacement);
  const local=serviceRoutePoints(route,replacement);
  validateSegmentReplacement(project,route,segmentIndex,local);
  return editServiceRoute(project, id, { points: [...route.points.slice(0, segmentIndex), ...local, ...route.points.slice(segmentIndex + 2)] });
}
const appendUnique = (points, point) => {
  if (!points.length || !samePoint(points.at(-1), point)) points.push(point);
};
export function connectServiceEndpoint(project, id, index, target) {
  const route = project.routes.find(item => item.id === id && isServiceRoute(item));
  if (!route || (index !== 0 && index !== route.points.length - 1)) throw new Error('К порту можно привязать только начало или конец трассы.');
  if(index===0 && route.sourceShowerId)throw Error('Начало связано с трапом. Сначала отключите связь в инспекторе душевой.');
  const system = {'pipe-cws':'cws','pipe-hws':'hws','pipe-heating':'heating','pipe-sewer':'sewer',vent:'vent','cable-data':'data'}[route.kind];
  const ports = (project.equipment || []).flatMap(equipmentPorts);
  const matches = ports.filter(port => Array.isArray(target) ? port.system===system && port.point.every((v,i)=>Math.abs(v-target[i])<1e-7) : port.equipmentId===target.equipmentId && port.id===target.id);
  if(matches.length!==1 || matches[0].system!==system) throw new Error('Выберите однозначный совместимый порт оборудования.');
  const port=matches[0], portPoint=port.point;
  const destination = index === route.points.length - 1;
  const ordered = destination ? route.points.slice(0, -1).map(point => [...point]) : route.points.slice(1).reverse().map(point => [...point]);
  const base = ordered.at(-1);
  const result = [...ordered];
  if (route.kind === 'pipe-sewer' && route.purpose !== 'condensate-pumped') {
    for (const point of serviceRoutePoints(route, [base, portPoint]).slice(1)) appendUnique(result, point);
  } else {
    appendUnique(result, [base[0], base[1], portPoint[2]]);
    appendUnique(result, [portPoint[0], base[1], portPoint[2]]);
    appendUnique(result, [...portPoint]);
  }
  return editServiceRoute(project, id, { points: destination ? result : result.reverse(), [destination?'destinationPort':'sourcePort']:{equipmentId:port.equipmentId,portId:port.id} });
}
export function insertServicePoint(project, id, index, position = null) {
  const route = project.routes.find(item => item.id === id && isServiceRoute(item));
  if (!route || !Number.isInteger(index) || index < 0 || !route.points[index + 1]) throw new Error('Выберите отрезок трассы.');
  const a=route.points[index], b=route.points[index+1];
  const dx=b[0]-a[0], dz=b[2]-a[2], distance2=dx*dx+dz*dz;
  const fraction=position && distance2>1e-14 ? Math.max(0,Math.min(1,((position.x-a[0])*dx+(position.z-a[2])*dz)/distance2)) : .5;
  const midpoint = a.map((value, axis) => value+(b[axis]-value)*fraction);
  if(!pointValid(midpoint,project.geometry.height))throw Error('Точка вне допустимого диапазона модели.');
  if(samePoint(midpoint,a)||samePoint(midpoint,b))throw Error('Новая точка совпадает с концом участка.');
  // Keep the explicitly inserted handle, including a collinear midpoint.
  return editServiceRoute(project, id, { points: [...route.points.slice(0, index + 1), midpoint, ...route.points.slice(index + 1)] });
}
export function removeServicePoint(project, id, index) {
  const route = project.routes.find(item => item.id === id && isServiceRoute(item));
  if (!route || !Number.isInteger(index) || !route.points[index]) throw new Error('Точка не найдена.');
  if (index === 0 || index === route.points.length - 1) throw new Error('Нельзя удалить точку подключения.');
  return editServiceRoute(project, id, { points: editedPoints(route, route.points.filter((_, i) => i !== index)) });
}
export function removeServiceRoute(project, id) {
  if (!project.routes.some(route => route.id === id && isServiceRoute(route))) throw new Error('Инженерная трасса не найдена.');
  const routes = project.routes.filter(route=>route.id !== id);
  const showers = project.finishes?.showerAssemblies;
  if (!showers?.some(shower=>shower.routeId === id)) return {...project,routes};
  return {
    ...project,routes,
    finishes:{
      ...project.finishes,
      showerAssemblies:showers.map(shower=>shower.routeId === id ? {...shower,routeId:''} : shower),
    },
  };
}
export const serviceLength = route => route.points.slice(1).reduce((sum, point, index) => sum + Math.hypot(...point.map((value, axis) => value - route.points[index][axis])), 0);
export function serviceRouteMetrics(route) {
  const segments = slopeSegments(route);
  const bends = route.points.slice(1, -1).reduce((count, point, index) => {
    const previous = route.points[index], next = route.points[index + 2];
    const first = [point[0] - previous[0], point[1] - previous[1], point[2] - previous[2]];
    const second = [next[0] - point[0], next[1] - point[1], next[2] - point[2]];
    const cross = [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
    return count + (Math.hypot(...cross) > 1e-7 ? 1 : 0);
  }, 0);
  const sewerTargetSlopePct = route.kind === 'pipe-sewer' && !route.purpose?.startsWith('condensate') ? route.diameterMm >= 110 ? 1 : route.diameterMm >= 75 ? 1.5 : 2 : null;
  return { lengthM: serviceLength(route), segments: segments.length, bends, estimatedFittings: bends, sewerTargetSlopePct };
}
export function slopeSegments(route) {
  return route.points.slice(1).map((end, index) => {
    const start = route.points[index];
    const horizontal = Math.hypot(end[0] - start[0], end[2] - start[2]);
    const drop = start[1] - end[1];
    return {
      index, horizontal, drop, slopePct: horizontal > 1e-7 ? drop / horizontal * 100 : null,
      status: horizontal <= 1e-7 ? Math.abs(drop) <= 1e-7 ? 'zero' : 'vertical' : Math.abs(drop) <= 1e-7 ? 'flat' : drop < 0 ? 'uphill' : 'downhill',
    };
  });
}
export function serviceIssues(route) {
  const issues = [];
  if (!route.source.trim() || !route.destination.trim()) issues.push('Подпишите начало и конец трассы.');
  if (!route.material.trim()) issues.push('Укажите материал или марку.');
  if (!route.installation.trim()) issues.push('Укажите способ прокладки.');
  if (route.diameterMm === undefined) issues.push('Диаметр трассы пока не указан.');
  const segments = slopeSegments(route);
  if (segments.some(segment => segment.status === 'zero')) issues.push('В трассе есть совпадающие соседние точки.');
  if (route.kind === 'pipe-sewer' && route.purpose !== 'condensate-pumped') {
    const target = serviceRouteMetrics(route).sewerTargetSlopePct;
    if (segments.some(segment => segment.status === 'flat')) issues.push('Есть горизонтальный участок без перепада высоты.');
    if (segments.some(segment => segment.status === 'uphill')) issues.push('Есть подъём по направлению от начала к концу трассы.');
    if (segments.some(segment => segment.slopePct !== null && segment.slopePct > 0 && segment.slopePct + .05 < target)) issues.push('Уклон ниже проектного ориентира ' + target + ' % для диаметра ' + route.diameterMm + ' мм.');
    if (segments.some(segment => segment.slopePct !== null && segment.slopePct > 15)) issues.push('Уклон более 15 % требует отдельной проверки и перепадного решения.');
  }
  return issues;
}

import { validateInstallationSections } from './routeInstallation.js';
