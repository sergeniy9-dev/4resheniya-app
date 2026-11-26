import {validateConstructionLayers, constructionSection} from './constructionLayers.js';

// Layers run from local -X to +X, centred on the existing wall axis.
export function validateWallConstruction(value, thicknessM) {
  if (!value || value.reference !== 'wall-axis') throw Error('Нужна привязка слоёв к оси стены.');
  const layers=validateConstructionLayers(value.layers);
  if (!layers.length) throw Error('Добавьте хотя бы один слой стены.');
  const sum=layers.reduce((s,l)=>s+l.thicknessMm,0);
  if (Math.abs(sum-thicknessM*1000)>.01) throw Error('Сумма слоёв должна совпадать с толщиной стены. Измените толщину стены явно.');
  return {reference:'wall-axis',layers};
}
export function wallConstructionSection(wall, height, openings=[]) {
  const construction=validateWallConstruction(wall.construction,wall.thickness);
  const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
  const removed= openArea(openings.filter(o=>o.wallId===wall.id),height);
  const areaM2=Math.max(0,length*height-removed);
  return {...constructionSection(construction.layers,areaM2,wall.thickness*500),areaM2};
}
function openArea(openings,height) {
  return openings.reduce((s,o)=>s+o.width*Math.max(0,Math.min(height,o.sillHeight+o.height)-o.sillHeight),0);
}
export function wallConstructionReport(project) {
  return project.geometry.walls.filter(w=>w.construction).map(w=>({id:w.id,...wallConstructionSection(w,project.geometry.height,project.geometry.openings)}));
}
