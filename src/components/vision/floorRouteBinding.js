import {floorSurfaces} from './surfaceCommands.js';
import {floorLevels} from './floorElevation.js';
import {constructionSection} from './constructionLayers.js';
import {pointInPolygon,polygonEdges} from './polygonGeometry.js';
import {segmentSeparation} from './routeCollisions.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {installationSectionIndex,setInstallationSection,validateInstallationSections} from './routeInstallation.js';
import {validateFloorRouteBinding} from './floorRouteBindingData.js';

const EPS=1e-7;
const flat=p=>[p.x??p[0],0,p.z??p[2]];
export const FLOOR_BINDING_LIMITS='Проверены прямой габарит и резерв в сохранённом слое, не технология монтажа. Фитинги, крепления, нагрузки, температурные деформации, совместимость и нормы не проверены. Объёмы пола остаются брутто: вычет трубы не добавлен.';
export function floorBindingContext(project,route,surfaceId) {
  const room=floorSurfaces(project).find(r=>r.surfaceId===surfaceId);
  const construction=project.surfaceFinishes?.find(f=>f.surfaceId===surfaceId)?.construction;
  if(!room||!construction?.layers?.length)return {room,rows:[],message:'Нужны существующее помещение и сохранённый состав пола.'};
  const levels=floorLevels(construction);
  if(!Number.isFinite(levels.baseMm)||!Number.isFinite(levels.finishedMm))return {room,rows:[],message:'Отметки основания и чистого пола не определены.'};
  const section=constructionSection(construction.layers,0,levels.finishedMm);
  const regions=roomFloorRegions(room,project.finishes?.showerAssemblies,construction);
  const hostSignature=JSON.stringify({contour:room.contour,construction,diameterMm:route.diameterMm??null,purpose:route.purpose??null,kind:route.kind,cuts:regions.cuts,errors:regions.errors});
  return {room,construction,levels,rows:section.rows,regions,hostSignature};
}
// A capsule in plan, conservatively using spherical end caps. Exact segment-to-
// boundary distances catch a concave notch even when both ends are in the room.
export function floorSegmentInside(contour,start,end,radiusM) {
  if(!pointInPolygon(start,contour)||!pointInPolygon(end,contour))return false;
  return polygonEdges(contour).every(([a,b])=>segmentSeparation(flat(start),flat(end),flat(a),flat(b)).distance+EPS>=radiusM);
}
export function previewFloorRouteBinding(project,routeId,index,options={}) {
  const route=project.routes.find(r=>r.id===routeId),errors=[],unknown=[];
  if(!route||!Number.isInteger(index)||!route.points[index+1])return {status:'incomplete',canApply:false,errors:[],unknown:['Выберите существующий участок трассы.']};
  const start=[...route.points[index]],end=[...route.points[index+1]],context=floorBindingContext(project,route,options.surfaceId);
  const {room,rows,levels,regions,hostSignature}=context;
  if(context.message)unknown.push(context.message);
  if(!Number.isFinite(options.outerDiameterMm)||options.outerDiameterMm<=0||options.outerDiameterMm>2000)unknown.push('Задайте наружный габарит трубы/кабеля вместе с защитой. Диаметр трассы не считается автоматически наружным.');
  if(!Number.isFinite(options.clearanceMm)||options.clearanceMm<0||options.clearanceMm>1000)unknown.push('Задайте резерв на сторону явно; 0 означает отсутствие резерва, не нормативный допуск.');
  if(typeof options.source!=='string'||!options.source.trim()||options.source.length>500)unknown.push('Укажите источник решения: изделие/документ либо явно «эскиз».');
  if(Math.hypot(...start.map((v,i)=>end[i]-v))<EPS)errors.push('Нулевой участок нельзя привязать.');
  const layer=rows.find(r=>r.id===options.layerId);
  if(rows.length&&!layer)unknown.push('Выберите существующий слой пола.');
  if(regions?.errors.length)errors.push(...regions.errors);
  const dimensionsKnown=Number.isFinite(options.outerDiameterMm)&&options.outerDiameterMm>0&&options.outerDiameterMm<=2000&&Number.isFinite(options.clearanceMm)&&options.clearanceMm>=0&&options.clearanceMm<=1000;
  let bottomMm,topMm,bottomGapMm,topGapMm,radiusM;
  if(dimensionsKnown) {
    const radiusMm=options.outerDiameterMm/2+options.clearanceMm;radiusM=radiusMm/1000;
    bottomMm=Math.min(start[1],end[1])*1000-radiusMm;topMm=Math.max(start[1],end[1])*1000+radiusMm;
    if(Number.isFinite(route.diameterMm)&&options.outerDiameterMm+EPS<route.diameterMm)errors.push('Наружный габарит меньше заданного диаметра трассы.');
    if(layer){bottomGapMm=bottomMm-layer.bottomMm;topGapMm=layer.topMm-topMm;if(bottomGapMm<-EPS||topGapMm<-EPS)errors.push('Габарит с резервом выходит за границы выбранного слоя. Координаты не перемещены.');}
    if(room&&!floorSegmentInside(room.contour,start,end,radiusM))errors.push('Габарит с резервом выходит из внутреннего контура комнаты или пересекает её границу.');
    for(const cut of regions?.cuts||[]){const contour=[{x:cut.x,z:cut.z},{x:cut.x+cut.widthM,z:cut.z},{x:cut.x+cut.widthM,z:cut.z+cut.depthM},{x:cut.x,z:cut.z+cut.depthM}];if(pointInPolygon(start,contour)||pointInPolygon(end,contour)||polygonEdges(contour).some(([a,b])=>segmentSeparation(flat(start),flat(end),flat(a),flat(b)).distance<radiusM+EPS))errors.push('Участок пересекает заменяющую пол душевую. Нужна отдельная привязка к её сборке.');}
    let comparisons=0;
    outer:for(const other of project.routes)if(other.id!==routeId)for(let j=0;j<other.points.length-1;j++){
      if(++comparisons>20000){unknown.push('Достигнут предел проверки соседних трасс.');break outer;}
      const section=other.installationSections?.find(s=>installationSectionIndex(other,s)===j);
      const diameter=section?.floorBinding?.outerDiameterMm??other.diameterMm??0;
      const distance=segmentSeparation(start,end,other.points[j],other.points[j+1]).distance;
      const otherRadius=diameter/2000+(section?.floorBinding?.clearanceMm||0)/1000;
      if(distance+EPS<radiusM+otherRadius)errors.push(`Габарит пересекает заданную ось/габарит соседней трассы «${other.name||other.id}».`);
    }
  }
  const status=errors.length?'conflict':unknown.length?'incomplete':'geometry-fit';
  const binding=status==='geometry-fit'?validateFloorRouteBinding({...options,hostSignature}):null;
  return {routeId,index,start,end,room,rows,regions,levels,layer,hostSignature,binding,radiusM,bottomMm,topMm,bottomGapMm,topGapMm,errors:[...new Set(errors)],unknown,status,canApply:status==='geometry-fit',lengthM:Math.hypot(...end.map((v,i)=>v-start[i])),limits:FLOOR_BINDING_LIMITS};
}
export function applyFloorRouteBinding(project,proposal) {
  if(!proposal?.canApply||!proposal.binding)throw Error('Сначала получите проверенный предпросмотр привязки.');
  const current=previewFloorRouteBinding(project,proposal.routeId,proposal.index,proposal.binding);
  if(!current.canApply||current.hostSignature!==proposal.hostSignature||JSON.stringify([current.start,current.end])!==JSON.stringify([proposal.start,proposal.end]))throw Error('Предпросмотр устарел или появились конфликты. Проверьте привязку заново.');
  const route=project.routes.find(r=>r.id===proposal.routeId);
  const previous=route.installationSections?.find(s=>installationSectionIndex(route,s)===proposal.index);
  const depth=current.levels.finishedMm-(current.start[1]+current.end[1])*500;
  const installationSections=setInstallationSection(route,proposal.index,{method:'floor',depthMm:depth<=2000?depth:null,widthMm:current.binding.outerDiameterMm,note:previous?.note||'',floorBinding:current.binding});
  const next={...route,installationSections,...(['accepted','ready'].includes(route.hiddenWorkStatus)?{hiddenWorkStatus:'planned'}:{})};
  return {...project,routes:project.routes.map(r=>r.id===route.id?next:r)};
}
export function removeFloorRouteBinding(project,routeId,index) {
  const route=project.routes.find(r=>r.id===routeId);if(!route)throw Error('Трасса не найдена.');
  const installationSections=validateInstallationSections((route.installationSections||[]).map((s,i)=>{if(i!==index)return s;const {floorBinding,...rest}=s;return rest;}));
  return {...project,routes:project.routes.map(r=>r.id===routeId?{...r,installationSections,...(['accepted','ready'].includes(r.hiddenWorkStatus)?{hiddenWorkStatus:'planned'}:{})}:r)};
}
export function floorRouteBindingReports(project,routeId=null) {
  const reports=[];
  for(const route of (project.routes||[]).filter(r=>!routeId||r.id===routeId))for(const [sectionIndex,section] of (route.installationSections||[]).entries())if(section.floorBinding){
    const index=installationSectionIndex(route,section),binding=section.floorBinding;
    if(index<0){reports.push({routeId:route.id,name:route.name,sectionIndex,index,status:'stale',binding,message:'Изменились точки участка. Привязка не перенесена на другую геометрию.'});continue;}
    const preview=previewFloorRouteBinding(project,route.id,index,binding);
    const stale=preview.hostSignature!==binding.hostSignature;
    reports.push({...preview,sectionIndex,name:route.name,status:stale?'stale':preview.status,binding,message:stale?'Изменились состав/отметки/контур или характеристики трассы. Нужна повторная привязка.':preview.status==='geometry-fit'?'Габарит в слое; технология и нормативная пригодность не подтверждены.':[...preview.errors,...preview.unknown].join(' ')});
  }
  return reports;
}
