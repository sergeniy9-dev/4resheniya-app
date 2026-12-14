// Registry of implemented transport systems. No construction approval is implied.
export const ENGINEERING_SYSTEMS=Object.freeze({
 'pipe-cws':{id:'cws',label:'ХВС'},
 'pipe-hws':{id:'hws',label:'ГВС'},
 'pipe-heating':{id:'heating',label:'Отопление'},
 'pipe-sewer':{id:'sewer',label:'Канализация'},
 vent:{id:'vent',label:'Вентиляция · назначение не разделено'},
 'cable-data':{id:'data',label:'СКС'},
});
export const engineeringPortSystem=kind=>ENGINEERING_SYSTEMS[kind]?.id??null;
export const isSanitaryWasteOutlet=port=>port?.system==='sewer'&&port.id==='sewer';
export const isSewerRiser=type=>type==='sewer-riser'||type==='sewer-riser-multi';
export const ROUTE_PURPOSES={
 vent:[{id:'supply',label:'Приточная вентиляция'},{id:'exhaust',label:'Вытяжная вентиляция'}],
 'pipe-sewer':[{id:'wastewater',label:'Бытовая канализация · самотёк'},{id:'condensate-gravity',label:'Конденсат · самотёк'},{id:'condensate-pumped',label:'Конденсат · насос'}],
};
export function validateRoutePurpose(route){
 if(route.purpose!==undefined&&route.purpose!==''&&!ROUTE_PURPOSES[route.kind]?.some(p=>p.id===route.purpose))throw Error('Назначение несовместимо с типом трассы.');
}
export const routePurposeLabel=route=>ROUTE_PURPOSES[route.kind]?.find(p=>p.id===route.purpose)?.label||'Назначение не задано';
// Compatibility of catalog roles, not an approval of a drainage junction.
export function routePortPurposeIssue(route,port,item,endpoint) {
 if(engineeringPortSystem(route.kind)!==port.system)return 'Система трассы несовместима с портом.';
 if(item?.type==='air-terminal-supply'&&(route.purpose!=='supply'||endpoint!=='destinationPort'))return 'Приточная решётка подключается только к концу явно назначенного приточного воздуховода.';
 if(item?.type==='air-terminal-exhaust'&&(route.purpose!=='exhaust'||endpoint!=='sourcePort'))return 'Вытяжная решётка подключается только к началу явно назначенного вытяжного воздуховода.';
 if(isSewerRiser(item?.type)&&(endpoint==='sourcePort'||route.purpose?.startsWith('condensate')))return 'Проектный отвод стояка предназначен для приёма бытовых стоков. Конденсат и общий узел приёма требуют отдельного решения.';
 if(item?.type==='condensate-pump'){
  if(port.id==='in'&&(endpoint!=='destinationPort'||route.purpose!=='condensate-gravity'))return 'Вход насоса принимает только конец самотёчного дренажа конденсата.';
  if(port.id==='out'&&(endpoint!=='sourcePort'||route.purpose!=='condensate-pumped'))return 'Выход насоса — только начало напорного дренажа конденсата.';
 }
 if(item?.type==='condensate-receiver'){
  if(port.id==='in'&&(endpoint!=='destinationPort'||!route.purpose?.startsWith('condensate')))return 'Приёмный узел принимает конец явно назначенного дренажа конденсата.';
  if(port.id==='out'&&(endpoint!=='sourcePort'||route.purpose!=='wastewater'))return 'После приёмного узла нужен отвод бытовой канализации от выходного порта.';
 }
 if(route.purpose==='wastewater'&&item?.type==='air-conditioner')return 'Выпуск кондиционера предназначен для конденсата, не бытовых стоков.';
 if(route.purpose?.startsWith('condensate')&&endpoint==='sourcePort'&&isSanitaryWasteOutlet(port))return 'Сантехнический выпуск нельзя назначить источником конденсата.';
 return '';
}
