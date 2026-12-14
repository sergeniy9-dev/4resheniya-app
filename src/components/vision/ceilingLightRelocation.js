import { ceilingContainsPoint, ceilingContour, ceilingThickness } from './ceilingSystem.js';
import { segmentHitsCeiling } from './ceilingCollisions.js';
import { connectionIssues, validateElectricalProject } from './electricalModel.js';
import { roomFloorAt } from './floorElevation.js';
import { installationSectionIndex } from './routeInstallation.js';
import { routeCollisions } from './routeCollisions.js';
import { floorSurfaces } from './surfaceCommands.js';
import { terminalLeg } from './terminalLeg.js';

const movableBases = new Set(['frame','embedded']);
const lightKinds = new Set(['light','chandelier','track']);
const EPS = 1e-5;
const inPlan = (a,b) => Math.hypot(a[0]-b[0],a[2]-b[2]);
const distance = (a,b) => Math.hypot(...a.map((value,axis)=>value-b[axis]));

export function ceilingCableOpening(ceiling,route,index) {
  if (route.origin!=='user'||index!==route.points.length-2) return false;
  const [start,end]=route.points.slice(index,index+2);
  const mount=ceiling.mounts.find(item=>item.deviceId&&item.deviceId===route.destinationId&&lightKinds.has(item.kind));
  if (!mount||!ceilingContainsPoint(ceiling,mount)||inPlan(start,end)>EPS) return false;
  const radius=(route.diameterMm||0)/2;
  return mount.openingMm>0&&Math.hypot(end[0]-mount.x,end[2]-mount.z)*1000+radius<=mount.openingMm/2;
}

export function previewCeilingLight(project,ceilings,deviceId) {
  const candidates=ceilings.flatMap(ceiling=>ceiling.mounts.filter(mount=>mount.deviceId===deviceId)
    .map(mount=>({ceiling,mount})));
  if (candidates.length!==1) throw Error('Светильник должен быть связан с одной монтажной точкой потолка.');
  const {ceiling,mount}=candidates[0];
  const before=project.ceilings.find(item=>item.id===ceiling.id);
  const oldMount=before?.mounts.find(item=>item.id===mount.id&&item.deviceId===deviceId);
  const device=project.devices.find(item=>item.id===deviceId);
  if (!oldMount||!device||device.type!=='light'||!lightKinds.has(mount.kind)||
    !movableBases.has(mount.mountBase)||Math.abs(ceiling.bottom-before.bottom)<EPS) {
    throw Error('Для переноса нужна существующая закладная или каркасная точка светильника с изменённой отметкой.');
  }
  const [x,y,z]=device.point;
  if (!ceilingContainsPoint(ceiling,mount)||Math.hypot(x-mount.x,z-mount.z)>.002||
    Math.hypot(x-oldMount.x,z-oldMount.z)>.002) {
    throw Error('Совместите точку светильника с закладной на плане.');
  }
  const point=[x,y+(ceiling.bottom-before.bottom),z];
  const floor=roomFloorAt({...project.geometry,floorSurfaces:floorSurfaces(project),surfaceFinishes:project.surfaceFinishes},x,z);
  if (floor&&point[1]<=floor.finishedMm/1000) throw Error('Новая отметка светильника достигает чистого пола.');

  const feeding=project.routes.filter(route=>route.sourceId===deviceId||route.destinationId===deviceId);
  if (feeding.length>1||feeding.some(route=>route.origin!=='user'||route.destinationId!==deviceId||
    connectionIssues(route,project.devices).length)) {
    throw Error('Питающую линию и точку подключения нужно уточнить в разделе электрики.');
  }
  const route=feeding[0];
  if (project.routes.some(item=>item!==route&&[item.points[0],item.points.at(-1)].some(end=>distance(end,device.point)<EPS))) {
    throw Error('У светильника есть конец другой линии. Уточните его подключение в разделе электрики.');
  }

  let candidate;
  const conflicts=[];
  if (route) {
    const section=route.installationSections?.find(item=>installationSectionIndex(route,item)===route.points.length-2);
    const binding=section?.wallBinding||section?.floorBinding;
    const diameter=binding?binding.outerDiameterMm+2*binding.clearanceMm:route.diameterMm;
    const radius=(diameter||0)/2000;
    const {points,changedIndex,selfIntersection}=terminalLeg(route.points,point,false,radius);
    candidate={...route,points,routeMode:'manual',
      ...(['ready','accepted'].includes(route.hiddenWorkStatus)?{hiddenWorkStatus:'planned'}:{})};
    if (changedIndex!==null) {
      const [start,end]=points.slice(changedIndex,changedIndex+2);
      if (selfIntersection) conflicts.push('Подводка пересекает собственную линию.');
      for (const zone of ceilings) {
        const top=zone.bottom+Math.max(.002,ceilingThickness(zone));
        if (segmentHitsCeiling(start,end,ceilingContour(zone),zone.bottom,top,radius)&&
          (zone.id!==ceiling.id||!ceilingCableOpening(zone,{...candidate,diameterMm:diameter},changedIndex))) {
          conflicts.push(`Нужен подходящий проход в потолке «${zone.name}».`);
        }
      }
      const checked=routeCollisions(project.routes.map(item=>item===route?candidate:item),project.devices,{
        changedSegment:(item,index)=>item.id===route.id&&index===changedIndex,
        radiusFor:(item,index)=>item.id===route.id&&index===changedIndex?radius:undefined,
      });
      if (checked.incomplete) conflicts.push('Проверка пересечений кабеля не завершилась.');
      const intersection=checked.items.find(item=>item.id===route.id||item.otherId===route.id);
      if (intersection) conflicts.push('Пересечение трасс: '+intersection.name);
    }
  }
  const next=validateElectricalProject({...project,ceilings,devices:project.devices.map(item=>item===device?{...item,point}:item),
    routes:project.routes.map(item=>item===route?candidate:item)});
  return {point,route,candidate,conflicts,next};
}

export function applyCeilingLights(project,ceilings,deviceIds) {
  if (!Array.isArray(deviceIds)||new Set(deviceIds).size!==deviceIds.length) throw Error('Проверьте выбор светильников.');
  // Each accepted cable is visible to the next check in the same transaction.
  let current=project;
  for (const id of deviceIds) {
    const result=previewCeilingLight(current,ceilings,id);
    if (result.conflicts.length) throw Error(result.conflicts.join(' '));
    current={...result.next,ceilings:project.ceilings};
  }
  return {...current,ceilings};
}
