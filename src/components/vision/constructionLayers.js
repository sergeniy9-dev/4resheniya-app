import {validateFloorMix,floorMixQuantity} from './floorProducts.js';
// Millimetres along the construction normal; quantities are gross, not net of services.
export const LAYER_ROLES = {
  insulation: 'Изоляция', screed: 'Стяжка', leveling: 'Выравнивание',
  waterproofing: 'Гидроизоляция', adhesive: 'Клей', underlay: 'Подложка',
  finish: 'Покрытие', preparation: 'Подготовка', other: 'Другой слой',
};
export function validateFloorConstruction(value) {
  if (!value || value.reference !== 'finished-floor' || typeof value.note !== 'string' || value.note.length>1000) throw Error('Некорректная конструкция пола.');
  const layers=validateConstructionLayers(value.layers);
  let datum;
  if(value.datum!==undefined){
    const d=value.datum;
    if(!d||d.mode!=='base-fixed'||!Number.isFinite(d.baseMm)||Math.abs(d.baseMm)>10000||typeof d.source!=='string'||d.source.length>500||!layers.length)throw Error('Проверьте отметку основания, источник и слои пола.');
    datum={mode:'base-fixed',baseMm:d.baseMm,source:d.source};
  }
  if(value.includeDoorways!==undefined&&typeof value.includeDoorways!=='boolean')throw Error('Некорректный учёт дверных проходов.');
  return {reference:'finished-floor',note:value.note,layers,...(datum?{datum}:{}),...(value.includeDoorways!==undefined?{includeDoorways:value.includeDoorways}:{})};
}
export function validateConstructionLayers(value) {
  if (!Array.isArray(value) || value.length > 30) throw Error('Допустимо до 30 слоёв конструкции.');
  const ids = new Set();
  return value.map(layer => {
    if (!layer || typeof layer.id !== 'string' || !layer.id || layer.id.length > 120 || ids.has(layer.id) ||
      !Object.hasOwn(LAYER_ROLES, layer.role) || typeof layer.material !== 'string' || !layer.material.trim() || layer.material.length > 200 ||
      !Number.isFinite(layer.thicknessMm) || layer.thicknessMm <= 0 || layer.thicknessMm > 500 ||
      (layer.densityKgM3 != null && (!Number.isFinite(layer.densityKgM3) || layer.densityKgM3 <= 0 || layer.densityKgM3 > 10000)) ||
      (layer.source !== undefined && (typeof layer.source !== 'string' || layer.source.length > 500))) throw Error('Проверьте материал, толщину, плотность и идентификаторы слоёв.');
    ids.add(layer.id);
    if(layer.dryMix!==undefined){
      const mix=validateFloorMix(layer.dryMix);
      if(!['screed','leveling'].includes(layer.role)||layer.material!==mix.name||layer.source!==mix.source)throw Error('Спецификация сухой смеси не соответствует материалу, источнику или роли слоя.');
      floorMixQuantity(mix,0,layer.thicknessMm);
    }
    return {id:layer.id,role:layer.role,material:layer.material.trim(),thicknessMm:layer.thicknessMm,
      densityKgM3:layer.densityKgM3 ?? null,source:layer.source ?? '',...(layer.dryMix!==undefined?{dryMix:validateFloorMix(layer.dryMix)}:{})};
  });
}
export function constructionSection(layers, areaM2 = 0, topMm = 0) {
  if (!Number.isFinite(areaM2) || areaM2 < 0 || !Number.isFinite(topMm)) throw Error('Некорректная площадь или отметка конструкции.');
  const valid = validateConstructionLayers(layers);
  const thicknessMm = valid.reduce((sum,l) => sum+l.thicknessMm,0);
  let bottomMm = topMm-thicknessMm;
  const rows = valid.map(layer => {
    const lowMm=bottomMm; bottomMm+=layer.thicknessMm;
    const volumeM3=areaM2*layer.thicknessMm/1000;
    return {...layer,bottomMm:lowMm,topMm:bottomMm,volumeM3,
      massKg:layer.densityKgM3===null?null:volumeM3*layer.densityKgM3};
  });
  const massKnown=rows.length>0 && rows.every(l=>l.massKg!==null);
  return {rows,thicknessMm,bottomMm:topMm-thicknessMm,topMm,
    massKg:massKnown?rows.reduce((sum,l)=>sum+l.massKg,0):null};
}
// A local vertical envelope check, not routing/structural/code approval.
export function envelopeInSection(section, axisMm, outerDiameterMm) {
  if (!Number.isFinite(axisMm) || !Number.isFinite(outerDiameterMm) || outerDiameterMm<=0) return {status:'unknown',message:'Нужны отметка оси и наружный диаметр с оболочкой.'};
  const bottomMm=axisMm-outerDiameterMm/2,topMm=axisMm+outerDiameterMm/2;
  if(bottomMm<section.bottomMm-1e-6) return {status:'conflict',bottomMm,topMm,message:'Оболочка выходит ниже конструкции пола, в область основания. Допустимость вмешательства не подтверждена.'};
  if(topMm>section.topMm+1e-6) return {status:'conflict',bottomMm,topMm,message:'Оболочка выходит выше чистого пола.'};
  const layer=section.rows.find(l=>bottomMm>=l.bottomMm-1e-6 && topMm<=l.topMm+1e-6);
  return layer ? {status:'contained',bottomMm,topMm,layerId:layer.id,coverMm:layer.topMm-topMm,
    message:`В границах слоя «${layer.material}». До его верха ${Number((layer.topMm-topMm).toFixed(2))} мм. Требуемый защитный слой и совместимость не проверены.`}
    : {status:'conflict',bottomMm,topMm,message:'Оболочка пересекает границы слоёв. Требуется отдельное монтажное решение.'};
}
