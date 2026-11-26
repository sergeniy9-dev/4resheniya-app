import {constructionSection, validateFloorConstruction} from './constructionLayers.js';
import {floorSurfaces, validateSurfaceFinishes} from './surfaceCommands.js';
import {floorLevels,floorElevationConsequences,validateRoomFloorElevations} from './floorElevation.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {floorDoorways} from './floorDoorways.js';
import {REPLACE_ROOM_FLOOR} from './showerPlacement.js';

export function setFloorConstruction(project,surfaceId,value) {
  if(!floorSurfaces(project).some(r=>r.surfaceId===surfaceId)) throw Error('Помещение не найдено.');
  const existing=project.surfaceFinishes?.find(f=>f.surfaceId===surfaceId) || {surfaceId,covering:'concrete'};
  const item={...existing};
  if(value===null) delete item.construction;
  else {
    item.construction=validateFloorConstruction(value);
    validateRoomFloorElevations([item],project.geometry.height);
  }
  if(!item.construction?.layers?.length&&(project.finishes?.showerAssemblies||[]).some(s=>s.surfaceId===surfaceId&&s.floorPlacement===REPLACE_ROOM_FLOOR))throw Error('Душевая заменяет участок этого пола. Сначала переведите её в режим над полом или удалите; основание нельзя убрать неявно.');
  return {...project,surfaceFinishes:validateSurfaceFinishes([...(project.surfaceFinishes||[]).filter(f=>f.surfaceId!==surfaceId),item])};
}
export function floorConstructionReport(project) {
  const rooms=floorSurfaces(project);
  return (project.surfaceFinishes||[]).filter(f=>f.construction).map(f=>{
    const room=rooms.find(r=>r.surfaceId===f.surfaceId);
    if(!room) return {surfaceId:f.surfaceId,name:f.surfaceId,error:'Привязка к помещению устарела; объёмы не рассчитаны.',rows:[]};
    const regions=roomFloorRegions(room,project.finishes?.showerAssemblies,f.construction);
    if(regions.errors.length)return {surfaceId:f.surfaceId,name:room.name,error:regions.errors.join(' '),rows:[]};
    const doorwayAreaM2=f.construction.includeDoorways?floorDoorways({...project.geometry,floorSurfaces:rooms}).reduce((sum,j)=>sum+j.sides.filter(s=>s.room.surfaceId===room.surfaceId).length*j.areaM2/2,0):0;
    const areaM2=regions.areaM2+doorwayAreaM2;
    const section=constructionSection(f.construction.layers,areaM2);
    const levels=floorLevels(f.construction),consequences=floorElevationConsequences(project,room,f.construction,rooms);
    return {...section,levels,consequences,surfaceId:f.surfaceId,name:room.name,areaM2,roomAreaM2:regions.areaM2,doorwayAreaM2,grossAreaM2:room.area,excludedAreaM2:regions.excludedAreaM2,note:f.construction.note,
      warnings:[...(!section.rows.length?['Слои не заданы.']:[]),...(section.massKg===null?['Масса не определена: задайте плотности всех слоёв.']:[]),
        ...(levels.explicit&&!levels.source?['Источник отметки основания не указан; это эскиз, не подтверждённый обмер.']:[]),
        ...(consequences.equipment.some(e=>e.bottomOffsetMm<-.001)?['Низ части оборудования находится ниже чистого пола. Размещение требует проверки; предметы не перемещены.']:[]),
        ...(!section.rows.some(l=>l.role==='finish')?['Чистовое покрытие не включено в слои.']:[]),
        ...(regions.excludedAreaM2?[`Участок душевой ${regions.excludedAreaM2.toFixed(3)} м² исключён из каждого слоя комнаты и учтён отдельно.`]:[]),
        'Эскизный состав. Несущая способность, технология, уклоны и совместимость не проверены. Объёмы брутто, без вычета труб и отверстий.']};
  });
}
