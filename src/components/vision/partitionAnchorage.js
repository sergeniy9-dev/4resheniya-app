export function validateAnchorage(value) {
  if(!value || !Number.isFinite(value.stockLengthMm)||value.stockLengthMm<500||value.stockLengthMm>6000 ||
    !Number.isFinite(value.stepMm)||value.stepMm<100||value.stepMm>1000 ||
    !Number.isFinite(value.endMm)||value.endMm<10||value.endMm>200 ||
    !['fastener','source','floorBase','ceilingBase'].every(k=>typeof value[k]==='string'&&value[k].trim()&&value[k].length<=500)) {
    throw Error('Задайте основание, крепёж и источник; шаг 100–1000 мм, отступ 10–200 мм, длина ПН 500–6000 мм.');
  }
  return {...value};
}
// Floor/ceiling PN only. Door jambs and side-wall fixing are separate nodes.
export function partitionAnchorage(wall,height,openings=[]) {
  if(!wall.frameAssembly?.anchorage)return {status:'unknown',pieces:[],anchors:[],quantity:null,warnings:['Крепления ПН к основанию не заданы.']};
  const config=validateAnchorage(wall.frameAssembly.anchorage),L=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1)*1000;
  const pieces=[],anchors=[],floor=[];let cursor=0;
  for(const door of openings.filter(o=>o.wallId===wall.id&&o.type==='door').sort((a,b)=>a.position-b.position)) {
    if(door.position*1000>cursor)floor.push([cursor,door.position*1000]);cursor=(door.position+door.width)*1000;
  }
  if(cursor<L)floor.push([cursor,L]);
  for(const [base,spans] of [['floor',floor],['ceiling',[[0,L]]]])for(const [from,to] of spans){
    const count=Math.ceil((to-from)/config.stockLengthMm),pieceLength=(to-from)/count;
    if(pieceLength<=2*config.endMm) return {status:'incomplete',pieces:[],anchors:[],quantity:null,warnings:['ПН слишком короток для заданного отступа креплений. Измените узел.']};
    for(let i=0;i<count;i++){
      const start=from+i*pieceLength,end=start+pieceLength,id=`${base}:${from}:${i}`;
      pieces.push({id,base,fromMm:start,toMm:end,y:base==='floor'?0:height});
      const n=Math.max(3,Math.ceil((pieceLength-2*config.endMm)/config.stepMm)+1);
      for(let j=0;j<n;j++)anchors.push({id:`${id}:${j}`,pieceId:id,base,point:[0,base==='floor'?.002:height-.002,(start+config.endMm+j*(pieceLength-2*config.endMm)/(n-1)-L/2)/1000]});
    }
  }
  return {status:'positions',config,pieces,anchors,quantity:anchors.length,tapeLengthM:pieces.reduce((s,p)=>s+(p.toMm-p.fromMm)/1000,0),warnings:['Только позиции креплений ПН к полу/перекрытию. Несущая способность крепежа, основания, краевые расстояния и боковые примыкания не проверены.']};
}
