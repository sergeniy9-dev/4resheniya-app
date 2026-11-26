import {floorConstructionReport} from './floorConstruction.js';
import {floorMixQuantity,validateFloorMix} from './floorProducts.js';

// Aggregate before rounding bags; never add these to geometric layer mass.
export function floorMixPurchase(project) {
  const groups=new Map(),warnings=[];
  for(const room of floorConstructionReport(project)){
    if(room.error){warnings.push(`${room.name}: ${room.error}`);continue;}
    for(const layer of room.rows){
      if(!layer.dryMix){if(['screed','leveling'].includes(layer.role))warnings.push(`${room.name} · ${layer.material}: расход сухой смеси не задан.`);continue;}
      try{
        const p=validateFloorMix(layer.dryMix),q=floorMixQuantity(p,room.areaM2,layer.thicknessMm);
        const key=JSON.stringify([p.id,p.name,p.source,p.kgM2Mm,p.bagKg,p.minThicknessMm,p.maxThicknessMm,p.checkedAt]);
        const group=groups.get(key)||{product:p,dryKg:0,requiredKg:0,areaM2:0,volumeM3:0,rooms:[]};
        group.dryKg+=q.dryKg;group.requiredKg+=q.requiredKg;group.areaM2+=room.areaM2;group.volumeM3+=layer.volumeM3;
        group.rooms.push({surfaceId:room.surfaceId,name:room.name,layerId:layer.id,areaM2:room.areaM2,thicknessMm:layer.thicknessMm,reservePercent:p.reservePercent,...q});groups.set(key,group);
      }catch(error){warnings.push(`${room.name}: ${error.message}`);}
    }
  }
  for(const s of project.finishes?.showerAssemblies||[])warnings.push(`${s.name}: локальная сборка душевой считается отдельно; закупка её стяжки здесь не определена.`);
  return {items:[...groups.values()].map(g=>{const bags=Math.ceil(g.requiredKg/g.product.bagKg-1e-10),purchasedKg=bags*g.product.bagKg;return {...g,bags,purchasedKg,remainderKg:purchasedKg-g.requiredKg};}),warnings,incomplete:warnings.length>0};
}
