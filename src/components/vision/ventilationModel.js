import {equipmentPorts} from './equipmentModel.js';
import {floorSurfaces} from './surfaceCommands.js';
import {pointInPolygon} from './polygonGeometry.js';

export const VENTILATION_LIMITS='Заданный расход, круглый воздуховод постоянного диаметра: трение Дарси–Вейсбаха и явно введённая сумма местных коэффициентов. Не расчёт разветвлённой сети, вентилятора, шахты, шума или монтажной допустимости. Геометрический поворот не получает коэффициент фитинга автоматически.';
export const TERMINAL_TYPES={'air-terminal-supply':'supply','air-terminal-exhaust':'exhaust'};
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'&&v.length<=1200;
const id=v=>typeof v==='string'&&v.length>0&&v.length<=120&&!['__proto__','prototype','constructor'].includes(v);
const value=(v,min,max)=>v===null||Number.isFinite(v)&&v>=min&&v<=max;
const canonical=v=>typeof v==='number'?Math.round(v*1e6)/1e6:Array.isArray(v)?v.map(canonical):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
export function validateVentilation(input){
 if(!object(input)||input.version!==1||!value(input.viscosityPaS,.000001,.001)||!text(input.source)||!Array.isArray(input.branches)||input.branches.length>500)throw Error('Проверьте параметры расчёта воздуховодов.');
 const seen=new Set();const branches=input.branches.map(b=>{
  if(!object(b)||!id(b.routeId)||seen.has(b.routeId)||!id(b.roomId)||typeof b.signature!=='string'||b.signature.length>40000||!text(b.source)||typeof b.diameterIsInternal!=='boolean'||!value(b.flowM3h,0,10000)||!value(b.supplyC,-80,100)||!value(b.roughnessMm,0,5)||!value(b.lossK,0,1000))throw Error('Проверьте исходные данные ветви вентиляции.');
  seen.add(b.routeId);return Object.fromEntries(['routeId','roomId','signature','diameterIsInternal','flowM3h','supplyC','roughnessMm','lossK','source'].map(k=>[k,b[k]]));
 });return {version:1,viscosityPaS:input.viscosityPaS,source:input.source,branches};
}
export const ventilationDraft=()=>({version:1,viscosityPaS:null,source:'',branches:[]});
export function ventilationBranchSignature(project,routeId){
 const r=project.routes?.find(r=>r.id===routeId);if(!r)return '';
 const refs=['sourcePort','destinationPort'].map(key=>{const ref=r[key];if(!ref)return null;const item=project.equipment?.find(e=>e.id===ref.equipmentId),port=item&&equipmentPorts(item).find(p=>p.id===ref.portId);return [ref,item?.type||null,port?.system||null,port?.point||null];});
 return JSON.stringify(canonical([r.kind,r.purpose??null,r.diameterMm??null,r.points,refs]));
}
export function ventilationTerminal(project,route,actualRooms=floorSurfaces(project)){
 const errors=[],purpose=route?.purpose,field=purpose==='supply'?'destinationPort':'sourcePort';
 if(route?.kind!=='vent'||!['supply','exhaust'].includes(purpose))return {errors:['Нужно явно назначить приточную или вытяжную вентиляцию.']};
 const ref=route[field],item=ref&&project.equipment?.find(e=>e.id===ref.equipmentId),port=item&&equipmentPorts(item).find(p=>p.id===ref.portId);
 if(!port||port.system!=='vent'||TERMINAL_TYPES[item.type]!==purpose)return {errors:['Конец трассы должен иметь явную связь с решёткой того же назначения: приток в конце, вытяжка в начале.']};
 const end=purpose==='supply'?route.points?.at(-1):route.points?.[0];
 if(!end||Math.hypot(...port.point.map((v,i)=>v-end[i]))>1e-6)errors.push('Конец воздуховода не совпадает с портом решётки.');
 const rooms=actualRooms.filter(r=>pointInPolygon({x:port.point[0],z:port.point[2]},r.contour));
 if(rooms.length!==1)errors.push('Решётка не находится однозначно внутри распознанного помещения.');
 const competitors=project.routes.filter(r=>r.kind==='vent'&&['sourcePort','destinationPort'].some(k=>r[k]?.equipmentId===ref.equipmentId&&r[k]?.portId===ref.portId));
 if(competitors.length!==1)errors.push('К порту решётки подведены конкурирующие трассы; один расход нельзя учитывать дважды.');
 // At the other end, preserve unknown external boundary; never treat another
 // room terminal or an invalid saved port as a complete plant connection.
 const otherKey=purpose==='supply'?'sourcePort':'destinationPort',other=route[otherKey];
 if(other){const e=project.equipment.find(e=>e.id===other.equipmentId),p=e&&equipmentPorts(e).find(p=>p.id===other.portId),point=purpose==='supply'?route.points?.[0]:route.points?.at(-1);if(!p||p.system!=='vent'||TERMINAL_TYPES[e.type]||!point||Math.hypot(...p.point.map((v,i)=>v-point[i]))>1e-6)errors.push('Другой конец не является корректной отдельной границей воздуховода. Полная установка не моделируется.');}
 return {errors,roomId:rooms[0]?.id,item,port,purpose};
}
export function newVentilationBranch(project,routeId){
 const route=project.routes?.find(r=>r.id===routeId),t=ventilationTerminal(project,route);
 if(t.errors.length)throw Error(t.errors.join(' '));
 return {routeId,roomId:t.roomId,signature:ventilationBranchSignature(project,routeId),diameterIsInternal:false,flowM3h:null,supplyC:null,roughnessMm:null,lossK:null,source:''};
}
export function roundDuctLoss({diameterMm,lengthM,flowM3h,roughnessMm,lossK,densityKgM3,viscosityPaS}){
 const result={status:'incomplete',errors:[],velocityMs:null,reynolds:null,frictionFactor:null,straightLossPa:null,localLossPa:null,totalLossPa:null};
 if(![diameterMm,lengthM,flowM3h,roughnessMm,lossK,densityKgM3,viscosityPaS].every(Number.isFinite)||diameterMm<5||diameterMm>500||lengthM<=0||flowM3h<0||roughnessMm<0||lossK<0||densityKgM3<.5||densityKgM3>2||viscosityPaS<.000001||viscosityPaS>.001)return {...result,errors:['Не заданы применимые диаметр, длина, расход, шероховатость, местные потери или свойства воздуха.']};
 const D=diameterMm/1000,roughness=roughnessMm/1000,velocity=flowM3h/3600/(Math.PI*D*D/4),re=densityKgM3*velocity*D/viscosityPaS;
 Object.assign(result,{velocityMs:velocity,reynolds:re});
 if(roughness/D>.05)return {...result,errors:['Относительная шероховатость выше 0,05: модель трения не применяется.']};
 if(velocity>30)return {...result,errors:['Скорость выше технического предела эскиза 30 м/с; потери не подтверждаются. Это не нормативный предел.']};
 if(re===0)return {...result,status:'calculated',regime:'zero',frictionFactor:0,straightLossPa:0,localLossPa:0,totalLossPa:0};
 if(re>=2300&&re<4000)return {...result,status:'transition',errors:['Переходный режим 2300 ≤ Re < 4000: коэффициент и потери не определены.']};
 let friction=64/re;
 if(re>=4000){let low=1,high=100;const residual=x=>x+2*Math.log10(roughness/(3.7*D)+2.51*x/re);for(let i=0;i<70;i++){const mid=(low+high)/2;if(residual(mid)>0)high=mid;else low=mid;}friction=1/(((low+high)/2)**2);}
 const dynamic=densityKgM3*velocity*velocity/2,straight=friction*lengthM/D*dynamic,local=lossK*dynamic;
 return {...result,status:'calculated',regime:re<2300?'laminar':'turbulent',frictionFactor:friction,straightLossPa:straight,localLossPa:local,totalLossPa:straight+local};
}
export function evaluateVentilation(project,climate=project.climate){
 const result={status:'unconfigured',branches:[],errors:[],unassessedRouteIds:[],limits:VENTILATION_LIMITS};
 if(!climate?.ventilation)return result;
 let input;try{input=validateVentilation(climate.ventilation);}catch(e){return {...result,status:'invalid',errors:[e.message]};}
 result.unassessedRouteIds=(project.routes||[]).filter(r=>r.kind==='vent'&&!input.branches.some(b=>b.routeId===r.id)).map(r=>r.id);
 const actualRooms=floorSurfaces(project);
 for(const b of input.branches){const route=project.routes?.find(r=>r.id===b.routeId),t=ventilationTerminal(project,route,actualRooms),errors=[...t.errors];
  if(b.signature!==ventilationBranchSignature(project,b.routeId))errors.push('Трасса, диаметр или порт изменены; перепривяжите и проверьте исходные данные ветви.');
  if(t.roomId!==b.roomId)errors.push('Решётка перемещена в другое помещение или её комната не определена.');
  if(b.flowM3h===null||!b.source.trim()||t.purpose==='supply'&&b.flowM3h>0&&b.supplyC===null)errors.push('Не заданы расход, температура ненулевого притока или источник данных ветви.');
  const points=route?.points||[],validPoints=points.length>=2&&points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)),lengthM=validPoints?points.slice(1).reduce((s,p,i)=>s+Math.hypot(...p.map((v,k)=>v-points[i][k])),0):null;
  if(!validPoints||points.slice(1).some((p,i)=>Math.hypot(...p.map((v,k)=>v-points[i][k]))<1e-8))errors.push('Воздуховод содержит отсутствующий или нулевой участок.');
  const bound=!errors.length,lossErrors=[...errors,...(!input.source.trim()?['Не задан источник вязкости.']:[]),...(!climate.air?.source?.trim()?['Не задан источник плотности воздуха.']:[]),...(!b.diameterIsInternal?['Диаметр трассы не подтверждён как внутренний круглый диаметр.']:[])];
  const loss=!lossErrors.length?roundDuctLoss({...b,lengthM,diameterMm:route.diameterMm,densityKgM3:climate.air?.densityKgM3,viscosityPaS:input.viscosityPaS}):{status:'incomplete',errors:lossErrors,velocityMs:null,reynolds:null,totalLossPa:null};
  result.branches.push({...b,name:route?.name||b.routeId,purpose:t.purpose,terminalId:t.item?.id,terminalPoint:t.port?.point,points:route?.points,lengthM,diameterMm:route?.diameterMm,bindingStatus:bound?'bound':'incomplete',errors,loss});
 }
 result.status=result.branches.length&&result.branches.every(b=>b.loss.status==='calculated')?'calculated':'incomplete';
 return result;
}
export function roomAirflowsFromRoutes(project,climate,ventilation){
 const actual=floorSurfaces(project);
 const errors=[],rooms=climate.rooms.map(r=>{
  if(r.airflowMode!=='routes')return r;
  const branches=ventilation.branches.filter(b=>b.roomId===r.roomId),room=actual.find(room=>room.id===r.roomId),name=room?.name||r.roomId;
  if(!branches.length||branches.some(b=>b.bindingStatus!=='bound'))errors.push(name+': нет полного набора актуальных связанных ветвей.');
  const terminals=(project.equipment||[]).filter(e=>TERMINAL_TYPES[e.type]&&room&&pointInPolygon({x:e.position[0],z:e.position[2]},room.contour));
  if(terminals.some(e=>!branches.some(b=>b.terminalId===e.id&&b.bindingStatus==='bound')))errors.push(name+': есть решётка без рассчитанного заданного расхода.');
  const supply=branches.filter(b=>b.purpose==='supply'&&b.bindingStatus==='bound'),exhaust=branches.filter(b=>b.purpose==='exhaust'&&b.bindingStatus==='bound');
  const supplyM3h=supply.reduce((s,b)=>s+b.flowM3h,0),exhaustM3h=exhaust.reduce((s,b)=>s+b.flowM3h,0);
  return {...r,supplyM3h,exhaustM3h,supplyC:supplyM3h>0?supply.reduce((s,b)=>s+b.flowM3h*b.supplyC,0)/supplyM3h:null,airflowSource:'explicit-terminals'};
 });return {errors,rooms};
}
export function ventilationReportRows(project){
 if(!project.climate?.ventilation)return [];
 const r=evaluateVentilation(project),unknown='Не определено';
 return [['Круглые воздуховоды',r.status,VENTILATION_LIMITS],['Вязкость, Па·с',project.climate.ventilation.viscosityPaS??unknown,project.climate.ventilation.source],...r.branches.map(b=>['Ветвь вентиляции',b.routeId,b.name,b.roomId,b.purpose,b.bindingStatus,'м³/ч',b.flowM3h??unknown,'Приток °C',b.supplyC??unknown,'Длина м',b.lengthM??unknown,'Диаметр мм',b.diameterMm??unknown,'Внутренний круглый',b.diameterIsInternal?'Явно задан':'Не подтверждён','Шероховатость мм',b.roughnessMm??unknown,'ΣK',b.lossK??unknown,'Режим',b.loss.regime||b.loss.status,'м/с',b.loss.velocityMs??unknown,'Re',b.loss.reynolds??unknown,'f Дарси',b.loss.frictionFactor??unknown,'Трение Па',b.loss.straightLossPa??unknown,'Местные Па',b.loss.localLossPa??unknown,'Потери Па',b.loss.totalLossPa??unknown,[...new Set([...b.errors,...b.loss.errors])].join(' '),b.source]),...r.unassessedRouteIds.map(id=>['Вентиляция без расчётных данных',id])];
}
