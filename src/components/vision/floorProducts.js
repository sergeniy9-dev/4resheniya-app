// Manufacturer consumption is dry mix, NOT hardened-floor density or approval.
export const FLOOR_PRODUCTS = [{
  id:'knauf-titalin-20', name:'КНАУФ-Титалин · 20 кг', kgM2Mm:1.5, bagKg:20,
  minThicknessMm:5, maxThicknessMm:100, checkedAt:'2026-10-05',
  source:'https://www.knauf.ru/catalog/sukhie-stroitelnye-smesi-i-gotovye-sostavy/nalivnoy-pol-i-rovniteli/knauf-titalin/',
}];
export function validateFloorMix(value) {
  if(!value || typeof value.id!=='string' || !value.id || value.id.length>120 ||
    typeof value.name!=='string' || !value.name.trim() || value.name.length>200 ||
    typeof value.source!=='string' || !value.source.trim() || value.source.length>500 ||
    typeof value.checkedAt!=='string' || value.checkedAt.length>40)throw Error('Для смеси нужны название, идентификатор и источник расхода.');
  for(const [key,min,max] of [['kgM2Mm',.001,50],['bagKg',.1,2000],['minThicknessMm',.01,500],['maxThicknessMm',.01,500],['reservePercent',0,100]]){
    if(!Number.isFinite(value[key]) || value[key]<min || value[key]>max)throw Error('Проверьте расход смеси, фасовку, толщины и запас.');
  }
  if(value.minThicknessMm>value.maxThicknessMm)throw Error('Минимальная толщина смеси больше максимальной.');
  return Object.fromEntries(['id','name','source','checkedAt','kgM2Mm','bagKg','minThicknessMm','maxThicknessMm','reservePercent'].map(key=>[key,value[key]]));
}
export function floorMixQuantity(mix,areaM2,thicknessMm) {
  const p=validateFloorMix(mix);
  if(!Number.isFinite(areaM2)||areaM2<0||!Number.isFinite(thicknessMm)||thicknessMm<p.minThicknessMm-1e-7||thicknessMm>p.maxThicknessMm+1e-7)throw Error(`«${p.name}»: слой должен быть ${p.minThicknessMm}–${p.maxThicknessMm} мм по указанному источнику. Это не проверка всей конструкции.`);
  const dryKg=areaM2*thicknessMm*p.kgM2Mm,requiredKg=dryKg*(1+p.reservePercent/100);
  return {dryKg,requiredKg};
}
