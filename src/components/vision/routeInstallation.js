import {validateFloorRouteBinding} from './floorRouteBindingData.js';
import {validateWallRouteBinding} from './wallRouteBindingData.js';
export const INSTALLATION_METHODS = {floor:'Под полом',ceiling:'За потолком',cavity:'В стеновой полости',chase:'Штроба',penetration:'Проходка',open:'Открыто'};
const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const equal=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-7);
export function validateInstallationSections(sections=[]) {
  if(!Array.isArray(sections)||sections.length>200) throw Error('Допускается до 200 монтажных участков.');
  const keys=new Set();
  return sections.map(s=>{
    if(!s || !point(s.start) || !point(s.end) || equal(s.start,s.end) || !Object.hasOwn(INSTALLATION_METHODS,s.method)) throw Error('Некорректный монтажный участок.');
    const key=JSON.stringify([s.start,s.end]);
    if(keys.has(key)) throw Error('Монтажный участок повторяется.');
    keys.add(key);
    for(const field of ['depthMm','widthMm']) if(s[field]!=null && (!Number.isFinite(s[field])||s[field]<0||s[field]>2000)) throw Error('Размер участка должен быть от 0 до 2000 мм.');
    if(typeof s.note!=='string'||s.note.length>500) throw Error('Примечание участка — до 500 символов.');
    if(s.faceId!=null&&(typeof s.faceId!=='string'||s.faceId.length>300)) throw Error('Некорректная грань стены.');
    if(s.chaseGroup!=null&&(typeof s.chaseGroup!=='string'||s.chaseGroup.length>100)) throw Error('Некорректный идентификатор общей борозды.');
    if(s.hostLayer!=null&&!['substrate','plaster'].includes(s.hostLayer)) throw Error('Неизвестный слой монтажа.');
    const floorBinding=s.floorBinding===undefined?undefined:validateFloorRouteBinding(s.floorBinding);
    if(floorBinding&&s.method!=='floor')throw Error('Привязка к полу допустима только для монтажа «Под полом».');
    const wallBinding=s.wallBinding===undefined?undefined:validateWallRouteBinding(s.wallBinding);
    if(wallBinding&&(s.method!=='chase'||!s.faceId))throw Error('Привязка габарита стены требует штробы и грани.');
    for(const key of ['chaseDepthMm','occupiedAreaMm2']) if(s[key]!=null&&(!Number.isFinite(s[key])||s[key]<0||s[key]>1000000)) throw Error('Некорректные размеры заделки.');
    return {start:[...s.start],end:[...s.end],method:s.method,depthMm:s.depthMm??null,widthMm:s.widthMm??null,note:s.note,...(s.faceId?{faceId:s.faceId}:{}),...(s.chaseDepthMm!=null?{chaseDepthMm:s.chaseDepthMm}:{}),...(s.occupiedAreaMm2!=null?{occupiedAreaMm2:s.occupiedAreaMm2}:{}),...(s.chaseGroup?{chaseGroup:s.chaseGroup.trim()}:{}),...(s.hostLayer?{hostLayer:s.hostLayer}:{}),...(floorBinding?{floorBinding}:{}),...(wallBinding?{wallBinding}:{})};
  });
}
export function installationSectionIndex(route,section) {
  return route.points.findIndex((p,i)=>i<route.points.length-1 && equal(p,section.start)&&equal(route.points[i+1],section.end));
}
export function setInstallationSection(route,index,patch) {
  if(!Number.isInteger(index)||!route.points[index+1]) throw Error('Выберите участок трассы.');
  const sections=(route.installationSections||[]).filter(s=>installationSectionIndex(route,s)!==index);
  return validateInstallationSections([...sections,{...patch,start:route.points[index],end:route.points[index+1]}]);
}
