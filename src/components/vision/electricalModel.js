import { validPlanCoordinate } from './planCoordinates.js';
import {validRoutePoint,validRouteElevation} from './engineeringDatum.js';
import { validateDeviceProduct } from './deviceProduct.js';
import {validateDeviceBox,BOX_DEVICE_TYPES} from './deviceBox.js';
import { routeWallCrossings, validateSegmentReplacement } from './routeGeometryReview.js';
import { orthogonalRoutePoints } from './orthogonalRoutes.js';
import {equipmentIntersections, equipmentPorts} from './equipmentModel.js';
import {cabinetEnvelope} from './cabinetGeometry.js';
export const DEVICE_TYPES = {
  panel: 'Щит',
  socket: 'Розетка',
  junction: 'Распаячная коробка',
  light: 'Светильник',
  switch: 'Выключатель',
  thermostat: 'Терморегулятор',
  'data-panel': 'Слаботочный шкаф',
  'data-socket': 'RJ-45 / UTP',
};
export const FEED_SOURCE_TYPES = new Set([
  'panel',
  'junction',
  'socket',
  'switch',
  'data-panel',
  'data-socket',
]);

export const FEED_DESTINATION_TYPES = new Set([
  'socket',
  'junction',
  'light',
  'switch',
  'thermostat',
  'data-socket',
]);

export function canFeedFrom(device) {
  return Boolean(
    device &&
    FEED_SOURCE_TYPES.has(
      device.type
    )
  );
}

export function canReceiveFeed(device) {
  return Boolean(
    device &&
    FEED_DESTINATION_TYPES.has(
      device.type
    )
  );
}

const samePoint = (a, b) => a.every((n, index) => Math.abs(n - b[index]) < 0.00001);
export const validPoint = (point, height) =>
  Array.isArray(point) &&
  point.length === 3 &&
  point.every((n, axis) =>
    axis === 1
      ? Number.isFinite(n) && n >= 0 && n <= height
      : validPlanCoordinate(n)
  );
const textField = value => typeof value === 'string' && value.length <= 160;
export const CONDUCTOR_MATERIALS = { copper: 'Медь', aluminum: 'Алюминий' };

export function validateCableSpec(value) {
  if (value == null) return null;
  if (!value || !Object.hasOwn(CONDUCTOR_MATERIALS, value.conductorMaterial) ||
    !Number.isInteger(value.cores) || value.cores < 1 || value.cores > 12 ||
    !Number.isFinite(value.crossSectionMm2) || value.crossSectionMm2 < .25 || value.crossSectionMm2 > 300 ||
    !Number.isFinite(value.reservePercent) || value.reservePercent < 0 || value.reservePercent > 100) {
    throw new Error('Проверьте материал жил, число жил, сечение и запас кабеля.');
  }
  return {
    conductorMaterial: value.conductorMaterial,
    cores: value.cores,
    crossSectionMm2: value.crossSectionMm2,
    reservePercent: value.reservePercent,
  };
}

export function cableSpecLabel(route) {
  const spec = route?.cableSpec;
  if (!spec) return route?.material || 'Кабель не задан';
  const material = spec.conductorMaterial === 'aluminum' ? 'Al' : 'Cu';
  return `${material} ${spec.cores}×${spec.crossSectionMm2} мм²`;
}
const LOAD_DEVICE_TYPES = new Set(['socket', 'light']);
const MAX_DEMO_LIGHTING_WH = 1e12;
export function validateDeviceLoad(value) {
  if (value === undefined || value === null) return null;
  if (!value || !Number.isFinite(value.ratedPowerW) || value.ratedPowerW < 0 || value.ratedPowerW > 100000 ||
    !Number.isFinite(value.demandFactor) || value.demandFactor < 0 || value.demandFactor > 1) {
    throw new Error('Проверьте мощность потребителя и коэффициент спроса.');
  }
  return { ratedPowerW: value.ratedPowerW, demandFactor: value.demandFactor };
}
export function validateDevices(devices, height) {
  if (!Array.isArray(devices) || devices.length > 200) throw new Error('Допускается не более 200 приборов.');
  const ids = new Set();
  return devices.map(device => {
    if (!device || typeof device.id !== 'string' || !device.id || device.id.length > 120 || ids.has(device.id)) throw new Error('Некорректный идентификатор прибора.');
    ids.add(device.id);
    const linked=Object.hasOwn(device,'equipmentId')||Object.hasOwn(device,'portId');
    if(linked&&(device.type!=='socket'||typeof device.equipmentId!=='string'||!device.equipmentId||device.equipmentId.length>120||typeof device.portId!=='string'||!device.portId||device.portId.length>120))throw Error('Проверьте ссылку электрической точки на порт оборудования.');
    if (!Object.hasOwn(DEVICE_TYPES, device.type) || !textField(device.name) || !(linked?validRoutePoint(device.point,height):validPoint(device.point, height)) ||
      !Number.isFinite(device.rotation) || Math.abs(device.rotation) > Math.PI * 2) throw new Error('Проверьте тип, название и координаты прибора.');
    const normalized = { id: device.id, type: device.type, name: device.name, point: [...device.point], rotation: device.rotation };
    if (device.massKg != null) {
      if (!['panel','data-panel'].includes(device.type) || !Number.isFinite(device.massKg) || device.massKg <= 0) {
        throw new Error('Укажите положительную массу шкафа в кг.');
      }
      normalized.massKg = device.massKg;
    }
    if (device.demoLightingWh !== undefined) {
      if (device.type !== 'panel' || !Number.isFinite(device.demoLightingWh) ||
          device.demoLightingWh < 0 || device.demoLightingWh > MAX_DEMO_LIGHTING_WH) {
        throw new Error('Некорректное показание учебного счётчика освещения.');
      }
      normalized.demoLightingWh = device.demoLightingWh;
    }
    if(linked){normalized.equipmentId=device.equipmentId;normalized.portId=device.portId;}
    if (device.product != null) normalized.product = validateDeviceProduct(device.product, device.type);
    if(device.mountingBox!=null) {
      if(!BOX_DEVICE_TYPES.includes(device.type)||device.equipmentId) throw Error('Подрозетник доступен только настенным приборам.');
      normalized.mountingBox=validateDeviceBox(device.mountingBox);
    }
    if (LOAD_DEVICE_TYPES.has(device.type) && device.load != null) normalized.load = validateDeviceLoad(device.load);
    if (device.type === 'switch') {
      const targetIds = device.targetIds === undefined ? [] : device.targetIds;
      const isOn = device.isOn === undefined ? false : device.isOn;
      if (!Array.isArray(targetIds) || targetIds.length > 200 || targetIds.some(id => typeof id !== 'string' || !id || id.length > 120) ||
        new Set(targetIds).size !== targetIds.length) throw new Error('Выберите светильники без повторов.');
      if (typeof isOn !== 'boolean') throw new Error('Некорректное состояние выключателя.');
      normalized.targetIds = [...targetIds];
      normalized.isOn = isOn;
    }
    return normalized;
  });
}
export function connectionIssues(route, devices = []) {
  if (route.origin !== 'user') return [];
  const source = devices.find(device => device.id === route.sourceId);
  const destination = devices.find(device => device.id === route.destinationId);
  if (!source || !destination) return ['Не найден прибор на одном из концов линии.'];
  const issues = [];
  if (!samePoint(route.points[0], source.point)) issues.push('Начало линии не совпадает с прибором.');
  if (!samePoint(route.points.at(-1), destination.point)) issues.push('Конец линии не совпадает с прибором.');
  return issues;
}
export function validateUserRoute(route, devices, height) {
  if (route.origin !== 'user' || !['cable', 'cable-data'].includes(route.kind)) throw new Error('Неизвестный тип пользовательской линии.');
  const source = devices.find(device => device.id === route.sourceId);
  const destination = devices.find(device => device.id === route.destinationId);
  const dataRoute = route.kind === 'cable-data';
  const sourceData = ['data-panel', 'data-socket'].includes(source?.type);
  const destinationData = destination?.type === 'data-socket';
  if (sourceData !== destinationData || dataRoute !== sourceData) throw new Error('Силовые и слаботочные приборы подключаются отдельными линиями.');
  if (route.patchDisconnected !== undefined &&
      (typeof route.patchDisconnected !== 'boolean' || !dataRoute || source?.type !== 'data-panel')) {
    throw new Error('Состояние патч-порта задаётся на линии от шкафа СКС.');
  }
  if (!canFeedFrom(source) || !canReceiveFeed(destination) || sourceIdOf(source) === sourceIdOf(destination)) throw new Error('Питающая линия должна начинаться от щита, коробки, питаемой розетки или выключателя и завершаться на другом приборе.');
  if (!validRouteElevation(route.routingHeight,height)) throw new Error('Отметка трассы выходит за пределы модели.');
  if (!Array.isArray(route.points) || route.points.length < 2 || route.points.length > 200 || !route.points.every(point => validRoutePoint(point, height))) throw new Error('Проверьте точки линии.');
  validateCableSpec(route.cableSpec);
  return route;
}
export function validateElectricalProject(project) {
  const devices = validateDevices(project.devices, project.geometry.height);
  const usedEquipmentPorts=new Set();
  for(const device of devices.filter(d=>d.equipmentId)){
    const item=(project.equipment||[]).find(item=>item.id===device.equipmentId);
    const port=item&&equipmentPorts(item).find(port=>port.id===device.portId&&port.system==='electric');
    if(!port||!port.point.every((v,i)=>Math.abs(v-device.point[i])<=1e-6))throw Error('Электрическая точка не совпадает с указанным портом оборудования.');
    const key=JSON.stringify([device.equipmentId,device.portId]);
    if(usedEquipmentPorts.has(key))throw Error('У электрического порта оборудования уже есть точка подключения.');
    usedEquipmentPorts.add(key);
  }
  const controlledLights = new Set();
  for (const device of devices.filter(item => item.type === 'switch')) {
    for (const targetId of device.targetIds) {
      if (!devices.some(item => item.id === targetId && item.type === 'light')) throw new Error('Выключатель может управлять только существующим светильником.');
      if (controlledLights.has(targetId)) throw new Error('У светильника уже есть выключатель. Сначала снимите прежнее назначение.');
      controlledLights.add(targetId);
    }
  }
  project = { ...project, devices: project.devices.map((device, index) => device.type === 'switch'
    ? { ...device, targetIds: devices[index].targetIds, isOn: devices[index].isOn } : device) };
  if (project.routes.length > 500) throw new Error('Допускается не более 500 трасс.');
  const ids = new Set();
  for (const route of project.routes) {
    if (route.installationSections !== undefined) validateInstallationSections(route.installationSections);
    if (!route.id || ids.has(route.id)) throw new Error("Идентификаторы линий должны быть уникальны.");
    ids.add(route.id);
    if (isElectricalRoute(route) && (!Array.isArray(route.points) || route.points.length < 2 || route.points.length > 200 || !route.points.every(point => validRoutePoint(point, project.geometry.height)))) throw new Error("Проверьте точки линии.");
  }
  const destinations = new Set();
  for (const route of project.routes.filter(item => item.origin === 'user')) {
    validateUserRoute(route, project.devices, project.geometry.height);
    if (destinations.has(route.destinationId)) throw new Error('У прибора уже есть питающая линия.');
    destinations.add(route.destinationId);
  }
  for (const start of project.devices) {
    const seen = new Set();
    let id = start.id;
    while (id) {
      if (seen.has(id)) throw new Error("Замкнутый цикл в питающей цепи недопустим.");
      seen.add(id);
      id = project.routes.find(route => route.origin === 'user' && route.destinationId === id)?.sourceId;
    }
  }
  return project;
}
export function addDevice(project, device) {
  if (['panel','data-panel'].includes(device?.type)) {
    validateCabinetPosition(project, validateDevices([device], project.geometry.height)[0]);
  }
  return validateElectricalProject({ ...project, devices: [...project.devices, device] });
}

function validateCabinetPosition(project, device) {
  const cabinet = cabinetEnvelope(device);
  if (!cabinet) return;
  const height = cabinet.size[1];
  if (cabinet.position[1] < 0 || cabinet.position[1] + height > project.geometry.height) {
    throw new Error('Корпус шкафа выходит за отметки пола и потолка.');
  }
  const collisions = equipmentIntersections(project, cabinet);
  if (collisions.length) throw new Error('Корпус шкафа пересекает: ' + collisions.map(item => item.name).join(', ') + '.');
}

function followDeviceEndpoint(route, endpointIndex, previousPoint, nextPoint) {
  const points = route.points.map(point => [...point]);
  const lastIndex = points.length - 1;
  const neighborIndex = endpointIndex === 0 ? 1 : lastIndex - 1;
  const neighbor = points[neighborIndex];

  points[endpointIndex] = [...nextPoint];
  if (!neighbor) return points;

  // The first/last installation segment is commonly a vertical drop from the
  // routing plane. Keep that drop attached to the device while preserving its height.
  if (Math.abs(neighbor[0] - previousPoint[0]) < 0.001) neighbor[0] = nextPoint[0];
  if (Math.abs(neighbor[2] - previousPoint[2]) < 0.001) neighbor[2] = nextPoint[2];

  return orthogonalRoutePoints(points);
}

function orientation(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function segmentsCross(a, b, c, d) {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  return ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
}

function intersectionPosition(a, b, c, d) {
  const denominator = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (Math.abs(denominator) < 1e-9) return null;
  const wallT = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / denominator;
  return wallT;
}

function wallBlocksSegment(a, b, wall, geometry, height) {
  if (height < 0 || height > (wall.height ?? geometry.height ?? Infinity)) return false;
  const start = [wall.x1, wall.z1];
  const end = [wall.x2, wall.z2];
  if (!segmentsCross(a, b, start, end)) return false;
  const wallT = intersectionPosition(a, b, start, end);
  const wallLength = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
  const position = wallT === null ? -1 : wallT * wallLength;
  const opening = (geometry.openings || []).find(item =>
    item.wallId === wall.id &&
    position >= item.position - 0.02 &&
    position <= item.position + item.width + 0.02 &&
    height >= (item.sillHeight || 0) &&
    height <= (item.sillHeight || 0) + item.height
  );
  return !opening;
}

function wallCrossingScore(points, geometry) {
  let score = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = [points[index - 1][0], points[index - 1][2]];
    const b = [points[index][0], points[index][2]];
    if (a[0] === b[0] && a[1] === b[1]) continue;
    score += routeWallCrossings(geometry, points[index-1], points[index]).length;
  }
  return score;
}

export function electricalRouteSegmentDiagnostics(project, route, segmentIndex) {
  const start = route?.points?.[segmentIndex];
  const end = route?.points?.[segmentIndex + 1];
  if (!start || !end) return { conflicts: [], wallDistance: null };
  const a = [start[0], start[2]];
  const b = [end[0], end[2]];
  const crossings = routeWallCrossings(project.geometry, start, end);
  const conflicts = crossings.map(item => item.wall);
  const horizontal = Math.abs(end[0] - start[0]) >= Math.abs(end[2] - start[2]);
  const midpoint = [(start[0] + end[0]) / 2, (start[2] + end[2]) / 2];
  const distances = (project.geometry?.walls || []).flatMap(wall => {
    const wallHorizontal = Math.abs(wall.x2 - wall.x1) >= Math.abs(wall.z2 - wall.z1);
    if (horizontal !== wallHorizontal) return [];
    const min = horizontal ? Math.min(wall.x1, wall.x2) : Math.min(wall.z1, wall.z2);
    const max = horizontal ? Math.max(wall.x1, wall.x2) : Math.max(wall.z1, wall.z2);
    const along = horizontal ? midpoint[0] : midpoint[1];
    if (along < min - .01 || along > max + .01) return [];
    const distance = horizontal ? Math.abs(midpoint[1] - (wall.z1 + wall.z2) / 2) : Math.abs(midpoint[0] - (wall.x1 + wall.x2) / 2);
    return [{ wallId: wall.id, distance }];
  }).sort((left, right) => left.distance - right.distance);
  return { conflicts, crossings, status: conflicts.length ? 'review-required' : 'no-crossing-detected', wallDistance: distances[0] || null };
}

export function suggestElectricalRouteSegmentRepair(project, route, segmentIndex) {
  const diagnostics = electricalRouteSegmentDiagnostics(project, route, segmentIndex);
  const start = route?.points?.[segmentIndex];
  const end = route?.points?.[segmentIndex + 1];
  if (!start || !end) throw new Error('Участок линии не найден.');
  const wall = diagnostics.conflicts[0];
  if (!wall) throw new Error('На выбранном участке нет конфликта со стеной.');
  const clearance = Math.max(.12, Number(wall.thickness || 0) / 2 + .06);
  const horizontal = Math.abs(end[0] - start[0]) >= Math.abs(end[2] - start[2]);
  const candidates = horizontal
    ? [wall.z1 - clearance, wall.z1 + clearance, wall.z2 - clearance, wall.z2 + clearance].map(z => [start, [start[0], start[1], z], [end[0], end[1], z], end])
    : [wall.x1 - clearance, wall.x1 + clearance, wall.x2 - clearance, wall.x2 + clearance].map(x => [start, [x, start[1], start[2]], [x, end[1], end[2]], end]);
  const scored = candidates.map(points => {
    const gravity=route.kind==='pipe-sewer'&&route.purpose!=='condensate-pumped';
    if(gravity){
      const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[2]-points[i][2]));
      const total=lengths.reduce((sum,n)=>sum+n,0);
      let travelled=0;
      points=points.map((p,i)=>{if(i)travelled+=lengths[i-1];return total>1e-7?[p[0],start[1]+(end[1]-start[1])*travelled/total,p[2]]:[...p];});
    }
    const normalized = orthogonalRoutePoints(points,{preserveSlope:gravity});
    const conflicts = normalized.slice(0, -1).reduce((sum, _, index) => sum + electricalRouteSegmentDiagnostics(project, { points: normalized }, index).conflicts.length, 0);
    const length = normalized.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - normalized[index][0], point[2] - normalized[index][2]), 0);
    return { points: normalized, conflicts, length };
  }).sort((left, right) => left.conflicts - right.conflicts || left.length - right.length);
  if (!scored.length || scored[0].conflicts > 0) throw new Error('Обход без пересечения стен не найден. Нужна ручная проверка проходки или маршрута.');
  return scored[0].points;
}

export function applyElectricalRouteSegmentRepair(project, id, segmentIndex, replacement) {
  const route = project.routes.find(item => item.id === id && isElectricalRoute(item));
  if (!route || !route.points[segmentIndex + 1] || !Array.isArray(replacement) || replacement.length < 2) throw new Error('Предложение исправления устарело.');
  validateSegmentReplacement(project, route, segmentIndex, replacement);
  const matches = (a,b) => Array.isArray(a) && a.length === 3 && a.every((v,i)=>Number.isFinite(v) && Math.abs(v-b[i])<1e-6);
  if (!matches(replacement[0], route.points[segmentIndex]) || !matches(replacement.at(-1), route.points[segmentIndex+1])) throw new Error('Концы участка изменились. Постройте предложение заново.');
  if (replacement.slice(0,-1).some((_,index)=>electricalRouteSegmentDiagnostics(project,{points:replacement},index).conflicts.length)) throw new Error('Предложенный обход всё ещё пересекает стену. Применение отменено.');
  const points = orthogonalRoutePoints([
    ...route.points.slice(0, segmentIndex),
    ...replacement,
    ...route.points.slice(segmentIndex + 2),
  ]);
  return editElectricalRoute(project, id, { routeMode: 'manual', points });
}

function automaticRoutePoints(project, source, destination, routingHeight) {
  const start = [source.point[0], routingHeight, source.point[2]];
  const finish = [destination.point[0], routingHeight, destination.point[2]];
  const clearance = 0.12;
  const variants = [
    [start, [finish[0], routingHeight, start[2]], finish],
    [start, [start[0], routingHeight, finish[2]], finish],
  ];
  for (const wall of project.geometry?.walls || []) {
    for (const x of [wall.x1 - clearance, wall.x1 + clearance, wall.x2 - clearance, wall.x2 + clearance]) {
      variants.push([start, [x, routingHeight, start[2]], [x, routingHeight, finish[2]], finish]);
    }
    for (const z of [wall.z1 - clearance, wall.z1 + clearance, wall.z2 - clearance, wall.z2 + clearance]) {
      variants.push([start, [start[0], routingHeight, z], [finish[0], routingHeight, z], finish]);
    }
  }
  const normalized = variants.map(points => orthogonalRoutePoints(points));
  normalized.sort((left, right) => {
    const crossings = wallCrossingScore(left, project.geometry) - wallCrossingScore(right, project.geometry);
    if (crossings) return crossings;
    const length = points => points.slice(1).reduce((sum, point, index) => sum + Math.abs(point[0] - points[index][0]) + Math.abs(point[2] - points[index][2]), 0);
    const lengthDifference = length(left) - length(right);
    return lengthDifference || left.length - right.length;
  });
  const result = orthogonalRoutePoints([[...source.point], ...normalized[0], [...destination.point]]);
  if (wallCrossingScore(result, project.geometry)>0) throw new Error('Автомаршрут без пересечения стен не найден. Задайте ручную трассу и отдельно проверьте проходки.');
  return result;
}

export function autoRouteElectricalRoute(project, id) {
  const route = project.routes.find(item => item.id === id && item.origin === 'user');
  if (!route) throw new Error('Выберите собственную электрическую линию.');
  const source = project.devices.find(device => device.id === route.sourceId);
  const destination = project.devices.find(device => device.id === route.destinationId);
  if (!source || !destination) throw new Error('Сначала восстановите привязку концов линии.');
  const points = automaticRoutePoints(project, source, destination, route.routingHeight);
  return validateElectricalProject({
    ...project,
    routes: project.routes.map(item => item.id === id ? { ...item, routeMode: 'auto', points } : item),
  });
}

export function setElectricalRouteMode(project, id, routeMode) {
  const route = project.routes.find(item => item.id === id && item.origin === 'user');
  if (!route) throw new Error('Выберите собственную электрическую линию.');
  if (!['auto', 'manual'].includes(routeMode)) throw new Error('Неизвестный режим трассы.');
  if (routeMode === 'auto') return autoRouteElectricalRoute(project, id);
  return validateElectricalProject({
    ...project,
    routes: project.routes.map(item => item.id === id ? { ...item, routeMode: 'manual' } : item),
  });
}

export function editDevice(project, id, patch) {
  const current = project.devices.find(device => device.id === id);
  if (!current) throw new Error('Прибор не найден.');
  if(current.equipmentId&&((patch.point&&!samePoint(current.point,patch.point))||(patch.rotation!==undefined&&Math.abs(patch.rotation-current.rotation)>1e-9)))throw Error('Это порт оборудования. Меняйте его высоту и поворот через сам предмет, а не как отдельную розетку.');
  const next = { ...current, ...patch };
  if (['panel','data-panel'].includes(next.type) &&
      (!samePoint(current.point, next.point) || current.rotation !== next.rotation || current.type !== next.type)) {
    validateCabinetPosition(project, validateDevices([next], project.geometry.height)[0]);
  }
  return validateElectricalProject({ ...project, devices: project.devices.map(device => device.id === id ? next : device),
    routes: project.routes.map(route => {
      if (route.origin !== 'user') return route;
      const pointChanged = Array.isArray(next.point) && !samePoint(current.point,next.point);
      const sourceMoved = route.sourceId === id && pointChanged;
      const destinationMoved = route.destinationId === id && pointChanged;
      let points = route.points;
      if ((sourceMoved || destinationMoved) && Array.isArray(next.point) && route.routeMode === 'auto') {
        const source = sourceMoved ? next : project.devices.find(device => device.id === route.sourceId);
        const destination = destinationMoved ? next : project.devices.find(device => device.id === route.destinationId);
        points = automaticRoutePoints(project, source, destination, route.routingHeight);
      } else {
        if (sourceMoved && Array.isArray(next.point)) points = followDeviceEndpoint({ ...route, points }, 0, current.point, next.point);
        if (destinationMoved && Array.isArray(next.point)) points = followDeviceEndpoint({ ...route, points }, points.length - 1, current.point, next.point);
      }
      return {
        ...route,
        points,
        source: route.sourceId === id ? next.name : route.source,
        destination: route.destinationId === id ? next.name : route.destination,
      };
    }),
  });
}
export function removeDevice(project, id) {
    if ((project.electricalCircuits || []).some(circuit => circuit.panelId === id)) {
    throw new Error('Сначала удалите электрические группы этого щита.');
  }

  if ((project.floorHeatingZones || []).some(zone => zone.controllerDeviceId === id)) {
    throw new Error('Сначала снимите связь терморегулятора с тёплым полом.');
  }

if (project.devices.some(device => device.type === 'switch' && device.targetIds?.includes(id))) throw new Error('Сначала снимите назначение светильника у выключателя.');
  if (project.routes.some(route => route.sourceId === id || route.destinationId === id)) throw new Error('Сначала удалите связанные с прибором линии. Удаление можно отменить.');
  return { ...project, devices: project.devices.filter(device => device.id !== id) };
}
const electricalEquipmentReferences=(source,destination)=>({
 sourcePort:source.equipmentId?{equipmentId:source.equipmentId,portId:source.portId}:null,
 destinationPort:destination.equipmentId?{equipmentId:destination.equipmentId,portId:destination.portId}:null,
});
export function createElectricalRoute(project, sourceId, destinationId, waypoints, routingHeight, id) {
  const source = project.devices.find(device => device.id === sourceId);
  const destination = project.devices.find(device => device.id === destinationId);
  if (!canFeedFrom(source) || !canReceiveFeed(destination) || sourceId === destinationId) throw new Error('Начните линию со щита, коробки, питаемой розетки или выключателя и завершите на другом приборе.');
  const points = orthogonalRoutePoints([
    source.point, [source.point[0], routingHeight, source.point[2]],
    ...waypoints.map(point => [point.x, routingHeight, point.z]),
    [destination.point[0], routingHeight, destination.point[2]], destination.point,
  ].filter((point, index, all) => index === 0 || !samePoint(point, all[index - 1])).map(point => [...point]));
  const dataRoute = ['data-panel', 'data-socket'].includes(source.type) && destination.type === 'data-socket';
  const route = { id, origin: 'user', kind: dataRoute ? 'cable-data' : 'cable', name: (dataRoute ? 'UTP-линия ' : 'Линия ') + (project.routes.filter(item => item.origin === 'user').length + 1),
    sourceId, destinationId, source: source.name, destination: destination.name, routingHeight, points,
    ...electricalEquipmentReferences(source,destination),
    material: '', installation: '', protection: '', covering: '', mountingDepthMm: 0,
    hiddenWorkStatus: 'planned', hiddenWorkAct: '',
    cableSpec: {
      conductorMaterial: 'copper',
      cores: dataRoute ? 8 : 3,
      crossSectionMm2: dataRoute ? .5 : destination.type === 'light' ? 1.5 : 2.5,
      reservePercent: 10,
    },
  };
  return validateElectricalProject({ ...project, routes: [...project.routes, route] });
}
export function reconnectRoute(project, id) {
  const route = project.routes.find(item => item.id === id);
  if (!route || route.origin !== 'user') throw new Error('Выберите собственную линию.');
  const source = project.devices.find(device => device.id === route.sourceId);
  const destination = project.devices.find(device => device.id === route.destinationId);
  if (!source || !destination) {
    throw new Error('Не найден прибор на одном из концов линии. Удалите повреждённую линию и создайте соединение заново.');
  }
  const points = route.points.map((point, index) => index === 0 ? [...source.point] : index === route.points.length - 1 ? [...destination.point] : point);
  return validateElectricalProject({ ...project, routes: project.routes.map(item => item.id === id ? { ...item, points,...electricalEquipmentReferences(source,destination) } : item) });
}
export function rebindElectricalRouteEndpoint(project, id, index, deviceId) {
  const route = project.routes.find(item => item.id === id && item.origin === 'user');
  if (!route) throw new Error('Выберите собственную электрическую линию.');
  if (index !== 0 && index !== route.points.length - 1) throw new Error('Перепривязать можно только начало или конец линии.');
  const device = project.devices.find(item => item.id === deviceId);
  if (!device) throw new Error('Целевой прибор не найден.');
  const sourceId = index === 0 ? deviceId : route.sourceId;
  const destinationId = index === route.points.length - 1 ? deviceId : route.destinationId;
  const source = project.devices.find(item => item.id === sourceId);
  const destination = project.devices.find(item => item.id === destinationId);
  if (!source || !destination || sourceId === destinationId) throw new Error('Выберите другой совместимый прибор.');
  const points = route.points.map(point => [...point]);
  points[index] = [...device.point];
  const nextRoute = { ...route, sourceId, destinationId, source: source.name, destination: destination.name, ...electricalEquipmentReferences(source,destination), points: orthogonalRoutePoints(points) };
  if (sourceId !== route.sourceId) delete nextRoute.patchDisconnected;
  return validateElectricalProject({ ...project, routes: project.routes.map(item => item.id === id ? nextRoute : item) });
}
export function editElectricalRoute(project, id, patch) {
  if (patch.installationSections !== undefined) patch = {...patch, installationSections: validateInstallationSections(patch.installationSections)};
  if (!['name', 'material', 'installation', 'protection', 'source', 'destination', 'covering', 'hiddenWorkStatus', 'hiddenWorkAct'].every(key => patch[key] === undefined || textField(patch[key]))) throw new Error('Свойство линии слишком длинное.');
  if (patch.mountingDepthMm !== undefined && (!Number.isFinite(patch.mountingDepthMm) || patch.mountingDepthMm < 0 || patch.mountingDepthMm > 2000)) throw new Error('Глубина прокладки должна быть от 0 до 2000 мм.');
  if (patch.cableSpec !== undefined) validateCableSpec(patch.cableSpec);
  return validateElectricalProject({ ...project, routes: project.routes.map(route => {
    if (route.id !== id || !isElectricalRoute(route)) return route;
    return { ...route, ...patch, points: patch.routingHeight === undefined || patch.routingHeight === route.routingHeight ? (patch.points || route.points) :
      [route.points[0], [route.points[0][0], patch.routingHeight, route.points[0][2]],
        ...route.points.slice(1, -1).map(point => [point[0], patch.routingHeight, point[2]]),
        [route.points.at(-1)[0], patch.routingHeight, route.points.at(-1)[2]], route.points.at(-1)]
        .filter((point, index, all) => index === 0 || !samePoint(point, all[index - 1])).map(point => [...point]) };
  }) });
}
export function removeElectricalRoute(project, id) {
  if (
    (project.electricalCircuits || [])
      .some(
        circuit =>
          circuit.rootRouteId === id
      )
  ) {
    throw new Error(
      'Эта линия является вводом электрической группы. Сначала удалите или переназначьте группу в щите.'
    );
  }

  return {
    ...project,
    routes: project.routes.filter(
      route =>
        !isElectricalRoute(route) ||
        route.id !== id
    ),
  };
}

const sourceIdOf = device => device?.id;
export const isElectricalRoute = route => ['cable', 'conduit', 'cable-data'].includes(route.kind);
export function setDataPatchDisconnected(project, cabinetId, routeId, disconnected) {
  const route = project.routes.find(item => item.id === routeId && item.sourceId === cabinetId);
  if (route?.origin !== 'user' || route.kind !== 'cable-data' ||
      project.devices.find(item => item.id === cabinetId)?.type !== 'data-panel') {
    throw new Error('Выберите линию, выходящую из шкафа СКС.');
  }
  return validateElectricalProject({
    ...project,
    routes: project.routes.map(item => item === route ? {...route, patchDisconnected:disconnected} : item),
  });
}

export function electricalLineState(project, route) {
  if (route.origin !== 'user' || !['cable', 'cable-data'].includes(route.kind)) return null;
  const data = route.kind === 'cable-data';
  const boardType = data ? 'data-panel' : 'panel';
  const seen = new Set();
  let current = route;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    if (connectionIssues(current, project.devices).length) return 'unverified';
    const source = project.devices.find(item => item.id === current.sourceId);
    if (source?.type === boardType) {
      if (data) return current.patchDisconnected ? 'off' : 'on';
      const circuit = (project.electricalCircuits || []).find(item => item.panelId === source.id && item.rootRouteId === current.id);
      return circuit?.breakerOpen ? 'off' : 'on';
    }
    current = project.routes.find(item => item.origin === 'user' && item.kind === route.kind && item.destinationId === source?.id);
  }
  return 'unverified';
}

export function cabinetBranches(project, device) {
  if (!['panel', 'data-panel'].includes(device?.type)) return [];
  const data = device.type === 'data-panel';
  const kind = data ? 'cable-data' : 'cable';
  const lines = project.routes.filter(route => route.origin === 'user' && route.kind === kind);
  return lines.filter(route => route.sourceId === device.id).map(root => {
    const routes = [root];
    const visited = new Set([root.id]);
    for (let index = 0; index < routes.length; index++) {
      for (const child of lines.filter(route => route.sourceId === routes[index].destinationId)) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        routes.push(child);
      }
    }
    const circuit = data ? null : (project.electricalCircuits || []).find(item =>
      item.panelId === device.id && item.rootRouteId === root.id);
    return { root, circuit, routes };
  });
}
export function circuitFor(route, project) {
  if (route.origin !== 'user') return null;
  let current = route;
  const seen = new Set();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    const source = project.devices.find(device => device.id === current.sourceId);
    if (source?.type === 'panel') return current;
    current = project.routes.find(item => item.origin === 'user' && item.destinationId === source?.id);
  }
  return null;
}
export function moveRoutePoint(project, id, index, point) {
  const route = project.routes.find(item => item.id === id && isElectricalRoute(item));
  if (!route || !route.points[index]) throw new Error("Точка не найдена.");
  if (route.origin === 'user' && (index === 0 || index === route.points.length - 1)) throw new Error("Конец линии связан с прибором. Переместите прибор.");
  const points = route.points.map((old, i) => i === index ? [point.x, old[1], point.z] : old);
  return editElectricalRoute(project, id, {
    routeMode: route.origin === 'user' ? 'manual' : route.routeMode,
    points: orthogonalRoutePoints(points),
  });
}

export function insertRoutePoint(project, id, segmentIndex, point) {
  const route = project.routes.find(item => item.id === id && isElectricalRoute(item));
  const start = route?.points?.[segmentIndex];
  const end = route?.points?.[segmentIndex + 1];
  if (!route || !start || !end) throw new Error('Участок линии не найден.');
  if (route.points.length >= 198) throw new Error('Достигнут предел точек линии.');
  const inserted = [point.x, start[1], point.z];
  const points = orthogonalRoutePoints([...route.points.slice(0, segmentIndex + 1), inserted, ...route.points.slice(segmentIndex + 1)]);
  return editElectricalRoute(project, id, { routeMode: route.origin === 'user' ? 'manual' : route.routeMode, points });
}

export function removeRoutePoint(project, id, index) {
  const route = project.routes.find(item => item.id === id && isElectricalRoute(item));
  if (!route?.points?.[index]) throw new Error('Точка не найдена.');
  if (index === 0 || index === route.points.length - 1) throw new Error('Нельзя удалить точку подключения прибора.');
  if (route.points.length <= 2) throw new Error('В линии должно остаться не менее двух точек.');
  const points = orthogonalRoutePoints(route.points.filter((_, pointIndex) => pointIndex !== index));
  return editElectricalRoute(project, id, { routeMode: route.origin === 'user' ? 'manual' : route.routeMode, points });
}

export function moveRouteSegment(project, id, segmentIndex, point) {
  const route = project.routes.find(item => item.id === id && isElectricalRoute(item));
  const start = route?.points?.[segmentIndex];
  const end = route?.points?.[segmentIndex + 1];
  if (!route || !start || !end) throw new Error('Участок линии не найден.');
  if (segmentIndex === 0 || segmentIndex + 1 === route.points.length - 1) {
    throw new Error('Концевой участок перемещается вместе с подключённым прибором.');
  }
  const dx = Math.abs(end[0] - start[0]);
  const dz = Math.abs(end[2] - start[2]);
  if (dx > 0.001 && dz > 0.001) throw new Error('Сначала выровняйте участок по горизонтали или вертикали.');
  if (dx < 0.001 && dz < 0.001) throw new Error('Нулевой участок переместить нельзя.');
  const points = route.points.map(item => [...item]);
  if (dx >= dz) {
    points[segmentIndex][2] = point.z;
    points[segmentIndex + 1][2] = point.z;
  } else {
    points[segmentIndex][0] = point.x;
    points[segmentIndex + 1][0] = point.x;
  }
  return editElectricalRoute(project, id, { routeMode: 'manual', points });
}

export function configureSwitch(project, id, targetIds) {
  if (project.devices.find(device => device.id === id)?.type !== 'switch') throw new Error('Выключатель не найден.');
  return editDevice(project, id, { targetIds });
}
export function toggleSwitch(project, id) {
  const device = project.devices.find(item => item.id === id);
  if (device?.type !== 'switch') throw new Error('Выключатель не найден.');
  return editDevice(project, id, { isOn: !device.isOn });
}

// This is a visual connectivity simulation. Cable loads and switching conductors
// need a separate electrical design; the switch-to-light link is an assignment.
function suppliedCircuit(project, deviceId) {
  const start = project.devices.find(device => device.id === deviceId);
  if (!start) return { reason: 'Прибор не найден.' };
  const seen = new Set();
  let current = start;
  let incoming;
  while (current.type !== 'panel') {
    if (seen.has(current.id)) return { reason: 'В питающей цепи обнаружен замкнутый цикл.' };
    seen.add(current.id);
    const route = project.routes.find(item => item.origin === 'user' && item.kind === 'cable' && item.destinationId === current.id);
    if (!route) return { reason: 'Нет питающей линии: ' + current.name + '.' };
    incoming ||= route;
    if (connectionIssues(route, project.devices).length) return { reason: 'Проверьте соединения линии «' + route.name + '»: её концы не совпадают с приборами.' };
    const source = project.devices.find(device => device.id === route.sourceId);
    if (source?.type === 'panel' && (project.electricalCircuits || []).some(circuit =>
      circuit.panelId === source.id && circuit.rootRouteId === route.id && circuit.breakerOpen)) {
      return { reason: 'Автомат группы выключен.' };
    }
    current = source;
    if (!current || !canFeedFrom(current)) {
      return {
        reason:
          'Питающая цепь не доходит до щита.',
      };
    }
  }
  const circuit = incoming && circuitFor(incoming, project);
  return circuit ? { circuit } : { reason: 'Питающая цепь не доходит до щита.' };
}
export function lightingState(project, lightId) {
  if (project.devices.find(device => device.id === lightId)?.type !== 'light') return { on: false, reason: 'Светильник не найден.' };
  const controller = project.devices.find(device => device.type === 'switch' && device.targetIds?.includes(lightId));
  if (!controller) return { on: false, reason: 'Назначьте выключатель для этого светильника.' };
  const state = { on: false, switchId: controller.id };
  const lightSupply = suppliedCircuit(project, lightId);
  if (lightSupply.reason) return { ...state, reason: lightSupply.reason };
  const switchSupply = suppliedCircuit(project, controller.id);
  if (switchSupply.reason) return { ...state, reason: switchSupply.reason };
  if (lightSupply.circuit.id !== switchSupply.circuit.id) return { ...state, reason: 'Выключатель и светильник подключены к разным группам.' };
  return controller.isOn
    ? { ...state, on: true, reason: 'Свет включён.' }
    : { ...state, reason: 'Выключатель выключен.' };
}

export function cabinetLightingMeter(project, panel, branches = cabinetBranches(project, panel)) {
  if (panel?.type !== 'panel') return null;
  const linkedLights = new Set(branches.filter(branch => branch.circuit).flatMap(branch =>
    branch.routes.map(route => route.destinationId)));
  const lights = project.devices.filter(device =>
    device.type === 'light' && device.load?.ratedPowerW > 0 && linkedLights.has(device.id));
  if (!lights.length && panel.demoLightingWh === undefined) return null;

  const powerW = lights.reduce((total, device) =>
    total + (lightingState(project, device.id).on ? device.load.ratedPowerW : 0), 0);
  return { readingKWh: (panel.demoLightingWh ?? 0) / 1000, powerW };
}

export function simulateCabinetLightingHour(project, panelId) {
  const panel = project.devices.find(device => device.id === panelId);
  const meter = cabinetLightingMeter(project, panel);
  if (!meter || meter.powerW <= 0) throw new Error('Включите светильник с заданной мощностью в группе этого щита.');
  return editDevice(project, panelId, { demoLightingWh: (panel.demoLightingWh ?? 0) + meter.powerW });
}
import { validateInstallationSections } from './routeInstallation.js';
