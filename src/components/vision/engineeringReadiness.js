import {equipmentPorts} from './equipmentModel.js';
import {engineeringPortSystem,isSewerRiser,routePortPurposeIssue} from './engineeringSystems.js';
import {floorSurfaces} from './surfaceCommands.js';
import {showerChecks} from './showerAssembly.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {waterNetworkReport} from './waterNetwork.js';
import {openingWorldConflicts} from './planGeometry.js';
import {calculateClimate,CLIMATE_LIMITS} from './climateModel.js';
import {evaluateVentilation,VENTILATION_LIMITS} from './ventilationModel.js';
import {floorRouteBindingReports} from './floorRouteBinding.js';
import {wallRouteBindingReports} from './wallRouteBinding.js';
import {drainageNetwork} from './drainageNodes.js';

// Read-only audit. Explicit references are evidence; proximity is not a connection.
export function engineeringReadiness(project) {
 const items=[],equipment=project.equipment||[],routes=project.routes||[];
 const drain=drainageNetwork(project);
 for(const row of drain.routes)for(const message of [...row.errors,...row.unknown])items.push({type:'route',id:row.id,name:row.name,status:row.errors.includes(message)?'error':'unverified',message});
 for(const row of drain.items.filter(row=>row.routeIds.length||['condensate-pump','condensate-receiver'].includes(row.item.type)))for(const message of row.unknown)items.push({type:'equipment',id:row.id,name:row.name,status:'unverified',message});
 for(const report of floorRouteBindingReports(project))items.push({type:'route',id:report.routeId,name:report.name,status:report.status==='geometry-fit'?'unverified':'review',message:report.message});
 for(const report of wallRouteBindingReports(project))items.push({type:'route',id:report.routeId,name:report.name,status:report.status==='geometry-fit'?'unverified':'review',message:report.message});
 for(const c of openingWorldConflicts(project.geometry))items.push({type:'wall',id:c.wallId,name:'Перекрытие проёмов',status:'review',message:c.message});
 if(project.climate){const climate=calculateClimate(project);for(const message of climate.errors)items.push({type:'climate',id:'climate',name:'Воздух и тепло',status:'review',message});if(climate.status==='calculated')items.push({type:'climate',id:'climate',name:'Воздух и тепло · границы расчёта',status:'unverified',message:CLIMATE_LIMITS});}
 const ventilation=evaluateVentilation(project);
 for(const b of ventilation.branches)for(const message of new Set([...b.errors,...b.loss.errors]))items.push({type:'route',id:b.routeId,name:b.name,status:'review',message});
 const water=waterNetworkReport(project);
 for(const r of routes.filter(r=>['pipe-cws','pipe-hws'].includes(r.kind)&&(r.sourcePort||r.destinationPort)))items.push({type:'route',id:r.id,name:r.name,status:'unverified',message:water.routeStates[r.id].message});
 const ports=new Map(equipment.map(item=>[item.id,equipmentPorts(item)]));
 const connected=new Set();
 const showers=project.finishes?.showerAssemblies||[];
 for(const route of routes){
  const system=engineeringPortSystem(route.kind);if(!system)continue;
  if(route.kind!=='pipe-sewer'&&route.sourceShowerId && !showers.some(s=>s.id===route.sourceShowerId&&s.routeId===route.id))items.push({type:'route',id:route.id,name:route.name,status:'error',message:'Ссылка на трап отсутствует или не имеет обратной связи из душевой.'});
  if(route.kind==='vent'){const branch=ventilation.branches.find(b=>b.routeId===route.id);items.push({type:'route',id:route.id,name:route.name,status:'unverified',message:branch?.bindingStatus==='bound'?`Расход решётки ${branch.flowM3h} м³/ч задан и связан с трассой. ${VENTILATION_LIMITS}`:route.purpose?'Назначение вентиляции задано. Расход, баланс воздуха и подключение к источнику/шахте не проверены.':'Не задано назначение вентиляции: приток или вытяжка.'});}
  for(const [field,index] of [['sourcePort',0],['destinationPort',(route.points||[]).length-1]]){
   const ref=route[field];if(!ref)continue;
   const port=ports.get(ref.equipmentId)?.find(p=>p.id===ref.portId);
   const key=JSON.stringify([ref.equipmentId,ref.portId]);
   let message='';
   if(!port)message='Ссылка ведёт к отсутствующему оборудованию или порту.';
   else if(routePortPurposeIssue(route,port,equipment.find(e=>e.id===ref.equipmentId),field))message=routePortPurposeIssue(route,port,equipment.find(e=>e.id===ref.equipmentId),field);
   else if(!route.points?.[index]||Math.hypot(...port.point.map((v,i)=>v-route.points[index][i]))>1e-6)message='Конец трассы не совпадает с привязанным портом.';
   if(message){if(route.kind!=='pipe-sewer')items.push({type:'route',id:route.id,name:route.name,status:'error',message});}
   else connected.add(key);
  }
 }
 for(const item of equipment){
  if(isSewerRiser(item.type))items.push({type:'equipment',id:item.id,name:item.name,status:'unverified',message:'Проектные отводы стояка заданы эскизно. Фитинг, вентиляция, ревизия, проходки и общедомовая схема не подтверждены.'});
  // Electric connections use their existing device/circuit graph, not service refs.
  for(const port of ports.get(item.id)||[]){
   if(port.system==='electric'||port.system==='data')continue;
   if(!connected.has(JSON.stringify([item.id,port.id])))items.push({type:'equipment',id:item.id,name:item.name,status:'unverified',message:port.label+': нет корректной явной связи с инженерной трассой. Совпадение координат не подтверждает подключение.'});
  }
  if(item.type==='air-conditioner')items.push({type:'equipment',id:item.id,name:item.name,status:'unverified',message:'Сплит-система неполна в модели: наружный блок и холодильные линии не представлены; выпуск конденсата пока использует общий канализационный порт. Приток этим блоком не подтверждён.'});
 }
 if(showers.length){
  const plan={...project.geometry,floorSurfaces:floorSurfaces(project),surfaceFinishes:project.surfaceFinishes,routes};
  for(const room of plan.floorSurfaces){
   const regions=roomFloorRegions(room,showers,project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId)?.construction);
   for(const message of regions.errors)items.push({type:'floor',id:room.surfaceId,name:room.name,status:'error',message});
   if(regions.excludedAreaM2&&project.floorHeatingZones?.some(z=>z.surfaceId===room.surfaceId))items.push({type:'floor',id:room.surfaceId,name:room.name,status:'review',message:'Душевая заменяет участок пола; эскиз обогрева не пересчитан. Трасса, мощность и совместимость требуют отдельной проверки.'});
  }
  for(const s of showers){
   const {connection,issues,wetNode,envelope}=showerChecks(s,plan);
   for(const message of wetNode.errors)items.push({type:'floor',id:s.surfaceId,name:s.name,status:'error',message});
   for(const message of wetNode.unknown)items.push({type:'floor',id:s.surfaceId,name:s.name,status:'unverified',message});
   if(wetNode.status==='geometry-checked')items.push({type:'floor',id:s.surfaceId,name:s.name,status:'unverified',message:'Геометрия узла задана. Совместимость системы, герметичность и фактический монтаж не подтверждены; текст источника не заменяет проверку.'});
   for(const message of envelope.errors)items.push({type:'floor',id:s.surfaceId,name:s.name,status:'error',message});
   for(const message of envelope.unknown)items.push({type:'floor',id:s.surfaceId,name:s.name,status:'unverified',message});
   if(envelope.status==='geometry-checked')items.push({type:'floor',id:s.surfaceId,name:s.name,status:'unverified',message:'Оболочка прямой подводки помещается в слоях. Фитинги, сопряжение с трапом и допустимость монтажа не подтверждены.'});
   if(connection.status!=='linked')items.push({type:'floor',id:s.surfaceId,name:s.name,status:connection.status==='error'?'error':'unverified',message:connection.message});
   for(const message of issues)if(message!==connection.message&&!wetNode.errors.includes(message)&&!wetNode.unknown.includes(message)&&!envelope.errors.includes(message)&&!envelope.unknown.includes(message))items.push({type:'floor',id:s.surfaceId,name:s.name,status:'review',message});
   if(routes.filter(r=>r.sourceShowerId===s.id).length>1 || (s.routeId&&showers.filter(other=>other.routeId===s.routeId).length>1))items.push({type:'floor',id:s.surfaceId,name:s.name,status:'error',message:'Трап или труба имеют несколько конкурирующих ссылок. Уточните явное подключение.'});
  }
 }
 return {items,errors:items.filter(i=>i.status==='error').length,unverified:items.filter(i=>i.status==='unverified').length};
}
