import {EQUIPMENT_TYPES, equipmentPort, equipmentPorts, equipmentPlacement, isWaterManifold, validateEquipment} from './equipmentModel.js';
import {createServiceRoute, editServiceRoute, validateServiceRoute} from './servicesModel.js';
import {orthogonalRoutePoints} from './orthogonalRoutes.js';
import {validRoutePoint} from './engineeringDatum.js';

export const waterAssemblyTypes = Object.keys(EQUIPMENT_TYPES).filter(type => /^water-(water-meter|pressure-reducer|check-valve|pressure-gauge|flush-filter)-(cws|hws)$/.test(type));
const near=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-7);
const unique=points=>points.filter((p,i)=>!i||!near(p,points[i-1]));
const samePort=(a,b)=>a?.equipmentId===b?.equipmentId&&a?.portId===b?.portId;

export function layBasinWaterRoute(project, {kind, source, basinId, bends, material, diameterMm, replaceId, id}) {
 const system=kind==='pipe-cws'?'cws':kind==='pipe-hws'?'hws':null;
 const manifold=project.equipment.find(item=>item.id===source?.equipmentId);
 const basin=project.equipment.find(item=>item.id===basinId);
 const from=manifold&&equipmentPort(manifold,source.portId),to=basin&&equipmentPort(basin,system);
 if(!system||!manifold||!isWaterManifold(manifold.type)||from?.system!==system||
   !/^(cws|hws)-\d+$/.test(from.id)||basin?.type!=='basin'||!to){
  throw Error('Выберите выход коллектора и вход умывальника одной системы.');
 }
 if(!Array.isArray(bends)||bends.length>64||bends.some(point=>!validRoutePoint(point,project.geometry.height))){
  throw Error('Проверьте точки изгиба и их высоту. Допускается до 64 точек.');
 }
 const destination={equipmentId:basin.id,portId:to.id};
 const previous=replaceId&&project.routes.find(route=>route.id===replaceId);
 if(replaceId&&(!previous||previous.kind!==kind||!samePort(previous.destinationPort,destination))){
  throw Error('Умывальник или подводка изменились. Выберите подключение заново.');
 }
 if(previous?.installationSections?.length)throw Error('У подводки есть монтажные участки. Сначала проверьте их в свойствах трассы.');
 if(project.routes.some(route=>route.id!==replaceId&&
   [route.sourcePort,route.destinationPort].some(port=>port&&(samePort(port,source)||samePort(port,destination))))){
  throw Error('Один из портов уже занят. Выберите свободный выход или перерисуйте существующую подводку.');
 }
 const points=orthogonalRoutePoints([from.point,...bends,to.point]);
 const routeId=previous?.id||id;
 if(points.length<2)throw Error('Подводка должна иметь ненулевую длину.');
 const next=previous?project:createServiceRoute(project,kind,points,routeId,{orthogonal:false});
 const label=system==='cws'?'ХВС':'ГВС';
 return editServiceRoute(next,routeId,{
  points, sourcePort:source, destinationPort:destination,
  name:previous?.name||`${label} · коллектор → ${basin.name}`.slice(0,160),
  source:manifold.name.slice(0,160), destination:basin.name.slice(0,160),
  material, diameterMm, installation:previous?.installation??'Открыто по поверхности',
 });
}

// Split a real route around a real two-port object. No overlay-only connections.
export function insertWaterAssembly(project, routeId, type, itemId, tailId, options={}) {
 const route=project.routes.find(r=>r.id===routeId),spec=EQUIPMENT_TYPES[type];
 if(!route||!['pipe-cws','pipe-hws'].includes(route.kind))throw Error('Выберите трубу ХВС или ГВС.');
 if(!waterAssemblyTypes.includes(type)||!type.endsWith(route.kind.slice(5)))throw Error('Деталь должна соответствовать системе трубы.');
 if(route.installationSections?.length)throw Error('У трубы есть монтажные участки. Сначала согласуйте их разделение в свойствах трассы.');
 if(project.equipment.some(e=>e.id===itemId)||project.routes.some(r=>r.id===tailId)||!itemId||!tailId)throw Error('Нужны новые идентификаторы детали и трубы.');
 if(project.routes.length>=500)throw Error('Допускается не более 500 трасс.');
 const candidates=route.points.slice(1).map((b,i)=>({a:route.points[i],b,i,length:Math.hypot(b[0]-route.points[i][0],b[2]-route.points[i][2])}))
  .filter(s=>Math.abs(s.a[1]-s.b[1])<1e-7&&s.length>=spec.size[0]+.06&& (Math.abs(s.a[0]-s.b[0])<1e-7||Math.abs(s.a[2]-s.b[2])<1e-7))
  .sort((a,b)=>b.length-a.length);
 let chosen;
 for(const segment of candidates)for(const offset of options.offset!==undefined?[options.offset]:[0,-.12,-.24,-.36,-.48,.12,.24])for(const fraction of [.5,.35,.65]) {
  if(chosen)break;
  if(!Number.isFinite(offset))throw Error('Проверьте смещение по высоте.');
  const {a,b,length}=segment,dx=(b[0]-a[0])/length,dz=(b[2]-a[2])/length;
  const center=a.map((v,i)=>v+(b[i]-v)*fraction);center[1]+=offset;
  const item={id:itemId,type,name:spec.label,roomId:'pending',position:[center[0],center[1]-spec.size[1]*.7,center[2]],rotation:Math.atan2(dz,dx)*180/Math.PI};
  const placement=equipmentPlacement(project,item);
  if(!placement.valid||placement.collisions.length||placement.baseboardCollisions.length||placement.verticalIssue)continue;
  const pins=equipmentPorts(item),input=pins.find(p=>p.id==='in'),output=pins.find(p=>p.id==='out');
  const before=[...input.point];before[1]=a[1];const after=[...output.point];after[1]=a[1];
  // The complete body must fit between the segment endpoints, with a stub at each end.
  if(length*fraction<spec.size[0]/2+.02||length*(1-fraction)<spec.size[0]/2+.02)continue;
  chosen={item:{...item,roomId:placement.roomId},input,output,segment,before,after,offset};
 }
 if(!chosen)throw Error('Нет свободного места для детали. Выберите более длинную трубу или измените её узлы; габариты оборудования учитываются.');
 const {item,input,output,segment,before,after}=chosen;
 const upstream={...route,name:(route.name+' · до детали').slice(0,160),points:unique([...route.points.slice(0,segment.i+1),before,input.point]),destinationPort:{equipmentId:itemId,portId:'in'},destination:item.name,hiddenWorkStatus:'planned',hiddenWorkAct:''};
 const downstream={...route,id:tailId,name:(route.name+' · после детали').slice(0,160),points:unique([output.point,after,...route.points.slice(segment.i+1)]),sourcePort:{equipmentId:itemId,portId:'out'},source:item.name,hiddenWorkStatus:'planned',hiddenWorkAct:''};
 validateServiceRoute(upstream,project.geometry.height);validateServiceRoute(downstream,project.geometry.height);
 const equipment=validateEquipment([...project.equipment,item],project);
 const next={...project,equipment,routes:project.routes.flatMap(r=>r.id===routeId?[upstream,downstream]:[r])};
 return {project:next,item,offset:chosen.offset};
}

export function moveWaterAssemblyPoint(project,routeId,index,point) {
 const route=project.routes.find(r=>r.id===routeId);
 if(!route||!['pipe-cws','pipe-hws'].includes(route.kind)||index<=0||index>=route.points.length-1)throw Error('Концы подключены к приборам. Перемещайте внутренний узел трубы.');
 // Preserve the orthogonal elbows on each side, including changes of elevation.
 const points=route.points.map(p=>[...p]),old=points[index];
 for(const neighborIndex of [index-1,index+1]) {
  const neighbor=points[neighborIndex],axes=old.map((v,i)=>Math.abs(v-neighbor[i])>1e-7?i:-1).filter(i=>i>=0);
  if(axes.length===1&&neighborIndex>0&&neighborIndex<points.length-1)for(let axis=0;axis<3;axis++)if(axis!==axes[0])neighbor[axis]=point[axis];
 }
 points[index]=[...point];
 const result=[points[0]];
 for(let i=1;i<points.length;i++){
  const start=result.at(-1),end=points[i];
  const affected=i>=index-1&&i<=index+2;
  result.push(...(affected?orthogonalRoutePoints([start,end]).slice(1):[end]));
 }
 return editServiceRoute(project,routeId,{points:unique(result)});
}
