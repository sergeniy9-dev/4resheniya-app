import {serviceRouteMetrics} from './servicesModel.js';
import { SYSTEMS, routeLength } from './workspaceModel.js';
import { DEVICE_TYPES } from './electricalModel.js';
import { buildQuantityModel } from './quantityEngine.js';
import { ceilingSheetRows, ceilingSheetsHtml } from './technicalSheets.js';
import { BASEBOARD_TYPES, baseboardQuantities } from './baseboardModel.js';
import { floorConstructionReport } from './floorConstruction.js';
import {raisedFloorReport} from './surfaceCommands.js';
import {floorMixPurchase} from './floorMixQuantities.js';
import {floorJointReport} from './floorDoorways.js';
import {climateReportRows} from './climateModel.js';
import {floorSurfaces,measureProjectFloor} from './surfaceCommands.js';
import {floorRouteBindingReports,FLOOR_BINDING_LIMITS} from './floorRouteBinding.js';
import {wallRouteBindingReports,WALL_BINDING_LIMITS} from './wallRouteBinding.js';
import {showerChecks} from './showerAssembly.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {wallConstructionReport} from './wallConstruction.js';
import {partitionInsulation} from './partitionInsulation.js';
import {routePurposeLabel} from './engineeringSystems.js';
import {waterNetworkReport,equipmentValveClosed} from './waterNetwork.js';
import {equipmentPorts,isWaterFilter,isWaterManifold} from './equipmentModel.js';
import {objectElevationContext,equipmentVerticalIssue} from './objectElevation.js';
import {drainageReportRows,DRAINAGE_LIMITS} from './drainageNodes.js';

const numeric = value => Number.isFinite(value) ? value : 0;
const number = value => numeric(value).toLocaleString('ru-RU', { maximumFractionDigits: 3 });
const decimal = value => String(Number(numeric(value).toFixed(6)));
const wetNumber=value=>Number.isFinite(value)?decimal(value):'Не определено';
export function assemblyRows(project){
  const rows=[];
  const tagged=(project.equipment||[]).filter(e=>e.assemblyName);
  for(const item of tagged)rows.push([item.assemblyName,item.name,item.manufacturer,item.model,item.article,1,'шт.']);
  const byId=new Map(tagged.map(e=>[e.id,e]));
  for(const route of project.routes||[]){
    const a=byId.get(route.sourcePort?.equipmentId),b=byId.get(route.destinationPort?.equipmentId);
    if(a?.placementGroupId&&a.placementGroupId===b?.placementGroupId&&a.assemblyName===b.assemblyName)
      rows.push([a.assemblyName,route.name,route.material,'Ø '+route.diameterMm+' мм','',Number(routeLength(route).toFixed(3)),'м']);
  }
  return rows;
}
export const equipmentElevationRows=project=>{
 const rooms=floorSurfaces(project);
 return (project.equipment||[]).map(item=>{
  const c=objectElevationContext(project,item.position,rooms);
  return ['Высота оборудования',item.name,item.id,c.room?.name||'Помещение не найдено','Низ от нуля, мм',wetNumber(c.projectMm),'Чистый пол от нуля, мм',wetNumber(c.floorMm),'Низ от пола, мм',wetNumber(c.localMm),'База',c.mode==='explicit'?'Заданный состав и основание':c.mode==='legacy'?'Прежний условный ноль · не обмер':'Не определена','Источник основания',c.levels?.source||'Не задан','Проверка',equipmentVerticalIssue(project,item,item.position,rooms)||'Нет конфликта с плоским уровнем пола · не разрешение монтажа'];
 });
};
export const waterNetworkRows=project=>{
 const report=waterNetworkReport(project),items=project.equipment||[];
 if(!report.roots.length&&!Object.keys(project.hydraulics?.shutoffs||{}).length)return [];
 return [
   ['Вода · связность, не расчёт напора'],
   ...report.roots.map(id=>{const e=items.find(e=>e.id===id),v=project.hydraulics?.inlets?.[id];return ['Ввод',e.name,'Давление, бар',wetNumber(v?.pressureBar),'Источник',v?.source||'Не задан'];}),
   ...items.filter(e=>['shutoff-cws','shutoff-hws'].includes(e.type)).map(e=>['Кран',e.name,equipmentValveClosed(project,e)?'Закрыт в модели':'Открыт в модели']),
   ...items.filter(e=>isWaterFilter(e.type)).map(e=>['Фильтр',e.name,'Потери давления','Не рассчитаны']),
   ...items.filter(e=>isWaterManifold(e.type)).flatMap(e=>equipmentPorts(e)
     .filter(port=>/^(cws|hws)-\d+$/.test(port.id)).map(port=>['Выход коллектора',e.name,port.id,equipmentValveClosed(project,e,port.id)?'Закрыт в модели':'Открыт в модели'])),
   ...Object.entries(report.routeStates).map(([id,v])=>['Связность ветви',project.routes.find(r=>r.id===id).name,v.status,v.message,'Расход/давление ветви','Не рассчитаны']),
   ...report.warnings.map(w=>['Ограничение модели воды',w]),
 ];
};
const drainEnvelopeCsvRows=s=>{
 const n=s.drainEnvelope,r=s.envelope;
 if(!n)return [['Заложение подводки',s.name,'Не описано']];
 return [['Заложение подводки',s.name,r.status,'Изделие',n.product,'Источник',n.source],['Прямая подводка · часть общей трубы',s.name,'м',wetNumber(r.lengthM),'Не добавлять к общей длине трассы'],['Наружный габарит подводки',s.name,'Диаметр, мм',wetNumber(n.outerDiameterMm),'Оболочка на сторону, мм',wetNumber(n.protectionMm),'Резерв на сторону, мм',wetNumber(n.clearanceMm),'Слой комнаты',n.roomLayerId,'Слой душевой',n.showerLayerKey],...r.intervals.map(i=>['Заложение · свободное место',s.name,i.name,'Снизу после резерва, мм',wetNumber(Math.min(...i.ends.map(e=>e.bottomGapMm))),'Сверху после резерва, мм',wetNumber(Math.min(...i.ends.map(e=>e.topGapMm)))]),...[...r.errors,...r.unknown,...r.warnings].map(m=>['Проверка заложения подводки',s.name,m])];
};
const wetNodeCsvRows=s=>{
 const n=s.wetNode;
 const node=s.wetNodeReport;
 if(!n||!node)return [['Монтажный узел душевой',s.name,'Не описан']];
 return [['Монтажный узел душевой',s.name,node.status,'Материал',n.material,'Источник',n.source],
  ['Заходы на стены',s.name,'м²',wetNumber(node.quantities.wallAreaM2),'Высота над чистым полом, мм',n.heightMm??'Не задана'],
  ['Лента примыкания',s.name,n.bandProduct,'м',wetNumber(node.quantities.bandLengthM),'Без нахлёстов и запаса'],
  ['Внутренние углы',s.name,n.cornerProduct,'шт',wetNumber(node.quantities.cornerCount)],
  ['Корпус трапа',s.name,n.drain.product,'шт',wetNumber(node.quantities.drainCount),'Длина, мм',n.drain.lengthMm??'Не задана','Ширина, мм',n.drain.widthMm??'Не задана','Источник',n.drain.source],
  ['Манжета трапа',s.name,n.drain.sealProduct,'шт',wetNumber(node.quantities.collarCount),'Фланец, мм',n.drain.flangeMm??'Не задан','Проектный нахлёст, мм',n.drain.minLapMm??'Не задан'],
  ...[...node.errors,...node.unknown,...node.warnings].map(m=>['Проверка монтажного узла',s.name,m])];
};
const color = value => /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#637381';
const plain = value => Array.from(String(value ?? '')).filter(character => { const code = character.charCodeAt(0); return code >= 32 || [9,10,13].includes(code); }).join('');
export const escapeReportText = value => plain(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const validPoints = route => (route.points || []).filter(point => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite));
const measuredLength = route => routeLength({ points: validPoints(route) });
const safeRate = value => Math.max(0, numeric(value));
const systemOf = route => SYSTEMS.find(system => system.kinds.includes(route.kind));

export function reportQuantities(project) {
  const geometry = project.geometry || { height: 0, walls: [], openings: [] };
  const walls = geometry.walls || [];
  const xs = walls.flatMap(wall => [numeric(wall.x1), numeric(wall.x2)]);
  const zs = walls.flatMap(wall => [numeric(wall.z1), numeric(wall.z2)]);
  const minX = xs.length ? Math.min(...xs) : 0;
  const maxX = xs.length ? Math.max(...xs) : 0;
  const minZ = zs.length ? Math.min(...zs) : 0;
  const maxZ = zs.length ? Math.max(...zs) : 0;
  const bounds = { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ };
  const height = Math.max(0, numeric(geometry.height));
  const wallLength = walls.reduce((sum, wall) => sum + Math.hypot(numeric(wall.x2) - numeric(wall.x1), numeric(wall.z2) - numeric(wall.z1)), 0);
  const openingArea = (geometry.openings || []).filter(opening => walls.some(wall => wall.id === opening.wallId))
    .reduce((sum, opening) => sum + Math.max(0, numeric(opening.width)) * Math.max(0, numeric(opening.height)), 0);
  const roomMeasurement = measureProjectFloor(project);
  const floorArea = roomMeasurement.reason ? bounds.width * bounds.depth : roomMeasurement.area;
  const floorNote = roomMeasurement.reason ? 'Прямоугольная оценка по осям: ' + roomMeasurement.reason : 'Площади по внутренним граням стен, без дворов, дверных порогов и повторного учёта вложенных контуров.';
  const wallArea = Math.max(0, wallLength * height * 2 - openingArea * 2);
  const rates = project.finishes?.rates || {};
  const surfaceRows = [
    { id: 'floor', name: roomMeasurement.rooms.length ? 'Пол · помещения' : 'Пол · прямоугольная оценка', quantity: floorArea, note: floorNote },
    { id: 'wall', name: 'Стены · две стороны', quantity: wallArea, note: 'Длина по осям × высота × 2 − площадь проёмов × 2. Без откосов, торцов и поправок на пересечения.' },
    { id: 'ceiling', name: roomMeasurement.rooms.length ? 'Потолок · помещения' : 'Потолок · прямоугольная оценка', quantity: floorArea, note: floorNote },
  ].map(row => {
    const finish = project.finishes?.[row.id] || {};
    const thicknessMm = Math.max(0, numeric(finish.thicknessMm));
    const rate = safeRate(rates[row.id]);
    return { ...row, unit: 'м²', material: plain(finish.material), thicknessMm, volume: row.quantity * thicknessMm / 1000, rate, total: row.quantity * rate };
  });
  const routes = (project.routes || []).map(route => ({
    id: route.id, name: plain(route.name), systemId: systemOf(route)?.id || 'other',
    systemName: route.purpose ? routePurposeLabel(route) : systemOf(route)?.name || 'Прочие трассы', kind: plain(route.kind), length: measuredLength(route),
    waterBends: ['pipe-cws','pipe-hws'].includes(route.kind)?serviceRouteMetrics({...route,points:validPoints(route)}).bends:null,
    material: plain(route.material), installation: plain(route.installation), protection: plain(route.protection),
    covering: plain(route.covering), mountingDepthMm: Number.isFinite(route.mountingDepthMm) ? route.mountingDepthMm : null,
    hiddenWorkStatus: plain(route.hiddenWorkStatus), hiddenWorkAct: plain(route.hiddenWorkAct),
    source: plain(route.source), destination: plain(route.destination), diameterMm: Number.isFinite(route.diameterMm) ? route.diameterMm : null,
  }));
  const systems = [...SYSTEMS, ...(routes.some(route => route.systemId === 'other') ? [{ id: 'other', name: 'Прочие трассы', color: '#637381' }] : [])].map(system => {
    const members = routes.filter(route => route.systemId === system.id);
    return { id: system.id, name: system.name, color: color(system.color), length: members.reduce((sum, route) => sum + route.length, 0), count: members.length };
  });
  const routeRows = systems.map(system => {
    const rate = safeRate(rates[system.id]);
    return { id: system.id, name: system.name, unit: 'м', quantity: system.length, material: '', rate, total: system.length * rate,
      note: system.count + ' трасс. Геометрическая длина, включая подъёмы, без монтажного запаса.' };
  });
  const physicalDevices=(project.devices||[]).filter(device=>!device.equipmentId);
  const types = [...new Set(physicalDevices.map(device => device.type))];
  const devices = types.map(type => ({ type, name: DEVICE_TYPES[type] || plain(type), count: physicalDevices.filter(device => device.type === type).length }));
  const deviceRows = devices.map(device => ({ id: 'device-' + device.type, name: device.name, unit: 'шт.', quantity: device.count, material: '', rate: null, total: null, note: 'Приборы на плане; условные ставки для приборов не заданы.' }));
  const reviewItems = (project.review || []).map(item => ({ id: item.id, title: plain(item.title), status: item.status === 'done' ? 'done' : 'todo', note: plain(item.note) }));
  const review = { done: reviewItems.filter(item => item.status === 'done').length, total: reviewItems.length, items: reviewItems };
  const baseboards = (project.baseboards || []).map(item => ({
    id: item.id,
    name: plain(item.name),
    type: BASEBOARD_TYPES[item.type]?.label || plain(item.type),
    material: plain(item.material),
    installation: plain(item.installation),
    led: Boolean(item.features?.led),
    ...baseboardQuantities(project, item),
  }));
  const legacyRows = [...surfaceRows, ...routeRows, ...deviceRows];
  void legacyRows;

  const quantityModel = buildQuantityModel(project);
  const rows = quantityModel.rows;
  const wallPreparation=preparationReport(project);

  return {
    floorConstructions: floorConstructionReport(project),
    raisedFloors: raisedFloorReport(project),
    floorMixPurchase:floorMixPurchase(project),
    floorRouteBindings:floorRouteBindingReports(project),
    wallRouteBindings:wallRouteBindingReports(project),
    floorJoints: floorJointReport({...project.geometry,floorSurfaces:floorSurfaces(project),surfaceFinishes:project.surfaceFinishes},project.finishes?.floorJoints),
    showers:(project.finishes?.showerAssemblies||[]).map(s=>{
      const rooms=floorSurfaces(project),room=rooms.find(r=>r.surfaceId===s.surfaceId);
      const checks=showerChecks(s,{...project.geometry,floorSurfaces:rooms,surfaceFinishes:project.surfaceFinishes,routes:project.routes});
      return {...s,...checks,wetNode:s.wetNode,wetNodeReport:checks.wetNode,integration:room?roomFloorRegions(room,project.finishes.showerAssemblies,project.surfaceFinishes?.find(f=>f.surfaceId===s.surfaceId)?.construction):{errors:['Помещение не найдено.']}};
    }),
    wallConstructions: wallConstructionReport(project),
    partitionFrames: quantityModel.partitionFrames.map(f=>({...f,insulation:partitionInsulation(project.geometry.walls.find(w=>w.id===f.wallId),project.geometry.height,project.geometry.openings)})),
    installationWork: installationWorkReport(project,quantityModel.partitionFrames),
    wallPreparation,
    preparationPurchase: preparationPurchase(wallPreparation),
    roomMeasurement,
    floorNote,
    bounds,
    height,
    floorArea,
    wallArea,
    wallLength,
    openingArea,
    rows,
    systems,
    routes,
    devices,
    review,
    baseboards,

    quantityWarnings: quantityModel.warnings,
    quantityItems: quantityModel.items,

    conditionalTotal: quantityModel.conditionalTotal,
    ratedCount: quantityModel.ratedCount,
    unratedCount: quantityModel.unratedCount
  };
}

export function projectSvg(project) {
  const quantities = reportQuantities(project);
  const geometry = project.geometry || { walls: [], openings: [] };
  const points = (project.routes || []).flatMap(validPoints).concat((project.devices || []).map(device => device.point).filter(point => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite)));
  const b = quantities.bounds;
  const minX = Math.min(b.minX, ...points.map(point => point[0]));
  const maxX = Math.max(b.maxX, ...points.map(point => point[0]));
  const minZ = Math.min(b.minZ, ...points.map(point => point[2]));
  const maxZ = Math.max(b.maxZ, ...points.map(point => point[2]));
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = Math.min(72, 880 / spanX, 660 / spanZ);
  const sx = value => 80 + (numeric(value) - minX) * scale;
  const sz = value => 110 + (numeric(value) - minZ) * scale;
  const width = Math.max(740, Math.ceil(spanX * scale + 170));
  const diagramBottom = spanZ * scale + 110;
  const legendSystems = quantities.systems.filter(system => system.count);
  const legendRows = legendSystems.length + quantities.devices.length;
  const height = Math.ceil(diagramBottom + 110 + legendRows * 23 + 42);
  const e = escapeReportText;
  const walls = (geometry.walls || []).map(wall => '<line x1="' + sx(wall.x1) + '" y1="' + sz(wall.z1) + '" x2="' + sx(wall.x2) + '" y2="' + sz(wall.z2) + '" stroke="#c5cdd0" stroke-width="' + Math.max(2, numeric(wall.thickness) * scale) + '"><title>' + e(wall.id) + '</title></line>').join('');
  const roomLabels = quantities.roomMeasurement.rooms.map(room => '<text x="' + sx(room.label[0]) + '" y="' + sz(room.label[1]) + '" text-anchor="middle" font-size="12" fill="#254d60">' + e(room.name) + ' · ' + number(room.area) + ' м²</text>').join('');
  const openings = (geometry.openings || []).map(opening => {
    const wall = geometry.walls.find(item => item.id === opening.wallId);
    if (!wall) return '';
    const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
    if (!Number.isFinite(length) || !length) return '';
    const dx = (wall.x2 - wall.x1) / length;
    const dz = (wall.z2 - wall.z1) / length;
    const x1 = wall.x1 + dx * numeric(opening.position);
    const z1 = wall.z1 + dz * numeric(opening.position);
    const x2 = x1 + dx * numeric(opening.width);
    const z2 = z1 + dz * numeric(opening.width);
    const attrs = ' x1="' + sx(x1) + '" y1="' + sz(z1) + '" x2="' + sx(x2) + '" y2="' + sz(z2) + '"';
    return '<line' + attrs + ' stroke="#ffffff" stroke-width="' + (Math.max(2, numeric(wall.thickness) * scale) + 2) + '"/><line' + attrs + ' stroke="' + (opening.type === 'window' ? '#468cad' : '#9d8568') + '" stroke-width="2"' + (opening.type === 'window' ? '' : ' stroke-dasharray="5 4"') + '><title>' + (opening.type === 'window' ? 'Окно' : 'Дверь') + ' ' + number(opening.width) + ' × ' + number(opening.height) + ' м</title></line>';
  }).join('');
  const routeLines = (project.routes || []).map((route, index) => {
    const routePoints = validPoints(route);
    if (routePoints.length < 2) return '';
    const pointsText = routePoints.map(point => sx(point[0]) + ',' + sz(point[2])).join(' ');
    return '<polyline points="' + pointsText + '" fill="none" stroke="' + color(systemOf(route)?.color) + '" stroke-width="2.5" stroke-linejoin="round"><title>' + e(route.name) + ' · ' + number(measuredLength(route)) + ' м</title></polyline><text x="' + (sx(routePoints[0][0]) + 5) + '" y="' + (sz(routePoints[0][2]) - 6) + '" fill="#24353b" font-size="11">' + (index + 1) + '</text>';
  }).join('');
  const devices = (project.devices || []).map(device => {
    if (!Array.isArray(device.point) || device.point.length !== 3 || !device.point.every(Number.isFinite)) return '';
    const x = sx(device.point[0]); const y = sz(device.point[2]);
    const title = '<title>' + e(device.equipmentId?'Порт оборудования':DEVICE_TYPES[device.type] || device.type) + ' · ' + e(device.name) + ' · высота ' + number(device.point[1]) + ' м</title>';
    const mark = ['panel', 'junction', 'switch'].includes(device.type) ? '<rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="12" height="12" fill="#e8f0f2" stroke="#254d60"/>' : '<circle cx="' + x + '" cy="' + y + '" r="6" fill="#fff6d9" stroke="#254d60"/>';
    const symbol = device.equipmentId?'П':{ panel: 'Щ', junction: 'К', switch: 'В', light: 'С', socket: 'Р' }[device.type] || '?';
    return '<g>' + title + mark + '<text x="' + x + '" y="' + (y + 3) + '" font-size="8" text-anchor="middle" fill="#254d60">' + symbol + '</text></g>';
  }).join('');
  const x1 = sx(b.minX); const x2 = sx(b.maxX); const y1 = sz(b.minZ); const y2 = sz(b.maxZ);
  const dims = '<g stroke="#526973" stroke-width="1"><path d="M' + x1 + ' ' + (y2 + 22) + 'V' + (y2 + 36) + 'M' + x1 + ' ' + (y2 + 29) + 'H' + x2 + 'M' + x2 + ' ' + (y2 + 22) + 'V' + (y2 + 36) + '"/><path d="M' + (x2 + 23) + ' ' + y1 + 'H' + (x2 + 37) + 'M' + (x2 + 30) + ' ' + y1 + 'V' + y2 + 'M' + (x2 + 23) + ' ' + y2 + 'H' + (x2 + 37) + '"/></g><text x="' + ((x1 + x2) / 2) + '" y="' + (y2 + 48) + '" text-anchor="middle" font-size="12">' + number(b.width) + ' м по осям</text><text x="' + (x2 + 39) + '" y="' + ((y1 + y2) / 2) + '" font-size="12">' + number(b.depth) + ' м</text>';
  const legend = legendSystems.map((system, index) => '<line x1="40" y1="' + (diagramBottom + 90 + index * 23) + '" x2="68" y2="' + (diagramBottom + 90 + index * 23) + '" stroke="' + system.color + '" stroke-width="3"/><text x="80" y="' + (diagramBottom + 94 + index * 23) + '" font-size="13">' + e(system.name) + ': ' + number(system.length) + ' м · ' + system.count + ' трасс</text>').join('');
  const deviceLegend = quantities.devices.map((device, index) => '<text x="40" y="' + (diagramBottom + 94 + (index + legendSystems.length) * 23) + '" font-size="13">' + e(({ panel: 'Щ', junction: 'К', switch: 'В', light: 'С', socket: 'Р' }[device.type] || '?') + ' — ' + device.name) + ': ' + device.count + ' шт.</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" role="img" aria-label="План проекта" style="font-family:Arial,sans-serif;color:#24353b"><rect width="100%" height="100%" fill="#ffffff"/><text x="40" y="34" font-size="21" fill="#24353b">' + e(project.name || 'Проект') + '</text><text x="40" y="60" font-size="12" fill="#526973">Вид сверху · размеры в метрах · все трассы проекта · номера соответствуют ведомости</text>' + walls + roomLabels + openings + routeLines + devices + dims + legend + deviceLegend + '<text x="40" y="' + (height - 20) + '" font-size="11" fill="#526973">Эскиз по модели. Уровни трасс совмещены в проекции; отметки высот смотрите в проекте. Не рабочий чертёж.</text></svg>';
}

// Every field is quoted and potentially executable spreadsheet strings are prefixed.
// Whitespace before a formula is also treated as untrusted.
const csvCell = value => {
  let text = plain(value);
  if (/^[\s\uFEFF]*[=+\-@]/u.test(text) || /^[\t\r\n]/u.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
};
export function quantitiesCsv(project) {
  const q = reportQuantities(project);
  const rows = [
    ['Проект', project.name || 'Проект', 'Выгрузка', new Date().toISOString()],
    ...climateReportRows(project),
    ...assemblyRows(project).map(row=>['Состав сборки',...row]),
    ...equipmentElevationRows(project),
    ...q.floorRouteBindings.map(r=>['Привязка к слою пола · часть общей трассы',r.name,r.index>=0?r.index+1:'Точки изменились',r.status,r.binding.surfaceId,r.binding.layerId,'Габарит, мм',r.binding.outerDiameterMm,'Резерв, мм',r.binding.clearanceMm,'Источник',r.binding.source,r.message,'Не добавлять к общей длине; объёмы пола брутто']),
    ...q.wallRouteBindings.map(r=>['Габарит в стене · часть общей трассы',r.name,r.index>=0?r.index+1:'Точки изменились',r.status,r.section.faceId,r.section.hostLayer??'substrate','Габарит, мм',r.binding.outerDiameterMm,'Резерв, мм',r.binding.clearanceMm,'Источник',r.binding.source,r.message,'Не добавлять к общей длине; занятое сечение задано отдельно']),
    ['Раздел', 'Позиция', 'Ед.', 'Количество', 'Материал', 'Толщина, мм', 'Усл. ед./ед.', 'Итого, усл. ед.', 'Примечание'],
    ...q.rows.map(row => ['Итог по категории', row.name, row.unit, decimal(row.quantity), row.material, row.thicknessMm ?? '', row.rate ?? '', row.total === null ? '' : decimal(row.total), row.note]),
    ['Условный итог', '', '', '', '', '', '', decimal(q.conditionalTotal), 'Не рубли, не коммерческая смета. Нулевые ставки не заданы. Приборы, запас и отдельные операции не оценены.'],
    [],
    ['Помещение', 'Площадь, м²', 'Периметр, м'],
    ...q.roomMeasurement.rooms.map(room => [room.name, decimal(room.area), decimal(room.perimeter)]),
    ['Фальшпол','Помещение','Панелей','Подрезок','Опорных точек','Люков','Высота до верха панели, мм','Примечание','Чистая площадь, м²'],
    ...q.raisedFloors.map(r=>r.error?['Фальшпол',r.name,'','','','','',r.error]:
      ['Фальшпол',r.name,r.panels.length,r.cutCount,r.supports.length,r.hatchCount,r.heightMm,
        r.staleHatches.length?'Проверьте люки после изменения контура.':'Опорные точки требуют проверки.',decimal(r.areaM2)]),
    ['Люки фальшпола','Помещение','Панель','X от границы, мм','Z от границы, мм'],
    ...q.raisedFloors.flatMap(r=>(r.panels||[]).filter(p=>p.hatch).map(p=>
      ['Люк фальшпола',r.name,p.id,Math.round((p.x+p.w/2-r.x)*1000),Math.round((p.z+p.h/2-r.z)*1000)])),
    [],
    ['Слои пола · объёмы брутто', 'Помещение', 'Материал', 'Площадь, м²', 'Толщина, мм', 'Низ от чистого пола, мм', 'Верх, мм', 'Объём, м³', 'Масса, кг', 'Источник'],
    ['Заливка · закупка сухой смеси','Изделие','Без запаса, кг','С запасом, кг','Мешков','Фасовка, кг','К закупке, кг','Остаток, кг','Источник'],
    ...q.floorMixPurchase.items.map(g=>['Сухая смесь пола',g.product.name,decimal(g.dryKg),decimal(g.requiredKg),g.bags,g.product.bagKg,decimal(g.purchasedKg),decimal(g.remainderKg),g.product.source,'A × h × кг/м²/мм; округление после суммирования; расход приблизительный, не плотность готового слоя']),
    ...q.floorMixPurchase.items.flatMap(g=>g.rooms.map(r=>['Расчёт заливки по комнате',r.name,decimal(r.areaM2),r.thicknessMm,g.product.kgM2Mm,decimal(r.dryKg),r.reservePercent,decimal(r.requiredKg),g.product.source])),
    ...q.floorMixPurchase.warnings.map(w=>['Неполная закупка пола',w]),
    ...q.showers.flatMap(s=>[['Душевая',s.name,'Перепад, мм',decimal(s.section.riseMm),'Источник',s.source,'Проверки',s.issues.join(' ')],['Связь трапа',s.name,'Трасса',s.routeId,'Статус',s.connection.status,s.connection.message,'Минимальный проектный уклон трубы, %',s.drainDesign?.minSlopePercent??'Не задан','Источник ограничения',s.drainDesign?.source||'Не задан'],['Душевая · начало сборки от общего нуля, мм',s.name,s.placement.valid?s.section.floorLevelMm:'Не определено','Чистый пол комнаты, мм',s.placement.roomFinishedMm,'Выпуск Y в сцене, м',Number.isFinite(s.section.outlet[1])?decimal(s.section.outlet[1]):'Не определён','Трасса не перемещена автоматически'],['Участок пола',s.name,s.placement.replacement?'Замена слоёв комнаты':'Над полом',s.placement.replacement?`${s.integration.errors.length?'Не определена':s.integration.excludedAreaM2} м² исключается из слоёв комнаты`:'Возможное пересечение сборок',s.integration.errors.join(' ')],...s.section.layers.map(l=>['Душевая · отдельный объём брутто',s.name,l.name,'м³',l.volumeM3<0||!s.placement.valid||s.integration.errors.length?'Не определён':decimal(l.volumeM3),s.placement.replacement?'Без повторного учёта слоёв комнаты; без вычета корпуса трапа и трубы.':'Не объединён с общей конструкцией пола; возможное пересечение.'])]),
    ...q.showers.flatMap(wetNodeCsvRows),
    ...q.showers.flatMap(drainEnvelopeCsvRows),
    ...q.floorJoints.map(j=>['Стык пола',j.openingId,'м',j.lengthM===null?'Не определено':decimal(j.lengthM),j.product,j.widthMm,'','',`${j.name}; выступ ${j.heightMm} мм; ${j.source}; ${j.warning}. Без запаса; не включён в стоимость.`]),
    ...q.floorConstructions.flatMap(room => room.error ? [['Неполный расчёт',room.name,room.error]] : [
      ['Отметки пола от общего нуля, мм',room.name,'Основание',room.levels.baseMm??'Не определено','Чистый пол',room.levels.finishedMm,room.levels.explicit?'Основание зафиксировано':'Условный чистовой ноль','Источник',room.levels.source||'Не задан'],
      ['Площадь слоёв пола',room.name,'Комната без душевой, м²',decimal(room.roomAreaM2),'Внутренние дверные проходы, м²',decimal(room.doorwayAreaM2),'Итого, м²',decimal(room.areaM2),'Наружные пороги не учтены'],
      ...room.consequences.doors.map(d=>{const side=d.sides.find(s=>s.surfaceId===room.surfaceId);return ['Примыкание пола к двери',room.name,d.name,'Низ проёма от пола, мм',side.sillOffsetMm,'Просвет, мм',side.clearHeightMm??'Не определён','Перепад между комнатами, мм',d.deltaMm===null?'Не определён':Math.abs(d.deltaMm),'Геометрия модели; полотно и допустимость не проверены'];}),
      ...room.rows.map(layer=>['Слой пола',room.name,layer.material,decimal(room.areaM2),layer.thicknessMm,layer.bottomMm,layer.topMm,decimal(layer.volumeM3),layer.massKg===null?'Не определена':decimal(layer.massKg),layer.source]),
      ...room.warnings.map(w=>['Примечание конструкции',room.name,w]),
    ]),
    [],
    ['Слои стен · объёмы брутто', 'Стена', 'Материал', 'Площадь, м²', 'Толщина, мм', 'Объём, м³', 'Источник'],
    ['Каркас перегородки','Стена','Позиция','Количество','Ед.','Источник / ограничения'],
    ...q.partitionFrames.filter(f=>f.insulation).map(f=>['Изоляция каркаса',f.wallId,f.insulation.config.material,f.insulation.quantity?.volumeM3??'Не определено','м³',f.insulation.config.source,f.insulation.quantity?.massKg??'Не определено','кг',f.insulation.warnings.join(' ')]),
    ...q.partitionFrames.flatMap(f=>f.uaScrews.map(n=>['Обшивка → UA',f.wallId,n.openingId,n.quantity??'Не определено','шт.',n.config?`${n.config.product}; ${n.config.source}; ${n.source}; ${n.warnings.join(' ')}`:n.warnings.join(' ')])),
    ...q.partitionFrames.flatMap(f=>f.sheathing?[
      ['Обшивка вокруг двери',f.wallId,'Нетто двух сторон',f.sheathing.areaM2??'Не определено','м²','Не закупочный раскрой; крепёж не рассчитан'],
      ...f.sheathing.warnings.map(w=>['Ограничение раскроя',f.wallId,w]),
    ]:[]),
    ...q.partitionFrames.flatMap(f=>f.openingNodes.flatMap(n=>n.fixing.quantity?[
      ['Уголки UA',f.wallId,n.fixing.config.product,n.fixing.quantity.brackets,'шт.',n.fixing.config.source],
      ['Болты уголков',f.wallId,n.fixing.config.bolt,n.fixing.quantity.bolts,'шт.',n.fixing.warning],
      ['Анкеры уголков',f.wallId,n.fixing.config.anchor,n.fixing.quantity.anchors,'шт.',n.fixing.warning],
    ]:[['Крепление UA не определено',f.wallId,n.openingId]])),
    ...q.partitionFrames.flatMap(f=>f.openingNodes.flatMap(n=>n.quantity?[
      ['Узел проёма',f.wallId,n.openingId,'UA',n.quantity.uaLengthM,'м',n.source],
      ['Перемычка (заготовка)',f.wallId,n.openingId,n.quantity.lintelBlankM,'м',n.source],
      ['Узел: ограничения',f.wallId,n.openingId,n.warnings.join(' ')],
    ]:[['Неполный узел проёма',f.wallId,n.openingId,n.warnings.join(' ')]])),
    ...q.partitionFrames.flatMap(f=>f.anchorage.quantity===null?[['Крепления ПН не определены',f.wallId,f.anchorage.warnings.join(' ')]]:[
      ['Крепления ПН',f.wallId,f.anchorage.config.fastener,f.anchorage.quantity,'шт.',f.anchorage.config.source],
      ['Лента под ПН',f.wallId,'Без запаса',f.anchorage.tapeLengthM,'м','Без боковых примыканий'],
      ['Основания',f.wallId,f.anchorage.config.floorBase,f.anchorage.config.ceilingBase],
      ...f.anchorage.warnings.map(w=>['Ограничения креплений',f.wallId,w]),
    ]),
    ...q.partitionFrames.flatMap(f=>f.quantities?[
      ['Каркас',f.wallId,'ПС',f.quantities.studLengthM,'м',f.source],
      ['Каркас',f.wallId,'ПН',f.quantities.trackLengthM,'м',f.source],
      ['Каркас',f.wallId,'Обшивка',f.quantities.boardAreaM2,'м²','Не закупочный раскрой'],
      ['Каркас',f.wallId,'TN25',f.quantities.screwCount,'шт.',f.source],
      ...f.warnings.map(w=>['Ограничение',f.wallId,w]),
    ]:[['Неполный расчёт каркаса',f.wallId,f.warnings.join(' ')]]),
    ...q.wallConstructions.flatMap(w=>w.rows.map(l=>['Слой стены',w.id,l.material,decimal(w.areaM2),l.thicknessMm,decimal(l.volumeM3),l.source])),
    ['№ трассы', 'Система', 'Название', 'Длина, м', 'Диаметр, мм', 'Материал', 'Монтаж', 'Защитная оболочка', 'Начало', 'Конец', 'Повороты ХВС/ГВС', 'Фитинги ХВС/ГВС, ориентир, шт.'],
    ...q.routes.map((route, index) => [index + 1, route.systemName, route.name, decimal(route.length), route.diameterMm ?? 'Не задан', route.material, route.installation, route.protection, route.source, route.destination, route.waterBends??'', route.waterBends??'']),
    [],
    ['Плинтус', 'Тип', 'Материал', 'Чистая длина, м', 'С запасом, м', 'Планки, шт.', 'LED, Вт'],
    ...q.baseboards.map(item => [item.name, item.type, item.material, decimal(item.lengthM), decimal(item.orderedM), item.pieces, decimal(item.ledPowerW)]),
    [],
    ['Контроль', 'Статус', 'Комментарий'],
    ['Монтажные работы','Грань','Операция','Количество','Ед.'],
    ...q.installationWork.rows.map(r=>['Работы',r.name,r.work,decimal(r.quantity),r.unit]),
    ...q.installationWork.warnings.map(w=>['Неполный учёт работ',w]),
    ['Сводная закупка подготовки','Смесь','Потребность с запасом, кг','Фасовка, кг','Мешки','К закупке, кг','Остаток, кг','Источник'],
    ...q.preparationPurchase.items.map(p=>['Закупка',p.material,decimal(p.requiredKg),p.bagKg,p.bags,decimal(p.purchasedKg),decimal(p.remainderKg),p.source]),
    ...q.preparationPurchase.warnings.map(w=>['Неполная закупка',w]),
    ['Материалы подготовки · по граням','Операция','Смесь','С запасом, кг','Фасовка, кг','Мешки','Источник'],
    ...q.wallPreparation.flatMap(r=>r.error?[[r.name,'Ошибка',r.error]]:r.quantity.products.map(p=>[r.name,p.operation,p.material,decimal(p.orderedKg),p.bagKg,p.bags,p.source])),
    ['Подготовка стены','Смесь','Площадь, м²','Слой, мм','Слой, кг','Заделка, кг','С запасом, кг','Мешки','Источник / замечание'],
    ...q.wallPreparation.map(r=>r.error?[r.name,'','','','','','','',r.error]:[r.name,r.quantity.material,decimal(r.quantity.area),r.quantity.thicknessMm,decimal(r.quantity.layerKg),decimal(r.quantity.fillKg),decimal(r.quantity.orderedKg),r.quantity.bags,r.quantity.source]),
    ...q.review.items.map(item => [item.title, item.status === 'done' ? 'Отмечено пользователем' : 'Не отмечено', item.note]),
    ...q.quantityWarnings.map(item => ['Замечание ведомости', item.message]),
    ...waterNetworkRows(project),
    ...drainageReportRows(project),
    ...(project.ceilings || []).flatMap(c => [[], ...ceilingSheetRows(c, project)]),
  ];
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
}
import {preparationReport,preparationPurchase} from './wallPreparation.js';
import {installationWorkReport} from './installationWorkReport.js';

function floorElevationReportHtml(room) {
 const e=escapeReportText,l=room.levels;
 return '<p>От общего проектного нуля: основание '+(l.baseMm===null?'не определено':number(l.baseMm)+' мм')+' · чистый пол '+number(l.finishedMm)+' мм. '+(l.explicit?'Основание зафиксировано.':'Условный чистовой ноль; основание не привязано.')+' Источник: '+e(l.source||'не задан')+'</p>'+
  room.consequences.doors.map(d=>{const s=d.sides.find(side=>side.surfaceId===room.surfaceId);return '<p>Примыкание к двери · '+e(d.name)+': низ проёма от пола '+number(s.sillOffsetMm)+' мм · геометрический просвет '+(s.clearHeightMm===null?'не определён':number(s.clearHeightMm)+' мм')+' · перепад между комнатами '+(d.deltaMm===null?'не определён':number(Math.abs(d.deltaMm))+' мм')+'. Полотно, открывание и допустимость не проверены.</p>';}).join('');
}

export function projectReportHtml(project) {
  const q = reportQuantities(project);
  const warnings = (q.quantityWarnings.length ? '<h2>Замечания ведомости</h2><ul>' + q.quantityWarnings.map(item => '<li>' + escapeReportText(item.message) + '</li>').join('') + '</ul>' : '') + (q.floorJoints.length?'<h2>Стыки пола · без запаса и стоимости</h2>'+q.floorJoints.map(j=>'<p>'+escapeReportText(j.name)+' · '+escapeReportText(j.product)+' · '+(j.lengthM===null?'Длина не определена':number(j.lengthM)+' м')+' · '+j.widthMm+' × '+j.heightMm+' мм · '+escapeReportText(j.source)+' · '+escapeReportText(j.warning)+'</p>').join(''):'');
  const e=escapeReportText;
  const floorPurchase='<h2>Заливка пола · закупка сухой смеси</h2><p>Площадь по внутренним граням плюс половины внутренних дверных проходов для общей заливки, минус заменяющая пол душевая. A × h × паспортный расход. Запас задан пользователем. Мешки округлены после объединения одинаковых спецификаций. Расход приблизительный; это не масса готовой стяжки, не коммерческая смета и не разрешение на монтаж.</p><table><tr><th>Смесь</th><th>Без запаса, кг</th><th>С запасом, кг</th><th>Мешки × кг</th><th>К закупке / остаток, кг</th><th>Источник</th></tr>'+q.floorMixPurchase.items.map(g=>'<tr><td>'+e(g.product.name)+'</td><td>'+number(g.dryKg)+'</td><td>'+number(g.requiredKg)+'</td><td>'+g.bags+' × '+number(g.product.bagKg)+'</td><td>'+number(g.purchasedKg)+' / '+number(g.remainderKg)+'</td><td>'+e(g.product.source)+'</td></tr>').join('')+'</table>'+q.floorMixPurchase.warnings.map(w=>'<p>Не определено: '+e(w)+'</p>').join('');
  const preparation=q.wallPreparation.length?'<h2>Материалы подготовки стен</h2><p>Расчёт отдельно от условной стоимости. Мешки округлены по каждой грани, без объединения закупки. Заделка не включает неописанные коробки; пригодность смеси требует проверки.</p><table><thead><tr><th>Грань</th><th>Операция / материал</th><th>С запасом, кг</th><th>Фасовка / мешки</th><th>Источник</th></tr></thead><tbody>'+q.wallPreparation.flatMap(r=>r.error?['<tr><td>'+e(r.name)+'</td><td colspan="4">'+e(r.error)+'</td></tr>']:r.quantity.products.map(p=>'<tr><td>'+e(r.name)+'</td><td>'+e(p.operation)+' · '+e(p.material)+'</td><td>'+number(p.orderedKg)+'</td><td>'+number(p.bagKg)+' кг / '+p.bags+'</td><td>'+e(p.source)+'</td></tr>')).join('')+'</tbody></table>':'';
  const purchase=q.wallPreparation.length?'<h2>Сводная закупка подготовки</h2><p>Объединены только совпадающие названия смеси, источники и фасовки. Запас уже включён; мешки округлены после суммирования.</p>'+q.preparationPurchase.warnings.map(w=>'<p>Неполный расчёт: '+e(w)+'</p>').join('')+'<table><tr><th>Смесь</th><th>Потребность, кг</th><th>Мешки × кг</th><th>К закупке, кг</th><th>Остаток, кг</th></tr>'+q.preparationPurchase.items.map(p=>'<tr><td>'+e(p.material)+'</td><td>'+number(p.requiredKg)+'</td><td>'+p.bags+' × '+number(p.bagKg)+'</td><td>'+number(p.purchasedKg)+'</td><td>'+number(p.remainderKg)+'</td></tr>').join('')+'</table>':'';
  const work='<h2>Монтажные работы · по заданным данным</h2><p>Не подтверждает допустимость штробления. Подрозетники внесены отдельной ведомостью, не определены автоматически из 3D.</p>'+q.installationWork.warnings.map(w=>'<p>'+e(w)+'</p>').join('')+'<table>'+q.installationWork.rows.map(r=>'<tr><td>'+e(r.name)+'</td><td>'+e(r.work)+'</td><td>'+number(r.quantity)+' '+e(r.unit)+'</td></tr>').join('')+'</table>';
  const floors=q.floorConstructions.length?'<h2>Конструкции пола по помещениям</h2><p>Слои снизу вверх. В таблице — локальные отметки от чистого пола комнаты. Общие отметки приведены отдельно. Объёмы брутто, без вычета инженерии; отдельно от условной стоимости.</p>'+q.floorConstructions.map(room=>'<h3>'+e(room.name)+'</h3>'+(room.error?'<p>'+e(room.error)+'</p>':floorElevationReportHtml(room)+'<p>Толщина '+number(room.thicknessMm)+' мм · верх основания '+number(room.bottomMm)+' мм от локального чистого пола</p><table><tr><th>Материал</th><th>Толщина, мм</th><th>Низ / верх от чистого пола, мм</th><th>Объём, м³</th><th>Масса, кг</th><th>Источник</th></tr>'+room.rows.map(l=>'<tr><td>'+e(l.material)+'</td><td>'+number(l.thicknessMm)+'</td><td>'+number(l.bottomMm)+' / '+number(l.topMm)+'</td><td>'+number(l.volumeM3)+'</td><td>'+(l.massKg===null?'Не определена':number(l.massKg))+'</td><td>'+e(l.source)+'</td></tr>').join('')+'</table>'+room.warnings.map(w=>'<p>'+e(w)+'</p>').join('')+'<p>'+e(room.note)+'</p>')).join(''):'';
  const frames=q.partitionFrames.length?'<h2>Каркасы перегородок · раскладка</h2><p>Не сертификат соответствия. Полная раскладка пока только для сплошных перегородок. Позиции креплений ПН и явно заданные UA-узлы приведены отдельно ниже; закупочный раскрой не включён.</p>'+q.partitionFrames.map(f=>'<h3>Стена '+e(f.wallId)+'</h3>'+(f.quantities?'<p>ПС '+number(f.quantities.studLengthM)+' м · ПН '+number(f.quantities.trackLengthM)+' м · обшивка '+number(f.quantities.boardAreaM2)+' м² · TN25 '+f.quantities.screwCount+' шт.</p>':'<p>Неполный расчёт.</p>')+f.warnings.map(w=>'<p>'+e(w)+'</p>').join('')+'<p>Источник: '+e(f.source)+'</p>').join(''):'';
  const nodes=q.partitionFrames.map(f=>'<h3>Монтажные узлы · '+e(f.wallId)+'</h3>'+(f.anchorage.quantity===null?'<p>Крепления ПН не определены.</p>':'<p>Позиции креплений ПН: '+f.anchorage.quantity+' шт. · '+e(f.anchorage.config.fastener)+' · лента под ПН '+number(f.anchorage.tapeLengthM)+' м без запаса. Основания: '+e(f.anchorage.config.floorBase)+' / '+e(f.anchorage.config.ceilingBase)+'. Источник: '+e(f.anchorage.config.source)+'</p>')+f.anchorage.warnings.map(w=>'<p>'+e(w)+'</p>').join('')+f.openingNodes.map(n=>'<p>Проём '+e(n.openingId)+' · '+(n.quantity?'UA '+number(n.quantity.uaLengthM)+' м · заготовка перемычки '+number(n.quantity.lintelBlankM)+' м':'неполный узел')+' · '+e(n.source)+'</p>'+n.warnings.map(w=>'<p>'+e(w)+'</p>').join('')).join('')).join('');
  const cuts=q.partitionFrames.filter(f=>f.sheathing).map(f=>'<h3>Обшивка вокруг двери · '+e(f.wallId)+'</h3><p>Нетто двух сторон: '+(f.sheathing.areaM2===null?'не определено':number(f.sheathing.areaM2)+' м²')+'</p>'+f.sheathing.warnings.map(w=>'<p>'+e(w)+'</p>').join('')).join('');
  const brackets=q.partitionFrames.flatMap(f=>f.openingNodes.map(n=>'<p>Крепление UA · '+e(n.openingId)+': '+(n.fixing.quantity?e(n.fixing.config.product)+' · '+n.fixing.quantity.brackets+' уголка · '+n.fixing.quantity.bolts+' болтов · '+n.fixing.quantity.anchors+' анкеров. '+e(n.fixing.warning)+' Источник: '+e(n.fixing.config.source):'не определено')+'</p>')).join('');
  const uaScrews=q.partitionFrames.flatMap(f=>f.uaScrews.map(n=>'<p>Обшивка → UA · '+e(f.wallId)+' / '+e(n.openingId)+': '+(n.quantity===null?'не определено':'TB25 '+n.quantity+' шт. · '+e(n.config.source))+' · '+e(n.warnings.join(' '))+'</p>')).join('')+q.partitionFrames.filter(f=>f.insulation).map(f=>'<p>Изоляция каркаса '+e(f.wallId)+' · '+e(f.insulation.config.material)+': '+(f.insulation.quantity?number(f.insulation.quantity.volumeM3)+' м³ · '+number(f.insulation.quantity.massKg)+' кг':'не определено')+' · '+e(f.insulation.config.source)+' · '+e(f.insulation.warnings.join(' '))+'</p>').join('');
  const showers=q.showers.map(s=>'<h2>'+e(s.name)+'</h2><p>Перепад '+number(s.section.riseMm)+' мм; источник: '+e(s.source||'не задан')+'</p><p>Связь трапа: '+e(s.routeId||'не выбрана')+' · '+e(s.connection.message)+'</p><p>Минимальный проектный уклон трубы: '+(s.drainDesign?number(s.drainDesign.minSlopePercent)+' % · '+e(s.drainDesign.source):'не задан')+'</p><p>'+e(s.issues.join(' '))+'</p><p>'+e(s.integration.errors.join(' '))+'</p><p>'+(s.placement.replacement?'Замена участка пола: '+(s.integration.errors.length?'площадь не определена':number(s.integration.excludedAreaM2)+' м² исключается из каждого слоя комнаты')+'. Отсчёт от общего основания; без повторного учёта.':'Объёмы отдельно от общей конструкции пола; возможное пересечение.')+'</p><p>Без вычета корпуса трапа и трубы. Это не расчёт несущей способности или разрешение на монтаж.</p><table>'+s.section.layers.map(l=>'<tr><td>'+e(l.name)+'</td><td>'+number(l.topMm-l.bottomMm)+' мм</td><td>'+(l.volumeM3<0||!s.placement.valid||s.integration.errors.length?'Не определён':number(l.volumeM3)+' м³')+'</td></tr>').join('')+'</table>').join('');
  const wetNodes='<h2>Монтажные узлы душевых</h2><table>'+q.showers.flatMap(s=>[...wetNodeCsvRows(s),...drainEnvelopeCsvRows(s)]).map(row=>'<tr>'+row.map(v=>'<td>'+e(v)+'</td>').join('')+'</tr>').join('')+'</table>';
  const drain=drainageReportRows(project);
  const water=(drain.length?'<h2>Узлы отвода · связь и профиль</h2><p>'+e(DRAINAGE_LIMITS)+'</p><table>'+drain.map(row=>'<tr>'+row.map(v=>'<td>'+e(v)+'</td>').join('')+'</tr>').join('')+'</table>':'')+(waterNetworkRows(project).length?'<h2>Связность водоснабжения</h2><table>'+waterNetworkRows(project).map(row=>'<tr>'+row.map(v=>'<td>'+e(v)+'</td>').join('')+'</tr>').join('')+'</table>':'');
  const climate=project.climate?'<h2>Воздух и тепло · эскизный баланс</h2><table>'+climateReportRows(project).map(row=>'<tr>'+row.map(v=>'<td>'+e(v)+'</td>').join('')+'</tr>').join('')+'</table>':'';
  const floorBindings=q.floorRouteBindings.length?'<h2>Привязки трасс к слоям пола</h2><p>'+e(FLOOR_BINDING_LIMITS)+'</p>'+q.floorRouteBindings.map(r=>'<p>'+e(r.name)+' · '+e(r.binding.surfaceId)+' / '+e(r.binding.layerId)+' · '+e(r.status)+' · габарит '+number(r.binding.outerDiameterMm)+' мм; резерв '+number(r.binding.clearanceMm)+' мм · '+e(r.message)+' Источник: '+e(r.binding.source)+'. Часть общей длины трассы, без повторного количества.</p>').join(''):'';
  const wallBindings=q.wallRouteBindings.length?'<h2>Габариты трасс в стенах</h2><p>'+e(WALL_BINDING_LIMITS)+'</p>'+q.wallRouteBindings.map(r=>'<p>'+e(r.name)+' · '+e(r.section.faceId)+' · '+e(r.status)+' · габарит '+number(r.binding.outerDiameterMm)+' мм; резерв '+number(r.binding.clearanceMm)+' мм · '+e(r.message)+' Источник: '+e(r.binding.source)+'</p>').join(''):'';
  const parts=assemblyRows(project);
  const partsTable=parts.length?'<h2>Состав сборок · уже учтено в проекте</h2><table>'+parts.map(row=>'<tr>'+row.map(value=>'<td>'+escapeReportText(String(value??''))+'</td>').join('')+'</tr>').join('')+'</table>':'';
  const equipmentHeights=equipmentElevationRows(project);
  const elevationTable=equipmentHeights.length?'<h2>Оборудование · общий ноль и чистый пол</h2><p>Отметки в миллиметрах. Производные от сохранённой позиции и плоского пола комнаты; не второй реестр уровней. Локальная душевая, утопленный корпус и монтаж требуют отдельной проверки.</p><table>'+equipmentHeights.map(row=>'<tr>'+row.map(v=>'<td>'+e(v)+'</td>').join('')+'</tr>').join('')+'</table>':'';
  return projectBaseReportHtml(project).replace('</body>', frames + nodes + cuts + brackets + uaScrews + floors + floorPurchase + floorBindings + wallBindings + partsTable + elevationTable + work + purchase + preparation + warnings + showers + wetNodes + water + climate + ceilingSheetsHtml(project) + '</body>');
}

function projectBaseReportHtml(project) {
  const q = reportQuantities(project);
  const e = escapeReportText;
  const rows = q.rows.map(row => '<tr><td>' + e(row.name) + '</td><td>' + number(row.quantity) + ' ' + e(row.unit) + '</td><td>' + e(row.material || '—') + '<small>'+e(row.note||'')+'</small></td><td>' + (row.thicknessMm === undefined ? '—' : number(row.thicknessMm) + ' мм') + '</td><td>' + (row.rate > 0 ? number(row.rate) : 'Не задана') + '</td><td>' + (row.rate > 0 ? number(row.total) : '—') + '</td></tr>').join('');
  const routeRows = q.routes.map((route, index) => '<tr><td>' + (index + 1) + '</td><td>' + e(route.name) + '<small>' + e(route.systemName) + '</small></td><td>' + number(route.length) + ' м<small>Ø ' + (route.diameterMm === null ? 'не задан' : number(route.diameterMm) + ' мм') + '</small>' + (route.waterBends===null?'':'<small>Повороты '+route.waterBends+' · фитинги ≈ '+route.waterBends+' шт.</small>') + '</td><td>' + e(route.material || 'Не задан') + '</td><td>' + e(route.installation || 'Не задан') + '<small>' + e(route.covering || 'Слой укрытия не задан') + (route.mountingDepthMm === null ? '' : ' · глубина ' + number(route.mountingDepthMm) + ' мм') + '</small><small>' + e(route.protection) + '</small><small>Скрытые работы: ' + e(route.hiddenWorkStatus || 'не задан') + ' · ' + e(route.hiddenWorkAct || 'акт не указан') + '</small></td><td>' + e(route.source || 'Не задано') + ' → ' + e(route.destination || 'Не задано') + '</td></tr>').join('');
  const roomTable = '<h2>Помещения</h2><p>' + e(q.floorNote) + '</p><table><thead><tr><th>Помещение</th><th>Площадь, м²</th><th>Периметр, м</th></tr></thead><tbody>' + q.roomMeasurement.rooms.map(room => '<tr><td>' + e(room.name) + '</td><td>' + number(room.area) + '</td><td>' + number(room.perimeter) + '</td></tr>').join('') + '</tbody></table>';
  const reviews = q.review.items.map(item => '<li><strong>' + (item.status === 'done' ? '☑ ' : '☐ ') + e(item.title) + '</strong><p>' + e(item.note).replace(/\r?\n/g, '<br>') + '</p></li>').join('');
  return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + e(project.name || 'Проект') + ' · 4Solutions Vision</title><style>body{font:14px/1.5 Arial,sans-serif;color:#233c45;max-width:1120px;margin:32px auto;padding:0 24px}h1{font-size:28px}h2{margin-top:30px}p{margin:8px 0}.muted,small{color:#5e6f76}small{display:block}table{border-collapse:collapse;width:100%;font-size:12px}th,td{text-align:left;padding:9px 7px;border-bottom:1px solid #d7e0e3;vertical-align:top;overflow-wrap:anywhere}th{background:#edf2f4}.note{background:#edf2f4;padding:14px;border-radius:8px}.plan{margin:20px 0}.plan svg{width:100%;height:auto}li{margin-bottom:12px}li p{white-space:normal;overflow-wrap:anywhere}@page{size:A4;margin:12mm}@media print{body{max-width:none;margin:0;padding:0;font-size:11px}.print-help{display:none}h2{break-after:avoid}tr{break-inside:avoid}thead{display:table-header-group}.plan{break-inside:avoid}table{font-size:9px}th,td{padding:5px}a{color:inherit}}</style></head><body><p class="muted">4Solutions Vision · снимок проекта</p><h1>' + e(project.name || 'Проект') + '</h1><p class="muted">Создано: ' + e(new Date().toLocaleString('ru-RU')) + '</p><p class="print-help note">Чтобы получить PDF: откройте печать браузера (Ctrl+P) и выберите «Сохранить как PDF».</p><p>Габарит между крайними осями стен: ' + number(q.bounds.width) + ' × ' + number(q.bounds.depth) + ' м. Высота: ' + number(q.height) + ' м.</p><div class="plan">' + projectSvg(project) + '</div>' + roomTable + '<h2>Ведомость объёмов и условная оценка</h2><p class="note">Пол и потолок: ' + number(q.floorArea) + ' м². ' + e(q.floorNote) + ' Стены: две стороны по осям минус проёмы с обеих сторон, без откосов, торцов и поправок на пересечения. Длины трасс включают подъёмы, без монтажного запаса. Приборы считаются отдельно.</p><table><thead><tr><th>Категория</th><th>Объём</th><th>Материал</th><th>Толщина</th><th>Усл. ставка</th><th>Усл. итог</th></tr></thead><tbody>' + rows + '</tbody></table><p><strong>Условный итог по заданным ставкам: ' + number(q.conditionalTotal) + ' усл. ед.</strong></p><p class="muted">Это не рубли и не коммерческая смета. Нулевые ставки не заданы. Приборы, запас и отдельные операции не оценены. Категорий с объёмом без ставки: ' + q.unratedCount + '.</p><h2>Все трассы проекта</h2><table><thead><tr><th>№</th><th>Трасса</th><th>Длина</th><th>Материал</th><th>Монтаж / оболочка</th><th>Начало → конец</th></tr></thead><tbody>' + routeRows + '</tbody></table><h2>Контроль работ: ' + q.review.done + ' из ' + q.review.total + '</h2><p class="muted">Отметки пользователя. Они не подтверждают соответствие нормативам и не являются актами скрытых работ.</p>' + (reviews ? '<ul>' + reviews + '</ul>' : '<p>Пункты контроля пока не добавлены.</p>') + '<p class="note">Отчёт отражает данные модели на момент выгрузки. Расчёты нагрузок, проверка строительных нормативов и комплект рабочей документации здесь не выполняются.</p></body></html>';
}
