import {partitionSheathing} from './partitionSheathing.js';
export const UA_SCREW_SOURCE='https://www.knauf.ru/catalog/krepyezhnye-izdeliya/shurupy/knauf-shurup-profi-tb/';
export function validateUaScrews(v){
  if(!v||v.product!=='TB25'||!Number.isFinite(v.stepMm)||v.stepMm<50||v.stepMm>250||!Number.isFinite(v.edgeMm)||v.edgeMm<15||v.edgeMm>20||typeof v.source!=='string'||!v.source.trim()||v.source.length>500)throw Error('Крепёж UA: TB25, шаг 50–250 мм, отступ 15–20 мм и документ узла обязательны.');
  return {...v};
}
// Independent jamb fastening only. Does not complete the remaining board fastening.
export function uaSheathingScrews(wall,height,openings,nodes,cut=partitionSheathing(wall,height,openings)){
  const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
  return nodes.map(n=>{
    const config=n.sheathingFixing&&validateUaScrews(n.sheathingFixing);
    const result={openingId:n.openingId,config,source:UA_SCREW_SOURCE,positions:[],quantity:null,warnings:['Только крепление листа к двум UA-стойкам. Остальная обшивка, несущая способность и применимость системы не подтверждены. Отступ и шаг — заданные параметры узла.']};
    if(!config||!n.quantity||cut?.status!=='geometry')return result;
    const door=openings.find(o=>o.id===n.openingId&&o.wallId===wall.id),edge=config.edgeMm/1000;
    const columns=[door.position-edge,door.position+door.width+edge];
    for(const side of [-1,1])for(const [j,z] of columns.entries()){
      const intervals=cut.pieces.filter(p=>p.side===side&&z>=p.fromMm/1000&&z<=p.toMm/1000).map(p=>({bottom:p.bottomMm/1000,top:p.topMm/1000,panelId:p.panelId}));
      for(const span of intervals){const from=span.bottom+edge,to=span.top-edge;if(to<from){result.warnings.push('Недостаточно места для крепления.');return result;}
        const count=Math.max(1,Math.ceil((to-from)*1000/config.stepMm));
        for(let row=0;row<=count;row++)result.positions.push({id:`ua-screw:${n.openingId}:${side}:${j}:${span.panelId}:${row}`,side,panelId:span.panelId,point:[side*(wall.frameAssembly.profileMm/2+11.5)/1000,from+(to-from)*row/count,z-length/2]});
      }
    }
    result.quantity=result.positions.length;return result;
  });
}
