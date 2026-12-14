import {LAYER_ROLES} from './constructionLayers.js';
export const FLOOR_PRESENTATION_MODES=[['finish','Готовый пол'],['assembled','Разрез'],['exploded','Раскрыть слои'],['stages','Сборка']];
// Sequence comes from the actual project, not a universal installation recipe.
export function floorPresentation(section,{mode='assembled',layerId=''}={}) {
 const rows=section?.rows||[],selected=rows.find(row=>row.id===layerId)||null,index=selected?rows.indexOf(selected):-1;
 return {selected,index,visibleIds:mode==='stages'?rows.slice(0,index<0?rows.length:index+1).map(row=>row.id):selected?[selected.id]:rows.map(row=>row.id),stageLabel:mode==='stages'?(selected?`${index+1} / ${rows.length} · ${LAYER_ROLES[selected.role]||'Слой'}`:'Вся конструкция'):null};
}
