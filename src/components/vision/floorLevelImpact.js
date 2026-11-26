import {floorSurfaces} from './surfaceCommands.js';
import {floorLevels} from './floorElevation.js';
import {constructionSection} from './constructionLayers.js';
import {floorBindingContext,previewFloorRouteBinding} from './floorRouteBinding.js';
import {installationSectionIndex} from './routeInstallation.js';

// Derived contract: no second source of saved levels or mounting records.
export function floorDatumContract(project,surfaceId) {
  const construction=project.surfaceFinishes?.find(f=>f.surfaceId===surfaceId)?.construction;
  const levels=floorLevels(construction);
  const rows=construction?.layers?.length&&Number.isFinite(levels.finishedMm)?
    constructionSection(construction.layers,0,levels.finishedMm).rows:[];
  const screeds=rows.filter(l=>l.role==='screed');
  return {...levels,roughTopMm:screeds.length===1?screeds[0].topMm:null,rows,
    roughMessage:screeds.length>1?'Несколько стяжек: верх чернового слоя неоднозначен.':!screeds.length?'Черновой слой не задан.':''};
}

export function floorLevelImpact(before,after,surfaceIds) {
  const rooms=floorSurfaces(after),ids=new Set(surfaceIds),bindings=[];
  const levels=rooms.filter(r=>ids.has(r.surfaceId)).map(room=>({room,
    before:floorDatumContract(before,room.surfaceId),after:floorDatumContract(after,room.surfaceId)}));
  for(const route of before.routes||[])for(const [sectionIndex,section] of (route.installationSections||[]).entries()) {
    const binding=section.floorBinding;
    if(!binding||!ids.has(binding.surfaceId))continue;
    const nextRoute=after.routes.find(r=>r.id===route.id),index=installationSectionIndex(route,section);
    const nextIndex=nextRoute?installationSectionIndex(nextRoute,section):-1;
    const oldContext=floorBindingContext(before,route,binding.surfaceId);
    const nextContext=nextRoute?floorBindingContext(after,nextRoute,binding.surfaceId):{};
    const hostChanged=oldContext.hostSignature!==nextContext.hostSignature;
    const previous=index>=0?previewFloorRouteBinding(before,route.id,index,binding):null;
    const preview=nextIndex>=0?previewFloorRouteBinding(after,route.id,nextIndex,binding):null;
    const wasCurrent=previous?.canApply&&previous.hostSignature===binding.hostSignature;
    const canRefresh=!!(hostChanged&&wasCurrent&&preview?.canApply&&index===nextIndex);
    const status=nextIndex<0||!wasCurrent?'stale':!hostChanged?'unchanged':preview?.status==='conflict'?'conflict':preview?.status==='incomplete'?'incomplete':'fits';
    bindings.push({key:`${route.id}:${sectionIndex}`,routeId:route.id,name:route.name||route.id,index:nextIndex,sectionIndex,
      surfaceId:binding.surfaceId,layerId:binding.layerId,hostChanged,status,canRefresh,preview,
      previousLayer:previous?.layer||oldContext.rows?.find(l=>l.id===binding.layerId),
      message:status==='stale'?'Прежняя привязка уже устарела. Обновление не назначено автоматически.':
        status==='conflict'?'Габарит с резервом не помещается после изменения пола. Трасса не перемещена.':
        status==='incomplete'?'Для проверки нового состава не хватает данных.':
        status==='fits'?'Габарит остаётся в том же слое. Можно явно обновить снимок привязки без перемещения.':
        'Состав и отметки этой привязки не меняются.'});
  }
  return {levels,bindings,refreshable:bindings.filter(b=>b.canRefresh).length,
    affectedRouteIds:[...new Set(bindings.filter(b=>b.hostChanged).map(b=>b.routeId))]};
}

// Apply only existing snapshots that were current before and still geometrically
// fit afterwards. Never revive an old/stale record, move a point, or accept work.
export function applyFloorLevelImpact(before,after,surfaceIds,{refreshBindings=false}={}) {
  if(typeof refreshBindings!=='boolean')throw Error('Проверьте подтверждение обновления привязок.');
  const impact=floorLevelImpact(before,after,surfaceIds);
  if(!impact.affectedRouteIds.length)return after;
  return {...after,routes:after.routes.map(route=>{
    if(!impact.affectedRouteIds.includes(route.id))return route;
    const changes=impact.bindings.filter(b=>b.routeId===route.id&&b.canRefresh);
    const installationSections=(route.installationSections||[]).map((section,i)=>{
      const change=changes.find(b=>b.sectionIndex===i);
      if(!refreshBindings||!change)return section;
      const depth=change.preview.levels.finishedMm-(section.start[1]+section.end[1])*500;
      return {...section,floorBinding:change.preview.binding,depthMm:depth>=0&&depth<=2000?depth:null};
    });
    return {...route,installationSections,...(['ready','accepted'].includes(route.hiddenWorkStatus)?{hiddenWorkStatus:'planned'}:{})};
  })};
}
