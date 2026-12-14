import {editEquipment,previewEquipmentEdit} from './equipmentModel.js';

export function previewPlacement(project,id,patch,ids=[]) {
  if(ids.length<2 || !ids.includes(id)) return previewEquipmentEdit(project,id,patch);
  const selected=new Set(ids);
  const members=project.equipment.filter(item=>selected.has(item.id));
  const anchor=members.find(item=>item.id===id);
  if(!anchor || members.length!==selected.size || Object.keys(patch).some(k=>k!=='position') ||
    !Array.isArray(patch.position)||patch.position.length!==3||!patch.position.every(Number.isFinite))
    return {valid:false,project,item:anchor,message:'Уточните состав и смещение выбранных предметов.'};
  const delta=patch.position.map((v,i)=>v-anchor.position[i]);
  const shift=point=>point.map((v,i)=>v+delta[i]);
  const equipment=project.equipment.map(item=>selected.has(item.id)?{...item,position:shift(item.position)}:item);
  const item=equipment.find(e=>e.id===id);
  let next={...project,equipment};
  let active;
  try {
    // All neighbours occupy their final positions. Restore only the moving
    // item's source pose so editEquipment can identify legacy endpoints.
    for(const member of members){
      active=member;
      const source={...next,equipment:next.equipment.map(e=>e.id===member.id?member:e)};
      next=editEquipment(source,member.id,{position:shift(member.position)});
    }
    const devices=new Set((project.devices||[]).filter(d=>selected.has(d.equipmentId)).map(d=>d.id));
    const routes=next.routes.map((route,i)=>{
      const original=project.routes[i];
      if(!(selected.has(route.sourcePort?.equipmentId)||devices.has(route.sourceId)) ||
         !(selected.has(route.destinationPort?.equipmentId)||devices.has(route.destinationId)))return route;
      const translated={...route,points:route.points.map((pt,j)=>j===0||j===route.points.length-1?pt:shift(original.points[j]))};
      if(original.installationSections)translated.installationSections=original.installationSections.map(section=>({
        ...section,start:shift(section.start),end:shift(section.end),
      }));
      return translated;
    });
    return {valid:true,project:{...next,routes},item,ids,message:'Предметов в переносе — '+members.length+'. Проверьте внешние подводки и уклоны.'};
  } catch(error) {
    return {valid:false,item,ids,project:{...project,equipment},message:active.name+' — '+error.message};
  }
}
