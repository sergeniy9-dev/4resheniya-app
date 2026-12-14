import {polygonEdges,pointInPolygon} from './polygonGeometry.js';
import {segmentSeparation} from './routeCollisions.js';
import {constructionSection} from './constructionLayers.js';
import {floorLevels,FLOOR_SCENE_ORIGIN_Y} from './floorElevation.js';
import {showerFloorReference,showerWithinRoom} from './showerPlacement.js';

const KEYS=['baseMm','screedMm'];
export const sameDrainPoint=(a,b)=>a?.length===3&&b?.length===3&&a.every((v,i)=>Math.abs(v-b[i])<1e-7);
export const matchesDrainPrefix=(route,prefix)=>Array.isArray(prefix)&&prefix.every((p,i)=>sameDrainPoint(p,route?.points?.[i]));
export function emptyDrainEnvelope(){return {product:'',source:'',outerDiameterMm:null,protectionMm:null,clearanceMm:null,roomLayerId:'',showerLayerKey:'',prefix:null};}
export function validateDrainEnvelope(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Некорректное описание оболочки подводки.');
 const n=emptyDrainEnvelope();
 for(const key of ['product','source','roomLayerId','showerLayerKey']){if(typeof value[key]!=='string'||value[key].length>500)throw Error('Параметры подводки: текст до 500 символов.');n[key]=value[key];}
 if(n.showerLayerKey&&!KEYS.includes(n.showerLayerKey))throw Error('Для подводки поддержаны основание сборки и стяжка душевой.');
 for(const [key,min,max] of [['outerDiameterMm',.001,500],['protectionMm',0,100],['clearanceMm',0,100]]){const v=value[key];if(v!==null&&(!Number.isFinite(v)||v<min||v>max))throw Error('Наружный размер и зазоры должны быть известными числами либо null. Диапазоны — предел модели, не норматив.');n[key]=v;}
 if(value.prefix!==null){if(!Array.isArray(value.prefix)||value.prefix.length<2||value.prefix.length>3||value.prefix.some(p=>!Array.isArray(p)||p.length!==3||p.some(v=>!Number.isFinite(v)||Math.abs(v)>1000)))throw Error('Некорректная сохранённая граница подводки.');n.prefix=structuredClone(value.prefix);}
 return n;
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const flat=p=>[p.x,0,p.z];
const rectContains=(p,s,pad=0)=>p[0]>=s.x-pad-1e-8&&p[0]<=s.x+s.widthM+pad+1e-8&&p[2]>=s.z-pad-1e-8&&p[2]<=s.z+s.depthM+pad+1e-8;
// A conservative capsule check for orthogonal straight legs. It does not model
// sockets, bends, branch fittings or product compatibility at the drain body.
export function drainEnvelopeReport(s,plan,outlet,{candidateRoute,prefix:previewPrefix}={}){
 const n=s.drainEnvelope;
 const result={configured:!!n,status:'unverified',errors:[],unknown:[],warnings:['Геометрия прямых участков, не допуск монтажа. Раструбы, фитинги, соединение с корпусом трапа, крепления, нагрузки и герметичность не проверены.','Резерв места не вычитается из объёмов смесей. Оболочка не является разрешением на вмешательство в бетон.'],prefix:[],intervals:[],lengthM:null,pipeRadiusM:null,protectedRadiusM:null,reserveRadiusM:null};
 const finish=()=>{result.errors=[...new Set(result.errors)];result.unknown=[...new Set(result.unknown)];result.status=result.errors.length?'error':result.unknown.length?'unverified':'geometry-checked';return result;};
 if(!n){result.unknown.push('Наружная оболочка подводки в слоях не описана.');return result;}
 const {errors,unknown}=result,route=candidateRoute||plan.routes?.find(r=>r.id===s.routeId),room=plan.floorSurfaces?.find(r=>r.surfaceId===s.surfaceId),placement=showerFloorReference(s,plan.surfaceFinishes);
 if(!route||route.kind!=='pipe-sewer'){unknown.push('Не выбрана канализационная трасса.');return result;}
 const prefix=previewPrefix||n.prefix||route.points.slice(0,2);result.prefix=structuredClone(prefix);
 if(prefix.length<2){errors.push('У подводки нет ненулевого первого участка. Уточните сохранённую точку отвода.');return finish();}
 if(!previewPrefix&&!n.prefix)unknown.push('Граница подводки не подтверждена: показан первый сохранённый отрезок. Примените отдельный предпросмотр.');
 if(!matchesDrainPrefix(route,prefix)){errors.push('Подводка изменена после подтверждения. Обновите её описание и предпросмотр; старые количества не действуют.');result.prefix=[];return finish();}
 if(!sameDrainPoint(prefix[0],outlet))errors.push('Ось подводки не совпадает с вычисленным выпуском трапа.');
 if(!candidateRoute&&route.sourceShowerId!==s.id)unknown.push('Нет явной связи трубы с этой душевой.');
 if(route.purpose!=='wastewater')unknown.push('Назначение трубы не подтверждено как бытовая канализация.');
 if(!n.product.trim()||!n.source.trim())unknown.push('Не заданы изделие трубы и источник монтажных размеров/зазоров.');
 if(!placement.valid)unknown.push('Основание душевой неизвестно.');
 else if(!placement.explicit)unknown.push('Отметка основания душевой вычислена из слоёв, не задана явно.');
 const construction=plan.surfaceFinishes?.find(f=>f.surfaceId===s.surfaceId)?.construction,levels=floorLevels(construction);
 const roomLayer=construction?.layers?.find(l=>l.id===n.roomLayerId);
 if(!roomLayer)unknown.push('Выберите сохранённый слой пола комнаты для подводки.');
 if(!n.showerLayerKey)unknown.push('Выберите слой сборки душевой для подводки.');
 if(!room)unknown.push('Контур комнаты не найден.');
 else if(!showerWithinRoom(s,room))errors.push('Душевая выходит за контур комнаты; заложение в её сборке не подтверждено.');
 if([n.outerDiameterMm,n.protectionMm,n.clearanceMm].some(v=>v===null))unknown.push('Нужны наружный диаметр, толщина оболочки и проектный резерв. Ноль оболочки/резерва указывается явно.');
 if([n.outerDiameterMm,n.protectionMm,n.clearanceMm].some(v=>v===null)||!room||!placement.valid)return finish();
 const radius=n.outerDiameterMm/2000+n.protectionMm/1000,reserve=radius+n.clearanceMm/1000;
 result.pipeRadiusM=n.outerDiameterMm/2000;result.protectedRadiusM=radius;result.reserveRadiusM=reserve;
 const roomRow=roomLayer?constructionSection(construction.layers,0,levels.finishedMm).rows.find(l=>l.id===roomLayer.id):null;
 const showerLow=n.showerLayerKey==='screedMm'?s.baseMm:0,showerHigh=n.showerLayerKey==='screedMm'?s.baseMm+s.screedMm:s.baseMm;
 const edgeSegments=polygonEdges(room.contour).map(([a,b])=>[flat(a),flat(b)]);
 let length=0;
 for(let i=1;i<prefix.length;i++){
  const a=prefix[i-1],b=prefix[i],dx=b[0]-a[0],dz=b[2]-a[2];
  const segmentLength=Math.hypot(...b.map((v,k)=>v-a[k]));length+=segmentLength;if(segmentLength<1e-7)errors.push('Нулевой участок подводки.');
  if(Math.abs(dx)>1e-7&&Math.abs(dz)>1e-7){unknown.push('Диагональная подводка в плане пока не поддержана этой проверкой оболочки.');continue;}
  const axisA=[a[0],0,a[2]],axisB=[b[0],0,b[2]];
  if(!pointInPolygon({x:a[0],z:a[2]},room.contour)||!pointInPolygon({x:b[0],z:b[2]},room.contour)||edgeSegments.some(([u,v])=>segmentSeparation(axisA,axisB,u,v).distance<reserve-1e-7))errors.push('Оболочка с резервом выходит за внутреннюю границу комнаты. Проходка/соседнее помещение не подтверждены.');
  const cuts=[0,1];
  for(const [index,delta,low,high] of [[0,dx,s.x,s.x+s.widthM],[2,dz,s.z,s.z+s.depthM]])if(Math.abs(delta)>1e-9)for(const edge of [low-reserve,low+reserve,high-reserve,high+reserve]){const t=(edge-a[index])/delta;if(t>1e-8&&t<1-1e-8)cuts.push(t);}
  cuts.sort((u,v)=>u-v);const unique=cuts.filter((t,k)=>!k||t-cuts[k-1]>1e-8);
  for(let k=1;k<unique.length;k++){
   const p=mix(a,b,unique[k-1]),q=mix(a,b,unique[k]),middle=mix(p,q,.5);
   const hosts=[];
   if(rectContains(middle,s,reserve)&&n.showerLayerKey)hosts.push({zone:'shower',name:n.showerLayerKey==='screedMm'?'Стяжка душевой':'Основание сборки душевой',bounds:v=>{const rise=n.showerLayerKey==='screedMm'?Math.max(0,Math.min(s.depthM,v[2]-s.z))*s.slopePercent*10:0;return [placement.referenceMm+showerLow,placement.referenceMm+showerHigh+rise];},topRadius:radius*Math.hypot(1,s.slopePercent/100)*1000+n.clearanceMm});
   if(!rectContains(middle,s,-reserve)&&roomRow)hosts.push({zone:'room',name:roomRow.material,bounds:()=>[roomRow.bottomMm,roomRow.topMm],topRadius:reserve*1000});
   for(const host of hosts){
    const ends=[p,q].map(v=>{const axis=(v[1]-FLOOR_SCENE_ORIGIN_Y)*1000,[bottom,top]=host.bounds(v);return {axisMm:axis,bottomMm:bottom,topMm:top,bottomGapMm:axis-reserve*1000-bottom,topGapMm:top-axis-host.topRadius};});
    const conflict=ends.some(e=>e.bottomGapMm< -1e-6||e.topGapMm< -1e-6);
    result.intervals.push({a:p,b:q,zone:host.zone,name:host.name,ends,conflict});
    if(conflict)errors.push('Оболочка с резервом не помещается в выбранный слой «'+host.name+'». Ни труба, ни слои не перемещаются автоматически.');
   }
  }
 }
 let comparisons=0,collision=false,incomplete=false;
 for(const other of plan.routes||[]){
  if(other.id===route.id)continue;
  const otherRadius=Number.isFinite(other.diameterMm)?other.diameterMm/2000:0;
  for(let j=1;j<other.points.length;j++){
   for(let i=1;i<prefix.length;i++){
    if(++comparisons>40000){incomplete=true;break;}
    const a=prefix[i-1],b=prefix[i],c=other.points[j-1],d=other.points[j],r=reserve+otherRadius;
    if([0,1,2].some(k=>Math.min(a[k],b[k])-r>Math.max(c[k],d[k])||Math.max(a[k],b[k])+r<Math.min(c[k],d[k])))continue;
    if(segmentSeparation(a,b,c,d).distance<r-1e-7){collision=true;break;}
   }
   if(collision||incomplete)break;
  }
  if(collision||incomplete)break;
 }
 if(collision)errors.push('Оболочка с резервом пересекает другую трассу по доступным габаритам. Общий узел/фитинг не подтверждён.');
 if(incomplete)unknown.push('Проверка пересечений оболочки неполная: превышен предел 40 000 сравнений.');
 result.warnings.push('Размеры других трасс взяты из их эскизной модели; отсутствующие оболочки и нормативные расстояния не подтверждены.');
 finish();
 if(result.status==='geometry-checked')result.lengthM=length;
 return result;
}
