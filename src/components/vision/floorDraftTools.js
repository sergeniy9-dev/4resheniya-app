// Interaction defaults for sketches, not a verified installation system or product selection.
export const FLOOR_LAYER_CHOICES = {
 screed: {material:'Стяжка',thicknessMm:60},
 leveling: {material:'Выравнивающий слой',thicknessMm:5},
 waterproofing: {material:'Гидроизоляция',thicknessMm:2},
 adhesive: {material:'Клей',thicknessMm:5},
 underlay: {material:'Подложка',thicknessMm:3},
 finish: {material:'Покрытие',thicknessMm:10},
 insulation: {material:'Изоляция',thicknessMm:20},
 preparation: {material:'Подготовка',thicknessMm:1},
 other: {material:'Другой слой',thicknessMm:10},
};
export const FLOOR_SKETCHES = [
 {id:'board',label:'Под доску',covering:'board',roles:['screed','underlay','finish'],finish:'Инженерная доска',finishMm:15},
 {id:'tile',label:'Под плитку',covering:'tile',roles:['screed','adhesive','finish'],finish:'Плитка',finishMm:10},
 {id:'wet-tile',label:'Плитка + гидроизоляция',covering:'tile',roles:['screed','waterproofing','adhesive','finish'],finish:'Плитка',finishMm:10},
];
const newId=()=>crypto.randomUUID();
export function createFloorDraftLayer(role,id=newId()) {
 const choice=FLOOR_LAYER_CHOICES[role];if(!choice)throw Error('Неизвестный слой.');
 return {id,role,...choice,densityKgM3:null,source:''};
}
export function createFloorSketch(id,idFactory=newId) {
 const sketch=FLOOR_SKETCHES.find(s=>s.id===id);if(!sketch)throw Error('Неизвестный эскиз.');
 return {covering:sketch.covering,note:'Эскиз VISION: стартовые толщины, без подбора изделий и проверки технологии. Уточните по проекту и документации системы.',layers:sketch.roles.map(role=>({...createFloorDraftLayer(role,idFactory()),...(role==='finish'?{material:sketch.finish,thicknessMm:sketch.finishMm}:{})}))};
}
export function copyFloorDraft(construction,covering,idFactory=newId) {
 return {covering,note:construction.note,layers:construction.layers.map(layer=>({...layer,id:idFactory()}))};
}
export function stepFloorThickness(value,delta) {
 if(!Number.isFinite(value)||!Number.isFinite(delta))throw Error('Некорректная толщина.');
 return Math.round(Math.min(500,Math.max(.01,value+delta))*1000)/1000;
}
