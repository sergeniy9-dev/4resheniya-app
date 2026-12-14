import {defaultFinishes} from './projectWorkflow.js';
import {showerSection,showerWithinRoom,validateShowerAssemblies} from './showerAssembly.js';
import {showerFloorReference,REPLACE_ROOM_FLOOR} from './showerPlacement.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {showerWetNodeReport} from './showerWetNode.js';
import {floorSurfaces} from './surfaceCommands.js';
import {editServiceRoute,slopeSegments} from './servicesModel.js';
import {routeWallCrossings} from './routeGeometryReview.js';
import {routeCollisions,segmentSeparation} from './routeCollisions.js';
import {equipmentPorts} from './equipmentModel.js';
import {drainEnvelopeReport,matchesDrainPrefix} from './showerDrainEnvelope.js';

const same=(a,b)=>a?.length===3&&b?.length===3&&a.every((v,i)=>Math.abs(v-b[i])<1e-7);
// Keep all saved context: a changed wall, fixture, floor or route invalidates a proposal.
const signature=project=>JSON.stringify([project.geometry,project.roomRegistry,project.surfaceFinishes,project.finishes?.showerAssemblies,project.routes,project.equipment,project.devices]);
export function saveShowerDraft(project,draft) {
 const next=validateShowerAssemblies([draft])[0],room=floorSurfaces(project).find(r=>r.surfaceId===next.surfaceId);
 if(!showerWithinRoom(next,room))throw Error('Верните контур душевой в границы комнаты.');
 if(next.wetNode){const node=showerWetNodeReport(next,{...project.geometry,floorSurfaces:[room],surfaceFinishes:project.surfaceFinishes});if(node.errors.length)throw Error(node.errors.join(' '));}
 const current=project.finishes?.showerAssemblies?.find(s=>s.surfaceId===next.surfaceId);
 if(current && current.id!==next.id)throw Error('Сохраняйте стабильный идентификатор существующей душевой.');
 const owned=(project.routes||[]).filter(r=>r.sourceShowerId===next.id);
 if(owned.some(r=>r.id!==next.routeId))throw Error('Сначала отключите прежнюю явную связь с трапом.');
 const showers=validateShowerAssemblies([...(project.finishes?.showerAssemblies||[]).filter(s=>s.surfaceId!==next.surfaceId),next]);
 if(next.floorPlacement===REPLACE_ROOM_FLOOR){
  const regions=roomFloorRegions(room,showers,project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId)?.construction);
  if(regions.errors.length)throw Error(regions.errors.join(' '));
  if(!showerFloorReference(next,project.surfaceFinishes).valid)throw Error('Общее основание пола не определено.');
 }
 return {...project,finishes:{...(project.finishes||defaultFinishes()),showerAssemblies:showers}};
}

export function previewShowerDrain(project,draft) {
 const errors=[],warnings=['Проверены только доступные данные модели. Проходки, фитинги, соединение с корпусом трапа, герметичность и пропускная способность не подтверждены.'];
 const result={valid:false,errors,warnings,signature:signature(project),draft:structuredClone(draft),route:null,segments:[]};
 try {
  const base=saveShowerDraft(project,draft),room=floorSurfaces(base).find(r=>r.surfaceId===draft.surfaceId);
  const level=showerFloorReference(draft,project.surfaceFinishes).referenceMm;
  if(!Number.isFinite(level))throw Error('Не определена отметка основания душевой.');
  const section=showerSection(draft,level),outlet=section.outlet;
  result.outlet=outlet;
  if(draft.slopePercent<=0 || section.lowMm+section.drainRiseMm<draft.drainDepthMm)errors.push('Сначала проверьте уклон поверхности и размещение корпуса трапа в конструкции.');
  const route=project.routes.find(r=>r.id===draft.routeId);
  if(!route || route.kind!=='pipe-sewer')throw Error('Выберите существующую канализационную трассу. Новая сеть автоматически не создаётся.');
  if(route.purpose && route.purpose!=='wastewater')throw Error('Трап нельзя подключить к линии конденсата.');
  if(route.sourcePort || (route.sourceShowerId && route.sourceShowerId!==draft.id))throw Error('Труба уже имеет другой источник. Его связь не будет заменена.');
  if((project.finishes?.showerAssemblies||[]).some(s=>s.id!==draft.id&&s.routeId===route.id))throw Error('Эта трасса уже выбрана другой душевой. Сначала уточните её связь.');
  if(!Number.isFinite(route.diameterMm))throw Error('Укажите диаметр трубы в редакторе сетей.');
  if(route.destinationPort){
   const item=(project.equipment||[]).find(e=>e.id===route.destinationPort.equipmentId);
   const port=item&&equipmentPorts(item).find(p=>p.id===route.destinationPort.portId);
   if(!port || port.system!=='sewer' || !same(port.point,route.points.at(-1)))throw Error('Сохранённый конец трубы не совпадает с портом отвода. Сначала исправьте эту связь.');
  }
  // Replace the first leg, or the explicitly saved one/two-leg prefix.
  // Its fixed anchor and every downstream point remain exactly as authored.
  const storedPrefix=draft.drainEnvelope?.prefix;
  if(storedPrefix&&!matchesDrainPrefix(route,storedPrefix))throw Error('Сохранённая граница подводки устарела. Сбросьте её в редакторе оболочки и постройте предпросмотр заново.');
  const anchorIndex=storedPrefix?storedPrefix.length-1:1,anchor=route.points[anchorIndex],dx=anchor[0]-outlet[0],dz=anchor[2]-outlet[2];
  const points=[outlet];
  if(Math.abs(dx)>1e-7&&Math.abs(dz)>1e-7){
   const xFirst=Math.abs(route.points[1][0]-route.points[0][0])>=Math.abs(route.points[1][2]-route.points[0][2]);
   const fraction=(xFirst?Math.abs(dx):Math.abs(dz))/(Math.abs(dx)+Math.abs(dz));
   points.push([xFirst?anchor[0]:outlet[0],outlet[1]+(anchor[1]-outlet[1])*fraction,xFirst?outlet[2]:anchor[2]]);
  }
  if(!same(points.at(-1),anchor))points.push([...anchor]);
  const prefix=structuredClone(points);
  for(const point of route.points.slice(anchorIndex+1))if(!same(points.at(-1),point))points.push([...point]);
  const candidate={...route,points,purpose:'wastewater',sourceShowerId:draft.id};
  result.route=candidate;
  result.envelope=drainEnvelopeReport(draft,{...project.geometry,floorSurfaces:[room],surfaceFinishes:project.surfaceFinishes,routes:project.routes},outlet,{candidateRoute:candidate,prefix});
  if(draft.drainEnvelope){
   errors.push(...result.envelope.errors,...result.envelope.unknown);
   warnings.push(...result.envelope.warnings);
  }else warnings.push('Наружная оболочка подводки не описана: текущая проверка оси не подтверждает размещение трубы в слоях.');
  // Same validation as ordinary route editing: never coerce negative elevation.
  editServiceRoute(base,route.id,{points,purpose:'wastewater',sourceShowerId:draft.id});
  result.segments=slopeSegments(candidate);
  if(result.segments.some(s=>s.status==='flat'||s.status==='uphill'||s.status==='zero'||(s.status==='vertical'&&s.drop<=0)))errors.push('Не получается самотёк: есть нулевой участок или подъём к сохранённому отводу. Конец трубы не опускаем автоматически.');
  if(draft.drainDesign && result.segments.some(s=>s.slopePct!==null && s.slopePct+1e-7<draft.drainDesign.minSlopePercent))errors.push('Уклон ниже введённого проектного минимума '+draft.drainDesign.minSlopePercent+' %.');
  if(!draft.drainDesign)warnings.push('Проектный минимальный уклон не задан. Проверяется направление падения, а не нормативный подбор.');
  const crossings=points.slice(1).flatMap((point,i)=>routeWallCrossings(project.geometry,points[i],point));
  if(crossings.length)errors.push('Есть пересечение оси стены вне проёма. Проходка не подтверждена; измените путь в редакторе сетей.');
  const collisions=routeCollisions(project.routes.map(r=>r.id===route.id?candidate:r),project.devices);
  if(collisions.incomplete)errors.push('Проверка пересечений неполная: уменьшите сложность или проверьте трассу отдельно.');
  if(collisions.items.some(i=>i.id===route.id||i.otherId===route.id))errors.push('Труба пересекает другую трассу по доступным габаритам. Общий узел здесь не проверяется; уточните его отдельно.');
  const selfHit=points.slice(1).some((b,i)=>points.slice(i+3).some((d,k)=>segmentSeparation(points[i],b,points[i+2+k],d).distance<candidate.diameterMm/1000-1e-7));
  if(selfHit)errors.push('Несоседние участки трубы пересекаются по заданному диаметру.');
  const changed=JSON.stringify(route.points)!==JSON.stringify(points);
  result.changed=changed;
  const oldEnvelope=project.finishes?.showerAssemblies?.find(s=>s.id===draft.id)?.drainEnvelope;
  const physicalChanged=!!draft.drainEnvelope&&JSON.stringify({...draft.drainEnvelope,prefix:null})!==JSON.stringify(oldEnvelope?{...oldEnvelope,prefix:null}:null);
  if((changed||physicalChanged)&&['ready','accepted'].includes(route.hiddenWorkStatus)){
   candidate.hiddenWorkStatus='planned';
   warnings.push('Геометрия или описание оболочки меняются: статус скрытых работ вернётся в «Запланировано». Реквизиты прежнего акта сохранятся, но не подтверждают новую подводку.');
  }
  if(changed&&route.installationSections?.length)warnings.push('Снимки монтажных участков сохраняются. Изменённые участки потребуют повторной проверки.');
  result.valid=errors.length===0;
 }catch(cause){errors.push(cause.message);}
 return result;
}

export function applyShowerDrain(project,proposal) {
 if(!proposal || proposal.signature!==signature(project))throw Error('Предпросмотр устарел. Постройте его заново по текущему проекту.');
 const fresh=previewShowerDrain(project,proposal.draft);
 if(!fresh.valid)throw Error(fresh.errors.join(' '));
 if(JSON.stringify(fresh.route)!==JSON.stringify(proposal.route))throw Error('Предложение изменилось. Постройте предпросмотр заново.');
 const draft=fresh.draft.drainEnvelope?{...fresh.draft,drainEnvelope:{...fresh.draft.drainEnvelope,prefix:fresh.envelope.prefix}}:fresh.draft;
 const next=saveShowerDraft(project,draft);
 return {...next,routes:next.routes.map(r=>r.id===fresh.route.id?fresh.route:r)};
}

export function disconnectShowerDrain(project,id) {
 return {...project,routes:project.routes.map(r=>r.sourceShowerId===id?{...r,sourceShowerId:null}:r),finishes:{...project.finishes,showerAssemblies:(project.finishes?.showerAssemblies||[]).map(s=>s.id===id?{...s,routeId:''}:s)}};
}
