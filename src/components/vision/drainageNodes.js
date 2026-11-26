import {equipmentPort, equipmentPorts} from './equipmentModel.js';
import {routePortPurposeIssue, routePurposeLabel} from './engineeringSystems.js';
import {serviceLength, slopeSegments} from './servicesModel.js';
import {showerDrainConnection} from './showerDrainLink.js';
import {showerSection} from './showerAssembly.js';
import {showerFloorReference, showerWithinRoom} from './showerPlacement.js';
import {floorSurfaces} from './surfaceCommands.js';

export const DRAINAGE_LIMITS = 'Это проверка явных связей и геометрии, не гидравлический расчёт и не приёмка. Не рассчитаны расход, пропускная способность, напор, потери, шум и вентиляция стояка. Фитинги, гидрозатвор / разрыв струи и проходки не возникают автоматически.';
const transitions = new Set(['condensate-pump','condensate-receiver']);
const sanitary = new Set(['sink','basin','bathtub','bathtub-corner','toilet','washing-machine','dishwasher']);
const referenceKey = ref => ref ? JSON.stringify([ref.equipmentId,ref.portId]) : null;
const closePoint = (a,b) => a?.length === 3 && b?.length === 3 && Math.hypot(...a.map((v,i)=>v-b[i])) <= 1e-6;

// One derived index of existing routes/ports. It never persists a second network
// or connects nearby endpoints. Unknown fields remain unknown after inspection.
export function drainageNetwork(project) {
  const equipment = project.equipment || [], showers = project.finishes?.showerAssemblies || [], rooms = floorSurfaces(project);
  const sewer = (project.routes || []).filter(r=>r.kind==='pipe-sewer');
  const incidence = new Map();
  for(const route of sewer)for(const field of ['sourcePort','destinationPort']){
    const key = referenceKey(route[field]);
    if(key)incidence.set(key,[...(incidence.get(key)||[]),route.id]);
  }
  const endpoint = (route,field) => {
    const ref = route[field], index = field==='sourcePort'?0:route.points.length-1;
    if(field==='sourcePort'&&route.sourceShowerId){
      const shower=showers.find(s=>s.id===route.sourceShowerId), room=rooms.find(r=>r.surfaceId===shower?.surfaceId);
      if(!shower||shower.routeId!==route.id||!showerWithinRoom(shower,room))return {status:'error',label:'Выпуск душевой',message:'Трап отсутствует, вне комнаты или не имеет обратной ссылки.',target:shower?{type:'floor',id:shower.surfaceId}:null};
      if(sewer.filter(r=>r.sourceShowerId===shower.id).length>1||showers.filter(s=>s.routeId===route.id).length>1)return {status:'error',label:shower.name+' · выпуск',message:'Несколько конкурирующих ссылок трапа или трубы.',target:{type:'floor',id:shower.surfaceId}};
      const reference=showerFloorReference(shower,project.surfaceFinishes);
      const outlet=reference.valid?showerSection(shower,reference.referenceMm).outlet:null;
      const check=showerDrainConnection(shower,route,outlet);
      return {status:check.status==='linked'?'connected':check.status==='error'?'error':'incomplete',label:shower.name+' · выпуск',message:check.message,point:outlet,showerId:shower.id,target:{type:'floor',id:shower.surfaceId}};
    }
    if(!ref)return {status:'incomplete',label:'Свободный конец',message:'Явная ссылка не задана. Совпадение координат не считается связью.'};
    const item=equipment.find(e=>e.id===ref.equipmentId),port=equipmentPort(item,ref.portId);
    const base={label:item?`${item.name} · ${port?.label||ref.portId}`:'Отсутствующий объект',itemId:item?.id,point:port?.point,target:item?{type:'equipment',id:item.id}:null};
    let issue=!port?'Порт или оборудование не найдены.':routePortPurposeIssue(route,port,item,field);
    if(!issue&&!closePoint(route.points[index],port.point))issue='Конец линии не совпадает с текущим портом: связь устарела.';
    if(!issue&&incidence.get(referenceKey(ref)).length>1&&item.type!=='sewer-riser')issue='Несколько линий используют один порт. Нужен явный узел разветвления, а не наложенные концы.';
    if(issue)return {...base,status:'error',message:issue};
    if(field==='sourcePort'&&!transitions.has(item.type)&&item.type!=='air-conditioner'&&!sanitary.has(item.type))return {...base,status:'incomplete',message:'Роль этого источника стоков не описана в каталоге.'};
    if(field==='destinationPort'&&!transitions.has(item.type)&&item.type!=='sewer-riser')return {...base,status:'error',message:'Прибор не является приёмным узлом или стояком. Нельзя направлять стоки в его выпуск.'};
    return {...base,status:'connected',message:'Явная ссылка и координаты совпадают · не проверка монтажа.'};
  };
  const routes=sewer.map(route=>{
    const source=endpoint(route,'sourcePort'),destination=endpoint(route,'destinationPort');
    const errors=[source,destination].filter(e=>e.status==='error').map(e=>e.message),unknown=[source,destination].filter(e=>e.status==='incomplete').map(e=>e.message);
    const segments=slopeSegments(route);
    if(!route.purpose)unknown.push('Не задано назначение линии: бытовые стоки или конденсат.');
    if(segments.some(s=>s.status==='zero'))errors.push('Есть нулевой отрезок трубы.');
    if(route.purpose&&route.purpose!=='condensate-pumped'&&segments.some(s=>s.status==='flat'||s.status==='uphill'||s.status==='vertical'&&s.drop<0))errors.push('Самотёк содержит плоский участок или подъём по направлению стока.');
    if(route.purpose==='condensate-pumped'){
      const pump=equipment.find(e=>e.id===route.sourcePort?.equipmentId);
      if(pump?.type!=='condensate-pump'||route.sourcePort?.portId!=='out')unknown.push('Напорная линия не начинается на явном выходе насоса. Выбор назначения сам по себе не создаёт насос.');
      unknown.push('Рабочая точка, расход, напор и характеристика насоса не рассчитаны.');
    }
    unknown.push('Проектный диаметр не подтверждает наружный габарит и выбранное изделие; уклон измерен, но допустимость не проверена.');
    const liftM=route.purpose==='condensate-pumped'?Math.max(0,...route.points.map(p=>p[1]-route.points[0][1])):null;
    return {id:route.id,name:route.name,route,source,destination,segments,liftM,lengthM:serviceLength(route),purposeName:routePurposeLabel(route),errors:[...new Set(errors)],unknown:[...new Set(unknown)]};
  });
  const items=equipment.filter(e=>equipmentPorts(e).some(p=>p.system==='sewer')).map(item=>{
    const routeIds=routes.filter(r=>r.route.sourcePort?.equipmentId===item.id||r.route.destinationPort?.equipmentId===item.id).map(r=>r.id);
    const errors=[],unknown=[],missingPorts=[];
    if(transitions.has(item.type))for(const id of ['in','out']){
      if(!incidence.has(referenceKey({equipmentId:item.id,portId:id}))){missingPorts.push(id);unknown.push(`${id==='in'?'Вход':'Выход'} узла не подключён.`);}
    }
    if(item.type==='condensate-receiver')unknown.push('Узел приёма задан как габарит и два порта. Гидрозатвор / разрыв струи, совместимость и монтажное изделие не выбраны.');
    if(item.type==='condensate-pump'){
      unknown.push('Габарит насоса задан. Подбор по расходу и напору, обратный клапан и автоматика не подтверждены.');
      const owners=(project.devices||[]).filter(d=>d.equipmentId===item.id&&d.portId==='electric');
      const power=equipmentPort(item,'electric');
      if(!owners.some(d=>closePoint(d.point,power?.point)&&(project.routes||[]).some(r=>r.kind==='cable'&&(r.sourceId===d.id&&closePoint(r.points[0],d.point)||r.destinationId===d.id&&closePoint(r.points.at(-1),d.point)))))unknown.push('Не задана корректная кабельная связь питания насоса через электроприбор.');
    }
    if(item.type==='sewer-riser')unknown.push('Задан фрагмент и отвод стояка. Ревизия, фитинг, вентиляция и общедомовая схема требуют проверки.');
    if(!item.model||!item.manufacturer)unknown.push('Марка и модель оборудования не заданы.');
    return {id:item.id,name:item.name,item,routeIds,missingPorts,errors,unknown};
  });
  // Only explicit in→out transitions are traversable; no implicit passage
  // through sanitary fixtures or coincident route vertices.
  const next=new Map(routes.map(r=>[r.id,transitions.has(equipment.find(e=>e.id===r.destination.itemId)?.type)?routes.filter(n=>n.route.sourcePort?.equipmentId===r.destination.itemId&&n.route.sourcePort?.portId==='out').map(n=>n.id):[]]));
  const active=new Set(),done=new Set(),cycle=new Set();
  const visit=(id,path=[])=>{
    if(active.has(id)){path.slice(path.indexOf(id)).forEach(key=>cycle.add(key));return;}
    if(done.has(id))return;
    active.add(id);for(const n of next.get(id)||[])visit(n,[...path,id]);active.delete(id);done.add(id);
  };
  routes.forEach(r=>visit(r.id));
  for(const row of routes)if(cycle.has(row.id))row.errors.push('В явной цепочке отвода найден замкнутый цикл.');
  return {routes,items,showers,limits:DRAINAGE_LIMITS};
}

export function selectedDrainageNode(network, selection) {
  if(!selection)return null;
  const routeIds=new Set(),itemIds=new Set();
  if(selection.type==='route'&&network.routes.some(r=>r.id===selection.id))routeIds.add(selection.id);
  if(selection.type==='equipment'&&network.items.some(e=>e.id===selection.id))itemIds.add(selection.id);
  if(selection.type==='floor')network.routes.filter(r=>r.source.target?.id===selection.id).forEach(r=>routeIds.add(r.id));
  if(!routeIds.size&&!itemIds.size)return null;
  let changed=true;
  while(changed){
    const count=routeIds.size+itemIds.size;
    for(const row of network.routes)if(routeIds.has(row.id)||itemIds.has(row.route.sourcePort?.equipmentId)||itemIds.has(row.route.destinationPort?.equipmentId)){
      routeIds.add(row.id);[row.source.itemId,row.destination.itemId].filter(Boolean).forEach(id=>itemIds.add(id));
    }
    changed=count!==routeIds.size+itemIds.size;
  }
  const routes=network.routes.filter(r=>routeIds.has(r.id)),items=network.items.filter(e=>itemIds.has(e.id));
  const errors=[...new Set([...routes,...items].flatMap(r=>r.errors))],unknown=[...new Set([...routes,...items].flatMap(r=>r.unknown))];
  const topologyConnected=routes.length>0&&routes.every(r=>r.source.status==='connected'&&r.destination.status==='connected')&&items.every(e=>!e.missingPorts.length)&&!routes.some(r=>r.errors.some(e=>e.includes('цикл')));
  return {selection,routes,items,errors,unknown,topologyConnected,lengthM:routes.reduce((sum,r)=>sum+r.lengthM,0),state:errors.length?'error':topologyConnected?'linked':'incomplete',limits:network.limits};
}

// Diagnostic rows only: lengths are reference values, not new quantity items.
export function drainageReportRows(project) {
  const report=drainageNetwork(project);
  return report.routes.flatMap(r=>[
    ['Узел отвода',r.name,r.id,'Начало',r.source.label,r.source.status,'Конец',r.destination.label,r.destination.status,'Назначение',r.purposeName],
    ...r.segments.map(s=>['Профиль отвода',r.name,'Участок',s.index+1,'Падение, мм',s.drop*1000,'Уклон, %',s.slopePct===null?'Вертикаль':s.slopePct,'Геометрия',s.status,'Не гидравлический расчёт']),
    ...(r.liftM===null?[]:[['Подъём напорной линии',r.name,'Выше выхода насоса, м',r.liftM,'Геометрия, не требуемый напор насоса']]),
    ...[...r.errors,...r.unknown].map(m=>['Проверка узла отвода',r.name,m]),
  ]).concat(report.items.flatMap(e=>e.unknown.map(m=>['Данные узла отвода',e.name,m])));
}
