import {polygonEdges} from './polygonGeometry.js';
import {showerFloorReference,showerWithinRoom} from './showerPlacement.js';

export const WET_EDGES={near:'У трапа',right:'Справа',far:'Дальний край',left:'Слева'};
export function emptyWetNode(){return {material:'',source:'',bandProduct:'',cornerProduct:'',edges:[],heightMm:null,bandFloorMm:null,bandWallMm:null,drain:{product:'',source:'',sealProduct:'',lengthMm:null,widthMm:null,flangeMm:null,minLapMm:null}};}
export function validateWetNode(n){
 if(!n||typeof n!=='object'||Array.isArray(n)||!n.drain||typeof n.drain!=='object'||Array.isArray(n.drain))throw Error('Некорректный монтажный узел душевой.');
 const result=emptyWetNode();
 for(const key of ['material','source','bandProduct','cornerProduct']){
  if(typeof n[key]!=='string'||n[key].length>500)throw Error('Параметры гидроизоляции: текст до 500 символов.');result[key]=n[key];
 }
 if(!Array.isArray(n.edges)||n.edges.length>4||new Set(n.edges).size!==n.edges.length||n.edges.some(e=>!Object.hasOwn(WET_EDGES,e)))throw Error('Некорректные стороны примыкания.');
 result.edges=[...n.edges];
 for(const [key,max] of [['heightMm',3000],['bandFloorMm',500],['bandWallMm',500]]){
  if(n[key]!==null&&(!Number.isFinite(n[key])||n[key]<=0||n[key]>max))throw Error('Размеры узла должны быть положительными или неизвестными. Диапазоны — предел модели, не норма.');result[key]=n[key];
 }
 for(const key of ['product','source','sealProduct']){if(typeof n.drain[key]!=='string'||n.drain[key].length>500)throw Error('Параметры трапа: текст до 500 символов.');result.drain[key]=n.drain[key];}
 for(const [key,max] of [['lengthMm',5000],['widthMm',1000],['flangeMm',500],['minLapMm',500]]){
  if(n.drain[key]!==null&&(!Number.isFinite(n.drain[key])||n.drain[key]<=0||n.drain[key]>max))throw Error('Размеры трапа должны быть положительными или неизвестными.');result.drain[key]=n.drain[key];
 }
 return result;
}
function onSegment(p,a,b){const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);return l>1e-9&&Math.abs((p.x-a.x)*dz-(p.z-a.z)*dx)/l<1e-6&&(p.x-a.x)*dx+(p.z-a.z)*dz>=-1e-7&&(p.x-b.x)*dx+(p.z-b.z)*dz<=1e-7;}
export function showerWetEdges(s,room){
 const x=s.x,z=s.z,w=s.widthM,d=s.depthM;
 const pairs={near:[{x,z},{x:x+w,z}],right:[{x:x+w,z},{x:x+w,z:z+d}],far:[{x:x+w,z:z+d},{x,z:z+d}],left:[{x,z:z+d},{x,z}]};
 return Object.entries(pairs).map(([key,[a,b]])=>({key,a,b,lengthM:Math.hypot(a.x-b.x,a.z-b.z),contact:!!room&&polygonEdges(room.contour).some(([u,v])=>onSegment(a,u,v)&&onSegment(b,u,v))}));
}
// Geometry only. Product/source text never certifies applicability or installation.
export function showerWetNodeReport(s,plan){
 const config=s.wetNode;if(!config)return {status:'unverified',configured:false,errors:[],unknown:['Примыкания и монтажный узел трапа не описаны.'],warnings:[],upstands:[],corners:[],drain:null,quantities:{}};
 const errors=[],unknown=[],warnings=['Это геометрия проектного узла, не проверка герметичности, нагрузки, совместимости или допуска монтажа.','Длины ленты без нахлёстов, раскроя и запаса; объёмы слоёв остаются брутто, без вычета корпуса трапа.'];
 const room=plan.floorSurfaces?.find(r=>r.surfaceId===s.surfaceId),placement=showerFloorReference(s,plan.surfaceFinishes),edges=showerWetEdges(s,room);
 const substrate=s.baseMm+s.screedMm,hydro=substrate+s.waterproofMm,finish=hydro+s.adhesiveMm+s.tileMm;
 if(!showerWithinRoom(s,room))errors.push('Узел выходит за контур помещения.');
 if(!placement.valid)unknown.push('Не определено основание монтажного узла.');
 if(placement.replacement&&placement.valid&&!placement.explicit)unknown.push('Основание узла вычислено из толщин; общая отметка не задана явно.');
 if(!s.waterproofMm)errors.push('Нет горизонтального слоя гидроизоляции для соединения узлов.');
 if(s.slopePercent<=0||s.screedMm+s.depthM*s.slopePercent*10<0)errors.push('Поверхность уклона не поддерживает этот узел.');
 if(!config.material.trim()||!config.source.trim())unknown.push('Не заданы материал и источник системы гидроизоляции.');
 const contacts=edges.filter(e=>e.contact),selected=edges.filter(e=>config.edges.includes(e.key));
 if(contacts.some(e=>!config.edges.includes(e.key)))unknown.push('Не все примыкания к стенам описаны.');
 if(selected.some(e=>!e.contact))errors.push('Выбранное примыкание больше не прилегает к стене комнаты.');
 if(selected.length&&config.heightMm===null)unknown.push('Не задана высота захода гидроизоляции на стены.');
 if(selected.length&&!Number.isFinite(plan.height))unknown.push('Не задана высота стен для проверки заходов.');
 if(selected.length&&(config.bandFloorMm===null||config.bandWallMm===null||!config.bandProduct.trim()))unknown.push('Не заданы изделие ленты и её полки по полу/стене.');
 if(config.bandFloorMm!==null&&config.bandFloorMm>Math.min(s.widthM,s.depthM)*1000)errors.push('Полка ленты выходит за размеры зоны.');
 if(config.heightMm!==null&&config.bandWallMm!==null&&config.bandWallMm>config.heightMm+s.adhesiveMm+s.tileMm)errors.push('Полка ленты выше заданного покрытия стены.');
 const upstands=selected.filter(e=>e.contact).map(e=>({...e,seamLengthM:Math.hypot(e.lengthM,(e.b.z-e.a.z)*s.slopePercent/100),heightMm:config.heightMm,areaM2:config.heightMm===null?null:e.lengthM*(config.heightMm+s.adhesiveMm+s.tileMm)/1000}));
 if(upstands.length&&(!Array.isArray(plan.walls)||!Array.isArray(plan.openings)))unknown.push('Геометрия стен/проёмов для проверки примыкания недоступна.');
 for(const e of upstands){
  const walls=(plan.walls||[]).filter(w=>{
   const a={x:w.x1,z:w.z1},b={x:w.x2,z:w.z2},dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),ex=e.b.x-e.a.x,ez=e.b.z-e.a.z;
   if(!len||Math.abs(ex*dz-ez*dx)>1e-6)return false;
   const distance=p=>Math.abs((p.x-a.x)*dz-(p.z-a.z)*dx)/len;
   const t=p=>((p.x-a.x)*dx+(p.z-a.z)*dz)/len;
   return Math.abs(distance(e.a)-w.thickness/2)<1e-5&&Math.abs(distance(e.b)-w.thickness/2)<1e-5&&Math.min(t(e.a),t(e.b))>=-1e-6&&Math.max(t(e.a),t(e.b))<=len+1e-6;
  });
  if(Array.isArray(plan.walls)&&walls.length!==1)unknown.push('Не удалось однозначно определить стену примыкания '+WET_EDGES[e.key]+'.');
  for(const w of walls){
   const dx=w.x2-w.x1,dz=w.z2-w.z1,len=Math.hypot(dx,dz),t=p=>((p.x-w.x1)*dx+(p.z-w.z1)*dz)/len,start=Math.min(t(e.a),t(e.b)),end=Math.max(t(e.a),t(e.b));
   for(const o of plan.openings||[]){
    if(o.wallId!==w.id||Math.min(end,o.position+o.width)<=Math.max(start,o.position)+1e-7)continue;
    const bottom=placement.referenceMm+hydro+Math.min(e.a.z-s.z,e.b.z-s.z)*s.slopePercent*10,top=placement.referenceMm+finish+Math.max(e.a.z-s.z,e.b.z-s.z)*s.slopePercent*10+(config.heightMm??0);
    if(placement.valid&&Math.min(top,(o.sillHeight+o.height)*1000)>Math.max(bottom,o.sillHeight*1000)+1e-7)errors.push('Заход гидроизоляции пересекает проём стены. Сплошное примыкание здесь не моделируется.');
   }
  }
 }
 for(const e of upstands)if(config.heightMm!==null&&placement.valid&&Number.isFinite(plan.height)&&Math.max(...[e.a,e.b].map(p=>placement.referenceMm+finish+(p.z-s.z)*s.slopePercent*10+config.heightMm))>plan.height*1000)errors.push('Заход гидроизоляции выше моделируемой стены.');
 const corners=[];
 for(let i=0;i<upstands.length;i++)for(const b of upstands.slice(i+1))for(const p of [upstands[i].a,upstands[i].b])if([b.a,b.b].some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1e-7))corners.push(p);
 if(corners.length&&!config.cornerProduct.trim())unknown.push('Не задано изделие внутренних углов.');
 const d=config.drain;
 let drain=null;
 if([d.lengthMm,d.widthMm,d.flangeMm].some(n=>n===null))unknown.push('Не заданы размеры корпуса/фланца линейного трапа.');
 else {
  const length=d.lengthMm/1000,width=d.widthMm/1000,flange=d.flangeMm/1000,cx=s.widthM/2,cz=.035;
  const bounds={minX:cx-length/2-flange,maxX:cx+length/2+flange,minZ:cz-width/2-flange,maxZ:cz+width/2+flange};
  const bodyBottomMm=finish+cz*s.slopePercent*10-s.drainDepthMm;
  if(bounds.minX< -1e-7||bounds.maxX>s.widthM+1e-7||bounds.minZ< -1e-7||bounds.maxZ>s.depthM+1e-7)errors.push('Плоский фланец трапа выходит за зону. Настенный/согнутый фланец этим узлом не поддерживается.');
  if(bodyBottomMm< -1e-7)errors.push('Корпус трапа опускается ниже общего основания. Бетонная плита не вырезается автоматически.');
  if(d.minLapMm!==null&&d.flangeMm+1e-7<d.minLapMm)errors.push('Фланец уже введённого проектного нахлёста манжеты.');
  if(config.bandFloorMm!==null&&selected.some(e=>{
   const leg=config.bandFloorMm/1000;
   return e.key==='near'?leg>cz-width/2+1e-7:e.key==='far'?s.depthM-leg<cz+width/2-1e-7:e.key==='left'?leg>cx-length/2+1e-7:s.widthM-leg<cx+length/2-1e-7;
  }))errors.push('Полка ленты перекрывает отверстие трапа. Подрезка/объединение манжеты требует другого узла.');
  drain={lengthM:length,widthM:width,flangeM:flange,bounds,cx,cz,bodyBottomMm,bodyTopMm:finish+cz*s.slopePercent*10,flangeAreaM2:(length+2*flange)*(width+2*flange)-length*width,hydroMm:hydro};
 }
 if(!d.product.trim()||!d.source.trim()||!d.sealProduct.trim())unknown.push('Не заданы изделие трапа, манжета и источник монтажного узла.');
 if(d.minLapMm===null)unknown.push('Проектный нахлёст манжеты не задан; нормативный минимум не подбирается.');
 const good=errors.length===0&&placement.valid,allContacts=contacts.every(e=>config.edges.includes(e.key)),wallArea=allContacts&&upstands.every(e=>e.areaM2!==null)?upstands.reduce((n,e)=>n+e.areaM2,0):null;
 return {configured:true,status:errors.length?'error':unknown.length?'unverified':'geometry-checked',errors:[...new Set(errors)],unknown,warnings,placement,edges,upstands,corners,drain,hydroMm:hydro,finishMm:finish,
  quantities:{floorAreaM2:good?s.widthM*s.depthM*Math.hypot(1,s.slopePercent/100):null,wallAreaM2:good?wallArea:null,bandLengthM:good&&allContacts&&config.bandProduct.trim()&&config.bandFloorMm!==null&&config.bandWallMm!==null?upstands.reduce((n,e)=>n+e.seamLengthM,0):null,cornerCount:good&&allContacts&&config.cornerProduct.trim()?corners.length:null,drainCount:good&&drain&&d.product.trim()?1:null,collarCount:good&&drain&&d.sealProduct.trim()?1:null}};
}
