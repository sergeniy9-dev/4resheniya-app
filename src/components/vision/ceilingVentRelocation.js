import { ceilingContainsPoint, ceilingContour, ceilingThickness } from './ceilingSystem.js';
import { segmentHitsCeiling } from './ceilingCollisions.js';
import { editEquipment } from './equipmentModel.js';
import { routeCollisions } from './routeCollisions.js';
import { editServiceRoute } from './servicesModel.js';
import { terminalLeg } from './terminalLeg.js';
import { ventilationBranchSignature, ventilationTerminal } from './ventilationModel.js';

const EPS=1e-6;
const fromStart=route=>route.purpose==='exhaust';
const planDistance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const ductOpeningFits=(ceiling,mount,point,radius)=>ceilingContainsPoint(ceiling,mount)&&
  Math.hypot(point[0]-mount.x,point[2]-mount.z)+radius<=mount.openingMm/2000+EPS&&mount.openingMm>0;

export function ceilingVentOpening(ceiling,route,index) {
  if (route.kind!=='vent'||!['supply','exhaust'].includes(route.purpose)) return false;
  const first=fromStart(route);
  const ref=first?route.sourcePort:route.destinationPort;
  if (!ref||index!==(first?0:route.points.length-2)) return false;
  const mount=ceiling.mounts.find(item=>item.kind==='vent'&&item.routeId===route.id);
  const [start,end]=route.points.slice(index,index+2);
  return Boolean(mount&&planDistance(start,end)<EPS&&ductOpeningFits(ceiling,mount,first?start:end,(route.diameterMm||0)/2000));
}

export function previewCeilingVent(project,ceilings,routeId) {
  const matches=ceilings.flatMap(ceiling=>ceiling.mounts.filter(mount=>mount.kind==='vent'&&mount.routeId===routeId)
    .map(mount=>({ceiling,mount})));
  if (matches.length!==1) throw Error('Свяжите воздуховод с одной монтажной точкой решётки.');
  const {ceiling,mount}=matches[0];
  const old=project.ceilings.find(item=>item.id===ceiling.id);
  const oldMount=old?.mounts.find(item=>item.id===mount.id&&item.kind==='vent'&&item.routeId===routeId);
  if (!oldMount||Math.abs(ceiling.bottom-old.bottom)<EPS||!['frame','embedded'].includes(mount.mountBase)) {
    throw Error('Для переноса нужна решётка на каркасе или закладной потолка с изменённой отметкой.');
  }
  const route=project.routes.find(item=>item.id===routeId);
  const terminal=ventilationTerminal(project,route);
  if (terminal.errors.length) throw Error(terminal.errors.join(' '));
  const {item,port}=terminal;
  if ([mount,oldMount].some(host=>Math.hypot(port.point[0]-host.x,port.point[2]-host.z)>.002)) {
    throw Error('Совместите порт решётки и монтажную точку на плане.');
  }
  const delta=ceiling.bottom-old.bottom;
  const position=[item.position[0],item.position[1]+delta,item.position[2]];
  const placed=editEquipment(project,item.id,{position});
  if (placed.routes.some(next=>next.id!==route.id&&JSON.stringify(next.points)!==
    JSON.stringify(project.routes.find(existing=>existing.id===next.id).points))) {
    throw Error('Перенос задевает другую трассу у решётки. Уточните её подключение в разделе сетей.');
  }
  const portMoved=[port.point[0],port.point[1]+delta,port.point[2]];
  const first=fromStart(route),radius=(route.diameterMm||0)/2000;
  const {points,changedIndex,selfIntersection}=terminalLeg(route.points,portMoved,first,radius);
  const edited=editServiceRoute({...placed,routes:project.routes,ceilings},routeId,{points});
  const candidate=edited.routes.find(line=>line.id===routeId);
  const conflicts=[...ventilationTerminal(edited,candidate).errors];
  if (!radius) conflicts.push('Укажите диаметр воздуховода для проверки отверстия.');
  if (!ductOpeningFits(ceiling,mount,portMoved,radius)) conflicts.push('Воздуховод не помещается в заданное отверстие.');
  if (selfIntersection) conflicts.push('Подводка пересекает собственный воздуховод.');
  if (changedIndex!==null) {
    const anchor=first?points[1]:points.at(-2);
    if (anchor[1]<portMoved[1]-EPS) conflicts.push('Решётка оказалась выше неподвижного участка воздуховода.');
    if (Math.max(anchor[1],portMoved[1])>=project.geometry.height-EPS) conflicts.push('Подводка достигает базового перекрытия.');
    const checked=routeCollisions(edited.routes,edited.devices,{
      changedSegment:(line,index)=>line.id===routeId&&index===changedIndex,
    });
    if (checked.incomplete) conflicts.push('Проверка пересечений воздуховода не завершилась.');
    const intersection=checked.items.find(item=>item.id===routeId||item.otherId===routeId);
    if (intersection) conflicts.push('Пересечение трасс: '+intersection.name);
  }
  for (const zone of ceilings) {
    const contour=ceilingContour(zone), top=zone.bottom+Math.max(.002,ceilingThickness(zone));
    if (points.slice(1).some((end,index)=>((zone.id===ceiling.id)||index===changedIndex)&&
      segmentHitsCeiling(points[index],end,contour,zone.bottom,top,radius)&&!ceilingVentOpening(zone,candidate,index))) {
      conflicts.push(`Воздуховод пересекает чистовую плоскость «${zone.name}» за пределами отверстия.`);
    }
  }

  const ventilation=project.climate?.ventilation;
  const branch=ventilation?.branches.find(item=>item.routeId===routeId);
  const oldPair=first?route.points.slice(0,2):route.points.slice(-2);
  const newPair=first?points.slice(0,2):points.slice(-2);
  const sameFittings=points.length===route.points.length&&changedIndex!==null&&planDistance(...oldPair)<EPS&&
    Math.sign(oldPair[1][1]-oldPair[0][1])===Math.sign(newPair[1][1]-newPair[0][1]);
  const refresh=branch&&sameFittings&&branch.signature===ventilationBranchSignature(project,routeId);
  const next=refresh?{...edited,climate:{...edited.climate,ventilation:{...ventilation,branches:ventilation.branches.map(item=>
    item===branch?{...item,signature:ventilationBranchSignature(edited,routeId)}:item)}}}:edited;
  return {route,candidate,position,oldPosition:item.position,conflicts:[...new Set(conflicts)],next,
    diameterIsInternal:branch?.diameterIsInternal===true,calculation:refresh?'updated':branch?'review':'none'};
}

export function applyCeilingVentilation(project,ceilings,routeIds) {
  if (!Array.isArray(routeIds)||new Set(routeIds).size!==routeIds.length) throw Error('Проверьте выбор решёток.');
  let current=project;
  for (const id of routeIds) {
    const result=previewCeilingVent(current,ceilings,id);
    if (result.conflicts.length) throw Error(result.conflicts.join(' '));
    current={...result.next,ceilings:project.ceilings};
  }
  return {...current,ceilings};
}
