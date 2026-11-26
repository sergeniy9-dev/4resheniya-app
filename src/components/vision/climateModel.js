import {floorSurfaces} from './surfaceCommands.js';
import {floorDoorways,jointSignature} from './floorDoorways.js';
import {validateVentilation,evaluateVentilation,roomAirflowsFromRoutes,ventilationReportRows} from './ventilationModel.js';

export const CLIMATE_LIMITS='Стационарная эскизная модель: одна температура на комнату, постоянные заданные расходы, одинаковая плотность. Без ветра, тяги, двунаправленного обмена, характеристик вентиляторов, расчёта разветвлённой сети воздуховодов, влажности, лучистого тепла и CFD. Не нормативный расчёт.';
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const txt=v=>typeof v==='string'&&v.length<=1200;
const id=v=>typeof v==='string'&&v.length>0&&v.length<=160&&!['__proto__','constructor','prototype'].includes(v);
const val=(v,min,max)=>v===null||Number.isFinite(v)&&v>=min&&v<=max;
export function climateSignature(project) {
 // Room registry anchors are reconciled on reload. Physical geometry + recognised
 // identities are authoritative, not incidental centroid rounding or JSON key order.
 const canonical=v=>typeof v==='number'?Math.round(v*1e6)/1e6:Array.isArray(v)?v.map(canonical):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 return JSON.stringify(canonical([project.geometry,floorSurfaces(project).map(r=>[r.id,r.contour])]));
}
export function validateClimate(input) {
 if(!object(input)||input.version!==1||typeof input.geometrySignature!=='string'||input.geometrySignature.length>500000||!Array.isArray(input.rooms)||input.rooms.length>80||!Array.isArray(input.doors)||input.doors.length>400)throw new Error('Некорректная модель климата.');
 // A geometry signature is larger than a human description and must not be truncated.
 return validateClimateFields(input);
}
function validateClimateFields(input) {
 const {air,rooms,doors}=input;
 if(!object(air)||!val(air.densityKgM3,.5,2)||!val(air.cpJkgK,500,2000)||!val(air.outsideC,-80,60)||!val(air.maxPressurePa,.01,1000)||!txt(air.source))throw new Error('Проверьте исходные данные воздуха.');
 const rids=new Set(),dids=new Set();
 const normalizedRooms=rooms.map(r=>{
  if(!object(r)||!id(r.roomId)||rids.has(r.roomId)||!txt(r.source)||!val(r.supplyM3h,0,10000)||!val(r.exhaustM3h,0,10000)||!val(r.supplyC,-80,100)||!val(r.heatLossWPerK,0,10000)||!val(r.heatGainW,-100000,100000))throw new Error('Проверьте параметры помещения в климате.');
  if(r.airflowMode!==undefined&&!['manual','routes'].includes(r.airflowMode))throw Error('Проверьте источник расходов помещения.');
  rids.add(r.roomId);return {...Object.fromEntries(['roomId','source','supplyM3h','exhaustM3h','supplyC','heatLossWPerK','heatGainW'].map(k=>[k,r[k]])),...(r.airflowMode!==undefined?{airflowMode:r.airflowMode}:{})};
 });
 const normalizedDoors=doors.map(d=>{
  if(!object(d)||!id(d.openingId)||dids.has(d.openingId)||!txt(d.source)||!txt(d.signature)||!val(d.angleDeg,0,90)||!val(d.cd,.01,1)||!val(d.closedAreaM2,0,1))throw new Error('Проверьте параметры перетока двери.');
  dids.add(d.openingId);return Object.fromEntries(['openingId','source','signature','angleDeg','cd','closedAreaM2'].map(k=>[k,d[k]]));
 });
 return {version:1,geometrySignature:input.geometrySignature,air:Object.fromEntries(['densityKgM3','cpJkgK','outsideC','maxPressurePa','source'].map(k=>[k,air[k]])),rooms:normalizedRooms,doors:normalizedDoors,...(input.ventilation!==undefined?{ventilation:validateVentilation(input.ventilation)}:{})};
}
export function climateDraft(project) {
 const rooms=floorSurfaces(project),joints=floorDoorways({...project.geometry,floorSurfaces:rooms});
 return {version:1,geometrySignature:climateSignature(project),air:{densityKgM3:null,cpJkgK:null,outsideC:null,maxPressurePa:null,source:''},rooms:rooms.map(r=>({roomId:r.id,supplyM3h:null,exhaustM3h:null,supplyC:null,heatLossWPerK:null,heatGainW:null,source:''})),doors:joints.map(j=>({openingId:j.openingId,signature:jointSignature(j),angleDeg:null,cd:null,closedAreaM2:null,source:''}))};
}
export function rebindClimate(project,input=project.climate) {
 const fresh=climateDraft(project);if(!input)return fresh;
 // Explicit new basis. Keep numbers as drafts, invalidate their provenance until reviewed.
 return {...fresh,air:{...input.air},rooms:fresh.rooms.map(r=>({...r,...input.rooms.find(a=>a.roomId===r.roomId),source:''})),doors:fresh.doors.map(d=>{const old=input.doors.find(a=>a.openingId===d.openingId);return old?{...old,signature:d.signature,source:''}:d;}),...(input.ventilation?{ventilation:structuredClone(input.ventilation)}:{})};
}
function linearSolve(a,b) {
 const m=a.map((row,i)=>[...row,b[i]]),n=b.length;
 for(let i=0;i<n;i++){
  let pivot=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[pivot][i]))pivot=j;
  if(Math.abs(m[pivot][i])<1e-12)return null;
  [m[i],m[pivot]]=[m[pivot],m[i]];const p=m[i][i];for(let k=i;k<=n;k++)m[i][k]/=p;
  for(let j=0;j<n;j++)if(j!==i){const f=m[j][i];for(let k=i;k<=n;k++)m[j][k]-=f*m[i][k];}
 }
 const result=m.map(r=>r[n]);return result.every(Number.isFinite)?result:null;
}
// Constant-volume mechanical terminals; no inferred fan curve or outdoor leakage.
export function calculateClimate(project) {
 const result={status:'unconfigured',errors:[],rooms:[],doors:[],limits:CLIMATE_LIMITS};
 if(!project.climate)return result;
 let c;try{c=validateClimate(project.climate);}catch(e){return {...result,status:'invalid',errors:[e.message]};}
 const ventilation=evaluateVentilation(project,c),derived=roomAirflowsFromRoutes(project,c,ventilation);
 result.errors.push(...derived.errors);c={...c,rooms:derived.rooms};
 const actual=floorSurfaces(project),joints=floorDoorways({...project.geometry,floorSurfaces:actual});
 if(c.geometrySignature!==climateSignature(project))result.errors.push('Геометрия/помещения изменены. Повторно подтвердите исходные данные климата.');
 if(!actual.length||actual.length!==c.rooms.length||actual.some(r=>!c.rooms.some(z=>z.roomId===r.id)))result.errors.push('Набор помещений не совпадает с расчётной моделью.');
 const known=(o,fields)=>fields.every(k=>o[k]!==null&&Number.isFinite(o[k]))&&!!o.source.trim();
 if(!known(c.air,['densityKgM3','cpJkgK','outsideC','maxPressurePa']))result.errors.push('Не заданы свойства воздуха, наружная температура, предел давления или источник.');
 for(const r of c.rooms)if(!known(r,['supplyM3h','exhaustM3h','heatLossWPerK','heatGainW'])||(r.supplyM3h>0&&(r.supplyC===null||!Number.isFinite(r.supplyC))))result.errors.push(`${actual.find(a=>a.id===r.roomId)?.name||r.roomId}: неполные расходы/тепловые данные или источник.`);
 for(const j of joints)if(!c.doors.some(d=>d.openingId===j.openingId))result.errors.push(`Проём ${j.openingId}: состояние перетока неизвестно.`);
 for(const d of c.doors){const j=joints.find(j=>j.openingId===d.openingId),o=project.geometry.openings.find(o=>o.id===d.openingId);if(!j||d.signature!==jointSignature(j))result.errors.push(`Дверь ${d.openingId}: устаревшая привязка.`);if(!known(d,['angleDeg','cd','closedAreaM2'])||o&&d.closedAreaM2>o.width*o.height)result.errors.push(`Дверь ${d.openingId}: не заданы угол, коэффициент, допустимая утечка или источник.`);}
 if(result.errors.length)return {...result,status:'incomplete'};
 const zones=c.rooms,n=zones.length,rho=c.air.densityKgM3,cp=c.air.cpJkgK;
 const links=c.doors.map(d=>{
  const j=joints.find(j=>j.openingId===d.openingId),o=project.geometry.openings.find(o=>o.id===d.openingId);
  // Explicit approximation, not EnergyPlus DetailedOpening: projected free area.
  const areaM2=d.closedAreaM2+(o.width*o.height-d.closedAreaM2)*Math.sin(d.angleDeg*Math.PI/180);
  return {...d,a:zones.findIndex(r=>r.roomId===j.sides[0].room.id),b:zones.findIndex(r=>r.roomId===j.sides[1].room.id),areaM2,k:d.cd*areaM2*Math.sqrt(2/rho)};
 });
 const seen=new Set(),groups=[];
 for(let i=0;i<n;i++){if(seen.has(i))continue;const group=[i];seen.add(i);for(let t=0;t<group.length;t++)for(const l of links.filter(l=>l.k>0)){const next=l.a===group[t]?l.b:l.b===group[t]?l.a:-1;if(next>=0&&!seen.has(next)){seen.add(next);group.push(next);}}groups.push(group);}
 const net=zones.map(z=>(z.supplyM3h-z.exhaustM3h)/3600),p=Array(n).fill(0);
 const residual=pressures=>{const r=net.map(v=>-v);for(const l of links){const dp=pressures[l.a]-pressures[l.b],q=l.k*Math.sign(dp)*Math.sqrt(Math.abs(dp));r[l.a]+=q;r[l.b]-=q;}return r;};
 for(const group of groups){
  if(Math.abs(group.reduce((s,i)=>s+net[i],0))>1e-7){result.errors.push('Приток и вытяжка изолированной группы не сбалансированы. Неописанная инфильтрация не добавлена автоматически.');continue;}
  const free=group.slice(1),map=new Map(free.map((v,i)=>[v,i]));if(!free.length)continue;
  for(let iter=0;iter<100;iter++){
   const r=residual(p),norm=Math.max(...group.map(i=>Math.abs(r[i])));if(norm<1e-10)break;
   const a=free.map(()=>Array(free.length).fill(0));
   for(const l of links.filter(l=>l.k>0&&group.includes(l.a))){const derivative=l.k/(2*Math.sqrt(Math.max(1e-10,Math.abs(p[l.a]-p[l.b]))));for(const i of [l.a,l.b])if(map.has(i)){a[map.get(i)][map.get(i)]+=derivative;const other=i===l.a?l.b:l.a;if(map.has(other))a[map.get(i)][map.get(other)]-=derivative;}}
   const step=linearSolve(a,free.map(i=>-r[i]));if(!step){result.errors.push('Давления не определены: вырожденная сеть.');break;}
   let accepted=false;for(let factor=1;factor>=1/4096;factor/=2){const next=[...p];free.forEach((i,j)=>next[i]+=factor*step[j]);if(Math.max(...group.map(i=>Math.abs(residual(next)[i])))<norm){free.forEach(i=>p[i]=next[i]);accepted=true;break;}}
   if(!accepted)break;
  }
  if(Math.max(...group.map(i=>Math.abs(residual(p)[i])))>1e-9)result.errors.push('Сеть перетоков не сошлась. Расход не подтверждён.');
  if(Math.max(...group.map(i=>p[i]))-Math.min(...group.map(i=>p[i]))>c.air.maxPressurePa)result.errors.push('Для заданного постоянного расхода нужен перепад выше введённого предела. Проверьте переток и характеристику установки.');
 }
 if(result.errors.length)return {...result,status:'infeasible'};
 const flows=links.map(l=>{const dp=p[l.a]-p[l.b];return {...l,pressureDifferencePa:dp,q:l.k*Math.sign(dp)*Math.sqrt(Math.abs(dp))};});
 const a=zones.map((z,i)=>Array.from({length:n},(_,j)=>i===j?z.heatLossWPerK+rho*cp*z.supplyM3h/3600:0));
 const b=zones.map(z=>z.heatLossWPerK*c.air.outsideC+z.heatGainW+(z.supplyM3h>0?rho*cp*z.supplyM3h/3600*z.supplyC:0));
 for(const l of flows){const from=l.q>=0?l.a:l.b,to=l.q>=0?l.b:l.a,k=Math.abs(l.q)*rho*cp;a[to][to]+=k;a[to][from]-=k;}
 const temperatures=linearSolve(a,b);if(!temperatures)return {...result,status:'undetermined',errors:['Тепловой баланс не имеет однозначного решения: нет заданной тепловой связи с внешней средой/притоком.']};
 if(temperatures.some(t=>t< -80||t>100))return {...result,status:'infeasible',errors:['Температуры вне технического диапазона эскизной модели (−80…100 °C). Проверьте мощность и теплопотери; постоянные свойства воздуха неприменимы.']};
 const mass=residual(p);
 result.rooms=zones.map((z,i)=>({...z,name:actual.find(r=>r.id===z.roomId)?.name||z.roomId,pressurePa:p[i],temperatureC:temperatures[i],massResidualM3h:mass[i]*3600,energyResidualW:a[i].reduce((s,v,j)=>s+v*temperatures[j],0)-b[i],lossW:z.heatLossWPerK*(temperatures[i]-c.air.outsideC),pressureReferenceRoomId:zones[groups.find(g=>g.includes(i))[0]].roomId}));
 result.doors=flows.map(l=>({...l,fromRoomId:zones[l.q>=0?l.a:l.b].roomId,toRoomId:zones[l.q>=0?l.b:l.a].roomId,flowM3h:Math.abs(l.q)*3600,mixingHeatW:rho*cp*Math.abs(l.q)*(temperatures[l.q>=0?l.a:l.b]-temperatures[l.q>=0?l.b:l.a])}));
 return {...result,status:'calculated'};
}
export function climateReportRows(project) {
 if(!project.climate)return [];
 const r=calculateClimate(project),unknown='Не определено';
 const rows=[['Климат · стационарный эскиз',r.status,CLIMATE_LIMITS],...r.errors.map(e=>['Неполный расчёт климата',e]),['Исходные данные воздуха',project.climate.air.source,'Плотность, кг/м³',project.climate.air.densityKgM3??unknown,'Теплоёмкость, Дж/(кг·К)',project.climate.air.cpJkgK??unknown,'Снаружи, °C',project.climate.air.outsideC??unknown,'Предел перепада, Па',project.climate.air.maxPressurePa??unknown],...ventilationReportRows(project)];
 for(const z of project.climate.rooms){const v=r.rooms.find(r=>r.roomId===z.roomId);rows.push(['Воздух помещения',z.roomId,v?.name||'', 'Средняя температура, °C',v?.temperatureC??unknown,'Давление относительно опорной комнаты, Па',v?.pressurePa??unknown,'Опорная комната',v?.pressureReferenceRoomId||unknown,'Невязка, м³/ч',v?.massResidualM3h??unknown,'Невязка тепла, Вт',v?.energyResidualW??unknown,'Источник расходов',z.airflowMode||'manual','Приток/вытяжка, м³/ч',z.airflowMode==='routes'?v?.supplyM3h??unknown:z.supplyM3h??unknown,z.airflowMode==='routes'?v?.exhaustM3h??unknown:z.exhaustM3h??unknown,'Приток, °C',z.airflowMode==='routes'?v?.supplyC??unknown:z.supplyC??unknown,'H, Вт/К',z.heatLossWPerK??unknown,'Конвективное тепло, Вт',z.heatGainW??unknown,z.source]);}
 for(const d of project.climate.doors){const v=r.doors.find(r=>r.openingId===d.openingId);rows.push(['Переток двери',d.openingId,'Угол, °',d.angleDeg??unknown,'Cd',d.cd??unknown,'Утечка закрытой двери, м²',d.closedAreaM2??unknown,'Эффективная площадь, м²',v?.areaM2??unknown,'От/к',v?.fromRoomId||unknown,v?.toRoomId||unknown,'м³/ч',v?.flowM3h??unknown,'Перепад, Па',v?.pressureDifferencePa??unknown,'Подогрев принимающего воздуха, Вт',v?.mixingHeatW??unknown,d.source]);}
 return rows;
}
