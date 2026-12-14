import {ShapeUtils, Vector2} from 'three';
import {clipFloorPolygon, subtractFloorRectangle} from './roomFloorRegions.js';
import {pointInPolygon, polygonArea, polygonBounds} from './polygonGeometry.js';

const EPS = 1e-8;
export const DEFAULT_RAISED_FLOOR = {panelMm:600, supportMm:101, thicknessMm:38, offsetXMm:0, offsetZMm:0, hatches:[], cutouts:[]};
const integerIn = (n,min,max) => Number.isInteger(n) && n>=min && n<=max;

export function validateRaisedFloor(value) {
  const {panelMm,supportMm,thicknessMm,offsetXMm=0,offsetZMm=0,hatches,cutouts=[]} = value || {};
  if (!integerIn(panelMm,300,1200) || !integerIn(supportMm,30,1000) || !integerIn(thicknessMm,15,80) ||
    !integerIn(offsetXMm,0,panelMm-1) || !integerIn(offsetZMm,0,panelMm-1) ||
    !Array.isArray(hatches) || hatches.length>100 ||
    hatches.some(key=>typeof key!=='string'||!/^\d{1,4}:\d{1,4}$/.test(key))) {
    throw Error('Проверьте размеры панелей, смещение сетки и позиции люков.');
  }
  if (!Array.isArray(cutouts) || cutouts.length>24 || cutouts.some(cut=>!cut ||
    !integerIn(cut.xMm,0,200000)||!integerIn(cut.zMm,0,200000)||
    !integerIn(cut.widthMm,20,20000)||!integerIn(cut.depthMm,20,20000))) {
    throw Error('Проверьте положение и размеры вырезов.');
  }
  // Паспорт панели и нагрузка — необязательная часть раздела: раскладка работает
  // и без них, но проверка нагрузки тогда остаётся неподтверждённой.
  const section = validateRaisedFloorSection(value);
  return {panelMm,supportMm,thicknessMm,offsetXMm,offsetZMm,hatches:[...new Set(hatches)],
    cutouts:cutouts.map(({xMm,zMm,widthMm,depthMm})=>({xMm,zMm,widthMm,depthMm})),...section};
}

const optionalNumber = (v,min,max) => v === undefined || v === null || (Number.isFinite(v) && v>=min && v<=max);

export function validateRaisedFloorSection(value) {
  const {designLoadKpa=null,panelWeightKgM2=null,panelCapacityKpa=null,
    cutReservePercent=10,fixationPerPanel=4,source='',checkedAt=null} = value || {};
  if (!optionalNumber(designLoadKpa,0,50) || !optionalNumber(panelWeightKgM2,0,200) || !optionalNumber(panelCapacityKpa,0,100) ||
    !Number.isFinite(cutReservePercent) || cutReservePercent<0 || cutReservePercent>100 ||
    !Number.isFinite(fixationPerPanel) || fixationPerPanel<0 || fixationPerPanel>20 ||
    typeof source!=='string' || source.length>500 ||
    (checkedAt!==null && (typeof checkedAt!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(checkedAt)))) {
    throw Error('Проверьте паспорт панели: нагрузку, массу, несущую способность, запас, источник и дату проверки.');
  }
  return {designLoadKpa,panelWeightKgM2,panelCapacityKpa,cutReservePercent,fixationPerPanel,source,checkedAt};
}

function clipToPanel(poly,x,z,w,h) {
  let clipped=poly;
  for (const [axis,edge,less] of [['x',x,false],['x',x+w,true],['z',z,false],['z',z+h,true]]) {
    clipped=clipFloorPolygon(clipped,axis,edge,less);
    if(!clipped)return null;
  }
  return clipped;
}

export function raisedFloorLayout(room,value) {
  const config=validateRaisedFloor(value);
  const {minX:x,minZ:z,width,depth}=polygonBounds(room.contour)||{};
  const area=polygonArea(room.contour);
  if (!(area>EPS)) throw Error('Помещение должно иметь замкнутый контур.');
  const step=config.panelMm/1000;
  const startX=x-(config.offsetXMm?step-config.offsetXMm/1000:0);
  const startZ=z-(config.offsetZMm?step-config.offsetZMm/1000:0);
  const columns=Math.ceil((x+width-startX)/step-EPS), rows=Math.ceil((z+depth-startZ)/step-EPS);
  if(columns*rows>3000)throw Error('Слишком много ячеек для одного помещения.');
  const holes=room.holes||[];
  const points=[room.contour,...holes].flat();
  const triangles=ShapeUtils.triangulateShape(
    room.contour.map(p=>new Vector2(p.x,p.z)),
    holes.map(hole=>hole.map(p=>new Vector2(p.x,p.z))),
  ).map(indices=>indices.map(index=>points[index]));
  const expectedArea=area-holes.reduce((sum,hole)=>sum+polygonArea(hole),0);
  if(Math.abs(triangles.reduce((sum,poly)=>sum+polygonArea(poly),0)-expectedArea)>1e-6)
    throw Error('Не удалось построить раскладку по контуру помещения.');
  const cutouts=config.cutouts.map(cut=>({x:x+cut.xMm/1000,z:z+cut.zMm/1000,widthM:cut.widthMm/1000,depthM:cut.depthMm/1000}));
  let pieces=triangles;
  for(const cut of cutouts){
    if(!pieces.some(poly=>clipToPanel(poly,cut.x,cut.z,cut.widthM,cut.depthM)))
      throw Error('Вырез должен пересекать доступную площадь пола.');
    pieces=pieces.flatMap(poly=>subtractFloorRectangle(poly,cut));
    if(pieces.length>2000)throw Error('Слишком сложный контур для раскладки.');
  }
  const contents=new Map();
  for(const poly of pieces){
    const bounds=polygonBounds(poly);
    const firstCol=Math.max(0,Math.floor((bounds.minX-startX)/step+EPS));
    const lastCol=Math.min(columns-1,Math.ceil((bounds.maxX-startX)/step-EPS)-1);
    const firstRow=Math.max(0,Math.floor((bounds.minZ-startZ)/step+EPS));
    const lastRow=Math.min(rows-1,Math.ceil((bounds.maxZ-startZ)/step-EPS)-1);
    for(let row=firstRow;row<=lastRow;row++){
      for(let col=firstCol;col<=lastCol;col++){
        const clipped=clipToPanel(poly,startX+col*step,startZ+row*step,step,step);
        if(!clipped)continue;
        const index=row*columns+col;
        if(!contents.has(index))contents.set(index,[]);
        contents.get(index).push(clipped);
      }
    }
  }
  const panels=[], supports=new Map(), usedHatches=new Set();
  for(const [index,polygons] of [...contents].sort(([a],[b])=>a-b)){
    const col=index%columns,row=Math.floor(index/columns),id=col+':'+row;
    const px=startX+col*step,pz=startZ+row*step;
    const areaM2=polygons.reduce((sum,poly)=>sum+polygonArea(poly),0);
    const cut=areaM2<step*step-EPS;
    const hatch=!cut&&config.hatches.includes(id);
    const bounds=polygonBounds(polygons.flat());
    const corners=[{x:bounds.minX,z:bounds.minZ},{x:bounds.maxX,z:bounds.minZ},
      {x:bounds.maxX,z:bounds.maxZ},{x:bounds.minX,z:bounds.maxZ}];
    const cornersInPanel=corners.filter(point=>polygons.some(poly=>pointInPolygon(point,poly)));
    for(const point of cornersInPanel)supports.set(point.x.toFixed(6)+':'+point.z.toFixed(6),point);
    if(hatch)usedHatches.add(id);
    panels.push({id,x:px,z:pz,w:step,h:step,polygons:cut?polygons:[corners],areaM2,cut,hatch});
  }
  if(!panels.length)throw Error('После вырезов не осталось площади для панелей.');
  return {x,z,width,depth,panels,supports:[...supports.values()],cutouts,
    areaM2:panels.reduce((sum,panel)=>sum+panel.areaM2,0),
    cutCount:panels.filter(panel=>panel.cut).length,hatchCount:usedHatches.size,
    staleHatches:config.hatches.filter(id=>!usedHatches.has(id)),heightMm:config.supportMm+config.thicknessMm};
}
