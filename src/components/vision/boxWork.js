export function validateBoxWork(rows=[]) {
  if(!Array.isArray(rows)||rows.length>100) throw Error('До 100 позиций подрозетников на грань.');
  return rows.map(r=>{
    if(!r||typeof r.name!=='string'||!r.name.trim()||r.name.length>100||!Number.isInteger(r.count)||r.count<1||r.count>1000) throw Error('Проверьте название и количество подрозетников.');
    for(const k of ['holeDiameterMm','holeDepthMm','boxDiameterMm','boxDepthMm']) if(!Number.isFinite(r[k])||r[k]<=0||r[k]>1000) throw Error('Размеры отверстия и корпуса: больше 0, до 1000 мм.');
    if(r.boxDiameterMm>r.holeDiameterMm||r.boxDepthMm>r.holeDepthMm) throw Error('Корпус не помещается в отверстие.');
    return {...r};
  });
}
