import {floorSurfaces} from './surfaceCommands.js';
import {pointInPolygon, polygonEdges, segmentsIntersect2D} from './polygonGeometry.js';
import {equipmentPorts, equipmentPortConnectionState, EQUIPMENT_TYPES} from './equipmentModel.js';
import {DEVICE_TYPES} from './electricalModel.js';
import {routePortPurposeIssue} from './engineeringSystems.js';
import {INSTALLATION_METHODS, installationSectionIndex} from './routeInstallation.js';
import {floorRouteBindingReports} from './floorRouteBinding.js';
import {wallRouteBindingReports} from './wallRouteBinding.js';
import {waterNetworkReport} from './waterNetwork.js';
import {SYSTEMS, systemFor, routeLength} from './workspaceModel.js';

const samePoint = (a, b) => Array.isArray(a) && Array.isArray(b) && Math.hypot(...a.map((v, i) => v - b[i])) <= 1e-6;
const title = item => item.name || EQUIPMENT_TYPES[item.type]?.label || DEVICE_TYPES[item.type] || item.id;
const unique = values => [...new Set(values)];
const electricalSystem = device => ['data-panel', 'data-socket'].includes(device.type) ? 'data' : 'electric';

// Location in plan is descriptive context, never a connection, host or ownership.
// Boundary contact is included; arbitrary diagonals and concave rooms are supported.
export function contextRoomsForPath(rooms, points = []) {
  return rooms.filter(room => points.some(p => pointInPolygon(p, room.contour)) ||
    points.slice(1).some((b, i) => polygonEdges(room.contour).some(([c, d]) => segmentsIntersect2D(points[i], b, c, d))));
}

export function endpointContext(project, route, end) {
  const source = end === 'source', ref = route[source ? 'sourcePort' : 'destinationPort'];
  const point = source ? route.points[0] : route.points.at(-1);
  const systemId = systemFor(route)?.id;
  if (['electric', 'data'].includes(systemId)) {
    const id = route[source ? 'sourceId' : 'destinationId'];
    if (!id) return {status: 'free', label: 'Прибор не задан', message: 'Близость к прибору не создаёт электрическую связь.'};
    const device = (project.devices || []).find(d => d.id === id);
    if (!device) return {status: 'invalid', label: `Нет прибора ${id}`, message: 'Сохранённая ссылка потеряла объект.'};
    const owner = device.equipmentId && (project.equipment || []).find(e => e.id === device.equipmentId);
    const port = owner && equipmentPorts(owner).find(p => p.id === device.portId);
    const ownerValid = !device.equipmentId || !!port && port.system === systemId && samePoint(device.point, port.point);
    const valid = samePoint(point, device.point) && electricalSystem(device) === systemId && ownerValid;
    return {status: valid ? 'connected' : 'invalid', label: title(device), target: {type: 'device', id},
      message: valid ? 'Ссылка на прибор и координаты совпадают. Цепь и защита проверяются отдельно.' : !ownerValid ? 'Электрический прибор не согласован с портом оборудования.' : 'Система или конец линии не совпадают с прибором.'};
  }
  if (ref) {
    const item = (project.equipment || []).find(e => e.id === ref.equipmentId);
    const port = item && equipmentPorts(item).find(p => p.id === ref.portId);
    if (!port) return {status: 'invalid', label: item ? title(item) : `Нет объекта ${ref.equipmentId}`,
      target: item ? {type: 'equipment', id: item.id} : null, message: `Порт ${ref.portId} не найден.`};
    const issue = routePortPurposeIssue(route, port, item, source ? 'sourcePort' : 'destinationPort');
    const valid = samePoint(point, port.point) && !issue;
    return {status: valid ? 'connected' : 'invalid', label: `${title(item)} · ${port.label}`,
      target: {type: 'equipment', id: item.id}, message: issue || (valid ? 'Явная связь и координаты совпадают. Монтаж не подтверждён.' : 'Конец трассы смещён относительно порта.')};
  }
  if (source && route.sourceShowerId) {
    const shower = (project.finishes?.showerAssemblies || []).find(s => s.id === route.sourceShowerId);
    const room = shower && floorSurfaces(project).find(r => r.surfaceId === shower.surfaceId);
    const valid = !!room && shower.routeId === route.id && route.kind === 'pipe-sewer' && route.purpose === 'wastewater';
    return {status: valid ? 'declared' : 'invalid', label: shower ? 'Трап душевой' : `Нет душевой ${route.sourceShowerId}`,
      target: room ? {type: 'floor', id: room.surfaceId} : null,
      message: valid ? 'Двусторонняя ссылка сохранена. Геометрия выпуска и монтаж — в проверках душевой.' : 'Ссылка на душевую, её помещение или обратная связь не согласованы.'};
  }
  return {status: 'free', label: 'Порт не задан', message: 'Подпись начала/конца и близость не создают подключение.'};
}

// Derived index only. No saved context store, guessed links, duplicate quantities
// or implicit repairs. All rows retain the original IDs and exact saved geometry.
export function projectContext(project, rooms = floorSurfaces(project)) {
  const equipment = project.equipment || [], devices = project.devices || [];
  const water = waterNetworkReport(project), floorReports = floorRouteBindingReports(project),wallReports=wallRouteBindingReports(project);
  const roomIds = points => contextRoomsForPath(rooms, points).map(r => r.surfaceId);
  const routes = (project.routes || []).map(route => ({
    id: route.id, name: route.name || route.id, route, systemId: systemFor(route)?.id || null,
    lengthM: routeLength(route), roomIds: roomIds(route.points),
    source: endpointContext(project, route, 'source'), destination: endpointContext(project, route, 'destination'),
    water: water.routeStates[route.id] || null,
  }));
  const items = equipment.map(item => {
    const ports = equipmentPorts(item).map(port => {
      const separate = ['electric', 'data'].includes(port.system);
      const proxies = devices.filter(d => d.equipmentId === item.id && d.portId === port.id);
      const linked = routes.filter(r => separate
        ? proxies.some(d => r.route.sourceId === d.id || r.route.destinationId === d.id)
        : ['sourcePort', 'destinationPort'].some(field => r.route[field]?.equipmentId === item.id && r.route[field]?.portId === port.id));
      const status = separate ? linked.length
        ? linked.some(r => [r.source, r.destination].some(e => proxies.some(d => e.target?.id === d.id) && e.status === 'invalid')) ? 'invalid' : 'connected'
        : 'free' : equipmentPortConnectionState(item, port, project.routes);
      return {...port, status, routeIds: linked.map(r => r.id), deviceIds: proxies.map(d => d.id), separate};
    });
    return {id: item.id, type: 'equipment', name: title(item), item, ports, roomIds: roomIds([item.position]),
      routeIds: unique([...ports.flatMap(p => p.routeIds), ...routes.filter(r => devices.some(d => d.equipmentId === item.id && [r.route.sourceId, r.route.destinationId].includes(d.id))).map(r => r.id)])};
  });
  const deviceItems = devices.map(item => ({id: item.id, type: 'device', name: title(item), item, systemId: electricalSystem(item),
    roomIds: roomIds([item.point]), routeIds: routes.filter(r => [r.route.sourceId, r.route.destinationId].includes(item.id)).map(r => r.id),
    owner: items.find(e => e.id === item.equipmentId) || null}));
  const installations = [];
  for (const row of routes) {
    const assigned = new Set();
    for (const [recordIndex, section] of (row.route.installationSections || []).entries()) {
      const index = installationSectionIndex(row.route, section);
      if (index >= 0) assigned.add(index);
      const report = floorReports.find(r => r.routeId === row.id && r.sectionIndex === recordIndex)||wallReports.find(r=>r.routeId===row.id&&r.sectionIndex===recordIndex);
      const status = index < 0 || report?.status === 'stale' ? 'stale' : report?.status === 'conflict' ? 'conflict' : report?.status === 'incomplete' ? 'incomplete' : 'recorded';
      const room = rooms.find(r => r.surfaceId === section.floorBinding?.surfaceId);
      installations.push({routeId: row.id, index, recordIndex, method: section.method, status, section, report,
        // Stale records are visible, but never added to current segment totals.
        lengthM: index < 0 ? null : Math.hypot(...section.end.map((v, axis) => v - section.start[axis])),
        host: room ? {name: room.name, target: {type: 'floor', id: room.surfaceId}, layerId: section.floorBinding.layerId} : report?.face?{name:report.face.roomName+' · стена',target:{type:'wall',id:report.wall.id,faceId:report.face.id},layerId:section.hostLayer??'substrate'}:null,
        message: report?.message || (index < 0 ? 'Геометрия изменилась. Запись не назначена другому участку.' : 'Способ записан. Основание, технология и допустимость не подтверждены.')});
    }
    row.route.points.slice(1).forEach((_, index) => {
      if (!assigned.has(index)) installations.push({routeId: row.id, index, method: null, status: 'missing',
        lengthM: routeLength({points: row.route.points.slice(index, index + 2)}), message: 'Способ монтажа не задан для этого участка.'});
    });
  }
  const systems = SYSTEMS.map(system => {
    const members = routes.filter(r => r.systemId === system.id);
    const objects = items.filter(e => e.ports.some(p => p.system === system.id));
    const electrical = deviceItems.filter(d => d.systemId === system.id);
    return {...system, routes: members, objects, devices: electrical,
      lengthM: members.reduce((sum, r) => sum + r.lengthM, 0),
      roomIds: unique([...members.flatMap(r => r.roomIds), ...objects.flatMap(e => e.roomIds), ...electrical.flatMap(d => d.roomIds)])};
  });
  return {rooms, routes, items, devices: deviceItems, systems, installations,
    installationMethods: INSTALLATION_METHODS, waterLimits: water.warnings[0]};
}

export function selectedProjectContext(context, selection) {
  if (!selection) return null;
  if (selection.type === 'equipment') return context.items.find(e => e.id === selection.id) || null;
  if (selection.type === 'device') return context.devices.find(d => d.id === selection.id) || null;
  if (selection.type === 'route') {
    const row = context.routes.find(r => r.id === selection.id);
    return row ? {...row, type: 'route', routeIds: [row.id]} : null;
  }
  if (selection.type === 'floor') {
    const room = context.rooms.find(r => r.surfaceId === selection.id);
    if (!room) return null;
    // Only explicit floor hosts and shower references, never all nearby routes.
    const routeIds = unique(context.installations.filter(s => s.section?.floorBinding?.surfaceId === room.surfaceId).map(s => s.routeId));
    context.routes.filter(r => r.source.target?.type === 'floor' && r.source.target.id === room.surfaceId).forEach(r => routeIds.push(r.id));
    return {id: room.surfaceId, type: 'floor', name: `${room.name} · пол`, roomIds: [room.surfaceId], routeIds: unique(routeIds)};
  }
  return null;
}
