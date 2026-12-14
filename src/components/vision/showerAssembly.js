import {FLOOR_SCENE_ORIGIN_Y} from './floorElevation.js';
import {showerWithinRoom,showerFloorReference,REPLACE_ROOM_FLOOR} from './showerPlacement.js';
export {showerWithinRoom} from './showerPlacement.js';
import {showerDrainConnection} from './showerDrainLink.js';
import {validateWetNode,showerWetNodeReport} from './showerWetNode.js';
import {validateDrainEnvelope,drainEnvelopeReport} from './showerDrainEnvelope.js';
export const SHOWER_LAYERS=[['baseMm','Основание'],['screedMm','Стяжка у трапа'],['waterproofMm','Гидроизоляция'],['adhesiveMm','Клей'],['tileMm','Плитка']];
// Shared scene origin: navigation must use the same elevation as the meshes.
export const SHOWER_ORIGIN_Y=FLOOR_SCENE_ORIGIN_Y+.001;
export function showerFloorHeight(s,x,z,floorLevelMm=0) {
 if(x<s.x||x>s.x+s.widthM||z<s.z||z>s.z+s.depthM)return null;
 if(!Number.isFinite(floorLevelMm))return null;
 return (s.floorPlacement===REPLACE_ROOM_FLOOR?FLOOR_SCENE_ORIGIN_Y:SHOWER_ORIGIN_Y)+(floorLevelMm+showerSection(s).lowMm)/1000+(z-s.z)*s.slopePercent/100;
}
export function showerGlassWall(s) {
 return {x1:s.x+s.widthM,z1:s.z,x2:s.x+s.widthM,z2:s.z+s.depthM,thickness:.008};
}
export function validateShowerAssemblies(items=[]) {
 if(!Array.isArray(items)||items.length>50)throw Error('Некорректный список душевых.');
 const ids=new Set();return items.map(s=>{
  if(!s||typeof s.id!=='string'||!s.id||ids.has(s.id)||typeof s.surfaceId!=='string'||typeof s.name!=='string'||s.name.length>160)throw Error('Некорректная душевая.');ids.add(s.id);
  for(const key of ['x','z'])if(!Number.isFinite(s[key])||Math.abs(s[key])>100)throw Error('Некорректное положение душевой.');
  for(const key of ['widthM','depthM'])if(!Number.isFinite(s[key])||s[key]<.3||s[key]>5)throw Error('Размер душевой: 0,3–5 м.');
  if(!Number.isFinite(s.slopePercent)||s.slopePercent< -10||s.slopePercent>10)throw Error('Уклон вне диапазона модели.');
  for(const [key] of SHOWER_LAYERS)if(!Number.isFinite(s[key])||s[key]<0||s[key]>300)throw Error('Некорректная толщина слоя.');
  if(!Number.isFinite(s.drainDepthMm)||s.drainDepthMm<=0||s.drainDepthMm>300)throw Error('Некорректная глубина корпуса трапа.');
  if(typeof s.routeId!=='string'||typeof s.source!=='string'||s.source.length>500)throw Error('Некорректная связь или источник душевой.');
  if(s.floorPlacement!==undefined&&!['above-floor',REPLACE_ROOM_FLOOR].includes(s.floorPlacement))throw Error('Неизвестный способ размещения душевой в полу.');
  if(s.drainDesign!==undefined && (!s.drainDesign || !Number.isFinite(s.drainDesign.minSlopePercent) || s.drainDesign.minSlopePercent<=0 || s.drainDesign.minSlopePercent>100 || typeof s.drainDesign.source!=='string' || !s.drainDesign.source.trim() || s.drainDesign.source.length>500))throw Error('Для проектного минимального уклона нужны положительное значение до 100 % и источник. Это предел модели, не норматив.');
  return {...structuredClone(s),...(s.wetNode!==undefined?{wetNode:validateWetNode(s.wetNode)}:{}),...(s.drainEnvelope!==undefined?{drainEnvelope:validateDrainEnvelope(s.drainEnvelope)}:{})};
 });
}
export function showerSection(s,floorLevelMm=0) {
 const riseMm=s.depthM*s.slopePercent*10;
 const drainRiseMm=[s.wetNode?.drain?.lengthMm,s.wetNode?.drain?.widthMm,s.wetNode?.drain?.flangeMm].every(v=>Number.isFinite(v)) ? .035*s.slopePercent*10 : 0;
 let bottom=0;
 const layers=SHOWER_LAYERS.map(([key,name])=>{const start=bottom;bottom+=s[key];return {key,name,bottomMm:start,topMm:bottom,riseMm:key==='baseMm'?0:riseMm,areaM2:s.widthM*s.depthM,volumeM3:s.widthM*s.depthM*(s[key]+(key==='screedMm'?riseMm/2:0))/1000};});
 return {layers,riseMm,lowMm:bottom,highMm:bottom+riseMm,drainRiseMm,floorLevelMm,outlet:[s.x+s.widthM/2,Number.isFinite(floorLevelMm)?FLOOR_SCENE_ORIGIN_Y+(floorLevelMm+bottom+drainRiseMm-s.drainDepthMm)/1000:NaN,s.z+.035]};
}
export function showerChecks(s,plan) {
 const placement=showerFloorReference(s,plan.surfaceFinishes),section=showerSection(s,placement.referenceMm),room=plan.floorSurfaces?.find(r=>r.surfaceId===s.surfaceId),issues=[];
 if(!placement.valid)issues.push('Основание душевой не определено: сначала задайте состав пола комнаты.');
 if(placement.replacement&&!placement.explicit)issues.push('Общее основание вычислено из толщины пола, не подтверждено обмером.');
 if(!showerWithinRoom(s,room))issues.push('Контур душевой выходит за выбранное помещение.');
 if(s.slopePercent<=0)issues.push(s.slopePercent<0?'Обратный уклон: вода направляется от трапа.':'Нет уклона к трапу.');
 if(s.screedMm+section.riseMm<0)issues.push('Уклон создаёт отрицательную толщину стяжки.');
 if(section.lowMm+section.drainRiseMm<s.drainDepthMm)issues.push('Корпус трапа не помещается в заданную высоту конструкции.');
 if(!s.waterproofMm)issues.push('Слой гидроизоляции не задан.');
 if(!s.source)issues.push('Нет источника характеристик системы. Толщины — проектные данные, не норматив.');
 const route=plan.routes?.find(r=>r.id===s.routeId);
 if(!route||route.kind!=='pipe-sewer')issues.push('Слив не связан с канализационной трассой.');
 else {
  if(Math.hypot(...route.points[0].map((v,i)=>v-section.outlet[i]))>1e-6)issues.push('Начало канализации не совпадает с выпуском трапа.');
  for(let i=1;i<route.points.length;i++){const a=route.points[i-1],b=route.points[i],horizontal=Math.hypot(b[0]-a[0],b[2]-a[2]);if(horizontal>.001&&a[1]<=b[1]){issues.push('На канализации есть горизонтальный участок без падения или с обратным уклоном.');break;}}
  if(s.drainDesign && route.points.slice(1).some((b,i)=>{const a=route.points[i],h=Math.hypot(b[0]-a[0],b[2]-a[2]);return h>1e-7&&(a[1]-b[1])/h*100+1e-7<s.drainDesign.minSlopePercent;}))issues.push('Уклон трубы ниже введённого проектного минимума '+s.drainDesign.minSlopePercent+' %. Источник: '+s.drainDesign.source);
 }
 const connection=showerDrainConnection(s,route,section.outlet);
 if(connection.status==='error' && !issues.includes(connection.message))issues.push(connection.message);
 const wetNode=showerWetNodeReport(s,plan);
 if(s.wetNode)issues.push(...wetNode.errors,...wetNode.unknown);
 const envelope=drainEnvelopeReport(s,plan,section.outlet);
 if(s.drainEnvelope)issues.push(...envelope.errors,...envelope.unknown);
 return {section,issues,route,connection,placement,wetNode,envelope};
}
