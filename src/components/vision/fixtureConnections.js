import { validRoutePoint } from './engineeringDatum.js';
import { isSewerRiser } from './engineeringSystems.js';
import { equipmentPortConnectionState, equipmentPorts, isWaterInline, isWaterManifold } from './equipmentModel.js';
import { endpointContext } from './projectContext.js';
import {
  createServiceRoute, editServiceRoute, serviceLength, serviceRoutePoints, slopeSegments,
} from './servicesModel.js';
import { showerSection } from './showerAssembly.js';
import { applyShowerDrain, previewShowerDrain } from './showerDrain.js';
import { showerFloorReference, showerWithinRoom } from './showerPlacement.js';
import { floorSurfaces } from './surfaceCommands.js';

const connectionSystems = {
  'pipe-cws': {id:'cws', label:'ХВС', diameterMm:16},
  'pipe-hws': {id:'hws', label:'ГВС', diameterMm:16},
  'pipe-sewer': {id:'sewer', label:'Канализация', diameterMm:50},
};
const epsilon = 1e-7;

function portRole(type, port, system) {
  if (system === 'sewer') {
    if (isSewerRiser(type)) return 'destination';
    if (port.id === 'sewer') return 'source';
    return null;
  }
  if (type === `water-inlet-${system}`) return port.id === 'out' ? 'source' : null;
  if (type === `shutoff-${system}` || isWaterInline(type)) {
    if (port.id === 'out') return 'source';
    return port.id === 'in' ? 'destination' : null;
  }
  if (isWaterManifold(type)) {
    return port.id === `${system}-in` ? 'destination' : 'source';
  }
  return port.id === system ? 'destination' : null;
}

function sameEndpoint(a, b) {
  if (!a || !b) return false;
  if (a.showerId || b.showerId) return Boolean(a.showerId) && a.showerId === b.showerId;
  return a.equipmentId === b.equipmentId && a.portId === b.portId;
}

function routeSource(route) {
  return route.sourceShowerId ? {showerId:route.sourceShowerId} : route.sourcePort;
}

export function fixtureConnectionOptions(project, kind) {
  const system = connectionSystems[kind]?.id;
  const sources = [], destinations = [];
  if (!system) return {sources,destinations};
  const routes = project.routes || [];
  for (const item of project.equipment || []) {
    for (const port of equipmentPorts(item)) {
      if (port.system !== system) continue;
      const role = portRole(item.type,port,system);
      if (!role) continue;
      const ref = {equipmentId:item.id,portId:port.id};
      const routeIds = routes.filter(route =>
        sameEndpoint(route.sourcePort,ref) || sameEndpoint(route.destinationPort,ref)).map(route=>route.id);
      const endpoint = {
        ...ref, label:`${item.name} · ${port.label}`, point:port.point, itemType:item.type,
        routeId:routeIds.length === 1 ? routeIds[0] : null, routeIds,
      };
      (role === 'source' ? sources : destinations).push(endpoint);
    }
  }
  if (system === 'sewer') {
    const showers = project.finishes?.showerAssemblies || [];
    const rooms = showers.length ? floorSurfaces(project) : [];
    for (const shower of showers) {
      const room = rooms.find(room=>room.surfaceId === shower.surfaceId);
      const level = showerFloorReference(shower,project.surfaceFinishes);
      if (!level.valid || !showerWithinRoom(shower,room)) continue;
      const {outlet} = showerSection(shower,level.referenceMm);
      const routeIds = routes.filter(route =>
        route.sourceShowerId === shower.id || route.id === shower.routeId).map(route=>route.id);
      sources.push({
        showerId:shower.id, label:`${shower.name} · трап`, point:outlet,
        routeId:routeIds.length === 1 ? routeIds[0] : null, routeIds,
      });
    }
  }
  return {sources,destinations};
}

function gravityBends(start, end, bends) {
  let distance = 0;
  const distances = [];
  const coordinates = [[start[0],start[2]], ...bends, [end[0],end[2]]];
  for (let index = 1; index < coordinates.length; index += 1) {
    const [x,z] = coordinates[index];
    const [previousX,previousZ] = coordinates[index - 1];
    distance += Math.abs(x - previousX) + Math.abs(z - previousZ);
    distances.push(distance);
  }
  if (distance < epsilon) return [];
  return bends.map(([x,z], index)=>[x,start[1] + (end[1] - start[1]) * distances[index] / distance,z]);
}

function connectionPoints(project, kind, from, to, bends) {
  const isSewer = kind === 'pipe-sewer';
  const height = project.geometry.height;
  const planBend = bend => Array.isArray(bend) && bend.length === 2 &&
    validRoutePoint([bend[0],from.point[1],bend[1]],height);
  if (!Array.isArray(bends) || bends.length > 64) {
    throw Error('Укажите до 64 точек изгиба.');
  }
  const laidBends = isSewer && bends.every(planBend)
    ? gravityBends(from.point,to.point,bends) : bends;
  const rawPoints = [from.point,...laidBends,to.point];
  if (!rawPoints.every(point=>validRoutePoint(point,height))) {
    throw Error('Проверьте координаты и отметки точек трассы.');
  }
  const points = serviceRoutePoints({kind},rawPoints);
  if (points.length < 2) throw Error('Начало и конец трассы совпадают.');
  if (isSewer && slopeSegments({points}).some(segment=>segment.drop <= epsilon)) {
    throw Error('Для самотёка нужен отвод ниже выпуска и падение вдоль всей трассы.');
  }
  return points;
}

export function planFixtureConnection(project, {
  kind, source, destination, id, replaceId, bends = [], diameterMm, material, installation,
}) {
  const system = connectionSystems[kind];
  if (!system) throw Error('Выберите ХВС, ГВС или канализацию.');
  const isSewer = kind === 'pipe-sewer';
  const options = fixtureConnectionOptions(project,kind);
  const from = options.sources.find(option=>sameEndpoint(option,source));
  const to = options.destinations.find(option=>sameEndpoint(option,destination));
  if (!from || !to || (from.equipmentId && from.equipmentId === to.equipmentId)) {
    throw Error('Выберите совместимые выход и вход на разных объектах.');
  }
  const previous = replaceId ? project.routes.find(route=>route.id === replaceId) : null;
  const ownEndpoint = isSewer ? from : to;
  if (replaceId && (previous?.kind !== kind || !ownEndpoint.routeIds.includes(replaceId))) {
    throw Error('Выбранная труба больше не относится к этому прибору или трапу.');
  }
  if (from.showerId && previous && (previous.sourcePort ||
      (previous.sourceShowerId && previous.sourceShowerId !== from.showerId))) {
    throw Error('Начало трубы принадлежит другому источнику.');
  }
  if (previous?.purpose && isSewer && previous.purpose !== 'wastewater') {
    throw Error('Выбранная труба относится к отводу конденсата.');
  }
  const existingRiserShared = isSewer && to.itemType === 'sewer-riser' &&
    sameEndpoint(previous?.destinationPort,to);
  if (from.routeIds.some(routeId=>routeId !== replaceId) ||
      (!existingRiserShared && to.routeIds.some(routeId=>routeId !== replaceId))) {
    throw Error('Порт уже занят. Выберите свободное подключение.');
  }
  const points = connectionPoints(project,kind,from,to,bends);
  const routeId = previous?.id || id;
  const sourcePort = from.showerId ? null : {equipmentId:from.equipmentId,portId:from.portId};
  const destinationPort = {equipmentId:to.equipmentId,portId:to.portId};
  const next = previous ? project : createServiceRoute(project,kind,points,routeId,{
    orthogonal:false, purpose:isSewer ? 'wastewater' : undefined,
    sourcePort,destinationPort,
  });
  let updated = editServiceRoute(next,routeId,{
    name:previous?.name || `${system.label} · ${from.label} → ${to.label}`.slice(0,160),
    points,sourcePort,destinationPort, sourceShowerId:from.showerId || null,
    ...(isSewer ? {purpose:'wastewater'} : {}),
    source:from.label.slice(0,160), destination:to.label.slice(0,160),
    diameterMm:diameterMm ?? previous?.diameterMm ?? system.diameterMm,
    material:material ?? previous?.material ?? '',
    installation:installation ?? previous?.installation ?? 'Открыто по поверхности',
  });
  let warnings = [];
  if (from.showerId) {
    const shower = project.finishes.showerAssemblies.find(shower=>shower.id === from.showerId);
    const draft = {...shower,routeId};
    if (draft.drainEnvelope && JSON.stringify(points) !== JSON.stringify(previous?.points)) {
      draft.drainEnvelope = {...draft.drainEnvelope,prefix:null};
    }
    const proposal = previewShowerDrain(updated,draft);
    if (!proposal.valid) throw Error(proposal.errors.join(' '));
    updated = applyShowerDrain(updated,proposal);
    warnings = proposal.warnings;
  }
  const route = updated.routes.find(route=>route.id === routeId);
  return {project:updated,route,warnings};
}

export const isKitchenSink = item => ['sink','cat-kitchen-sink'].includes(item?.type);

export function fixtureConnections(project,item) {
  return equipmentPorts(item).filter(port=>['cws','hws','sewer'].includes(port.system)).map(port=>{
    const links=project.routes.flatMap(route=>{
      const samePort=field=>route[field]?.equipmentId===item.id&&route[field].portId===port.id;
      const source=samePort('sourcePort');
      if (!source&&!samePort('destinationPort')) return [];
      const profile=slopeSegments(route);
      const segments=profile.filter(segment=>segment.horizontal>1e-7);
      const adjacent=source?segments[0]:segments.at(-1);
      return [{id:route.id,lengthM:serviceLength(route),installation:route.installation,material:route.material,
        source:endpointContext(project,route,'source'),destination:endpointContext(project,route,'destination'),at:source?'source':'destination',
        segmentIndex:adjacent?.index??(source?0:route.points.length-2),
        slopes:route.kind==='pipe-sewer'?segments.map(segment=>segment.slopePct):[],
        gravity:route.purpose==='wastewater'&&!!segments.length&&profile.every(segment=>segment.drop>1e-7)}];
    });
    return {...port,status:equipmentPortConnectionState(item,port,project.routes),links};
  });
}

export function fixtureFlowRoutes(connections,waterStates) {
  const linked=link=>link.source.status==='connected'&&link.destination.status==='connected';
  const supply=connections.filter(port=>port.system!=='sewer').flatMap(port=>port.links.filter(link=>
    link.at==='destination'&&linked(link)&&waterStates[link.id]?.status==='available'));
  const drain=supply.length?connections.filter(port=>port.system==='sewer').flatMap(port=>
    port.links.filter(link=>link.at==='source'&&linked(link)&&link.gravity)):[];
  return new Set([...supply,...drain].map(link=>link.id));
}
