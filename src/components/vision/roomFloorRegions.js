import {ShapeUtils,Vector2} from 'three';
import {polygonArea} from './polygonGeometry.js';
import {REPLACE_ROOM_FLOOR,showerWithinRoom} from './showerPlacement.js';

const EPS=1e-9;
export function clipFloorPolygon(poly,axis,value,less) {
 const result=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];
  const da=(a[axis]-value)*(less?1:-1),db=(b[axis]-value)*(less?1:-1);
  if(da<=0)result.push(a);
  if((da<0&&db>0)||(da>0&&db<0)){
   const t=da/(da-db);result.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  }
 }
 const clean=result.filter((p,i)=>!i||Math.hypot(p.x-result[i-1].x,p.z-result[i-1].z)>EPS);
 if(clean.length>1&&Math.hypot(clean[0].x-clean.at(-1).x,clean[0].z-clean.at(-1).z)<=EPS)clean.pop();
 return clean.length>=3&&polygonArea(clean)>EPS?clean:null;
}
// Partition convex pieces into four disjoint regions outside a rectangle.
// Triangulating first makes this exact for concave and diagonal room boundaries,
// including a shower touching a wall/corner; a touching Shape.hole is not valid.
export function subtractFloorRectangle(poly,s) {
 const clip=clipFloorPolygon;
 const left=clip(poly,'x',s.x,true),right=clip(poly,'x',s.x+s.widthM,false);
 const strip=clip(poly,'x',s.x,false),middle=strip&&clip(strip,'x',s.x+s.widthM,true);
 return [left,right,middle&&clip(middle,'z',s.z,true),middle&&clip(middle,'z',s.z+s.depthM,false)].filter(Boolean);
}
export function roomFloorRegions(room,showers=[],construction) {
 const cuts=showers.filter(s=>s.surfaceId===room.surfaceId&&s.floorPlacement===REPLACE_ROOM_FLOOR);
 const grossAreaM2=room.area??polygonArea(room.contour),errors=[];
 const unchanged={contours:[room.contour],grossAreaM2,areaM2:grossAreaM2,excludedAreaM2:0,cuts:[],errors};
 if(!cuts.length)return unchanged;
 if(!construction?.layers?.length)errors.push('Для замены участка нужен сохранённый состав пола комнаты.');
 if(cuts.some(s=>!showerWithinRoom(s,room)))errors.push('Зона замены выходит за контур помещения.');
 if(cuts.some((a,i)=>cuts.slice(i+1).some(b=>Math.min(a.x+a.widthM,b.x+b.widthM)-Math.max(a.x,b.x)>EPS&&Math.min(a.z+a.depthM,b.z+b.depthM)-Math.max(a.z,b.z)>EPS)))errors.push('Зоны замены пола пересекаются.');
 if(errors.length)return unchanged;
 let contours=ShapeUtils.triangulateShape(room.contour.map(p=>new Vector2(p.x,p.z)),[]).map(t=>t.map(i=>room.contour[i]));
 const geometricArea=polygonArea(room.contour);
 if(Math.abs(contours.reduce((n,p)=>n+polygonArea(p),0)-geometricArea)>1e-6){errors.push('Контур пола не удалось разобрать без потери площади.');return unchanged;}
 for(const cut of cuts){
  contours=contours.flatMap(p=>subtractFloorRectangle(p,cut));
  if(contours.length>20000){errors.push('Слишком сложная зона замены; расчёт не выполнен.');return unchanged;}
 }
 const excludedAreaM2=cuts.reduce((n,s)=>n+s.widthM*s.depthM,0),net=contours.reduce((n,p)=>n+polygonArea(p),0);
 if(Math.abs(net-(geometricArea-excludedAreaM2))>1e-6){errors.push('Площадь выреза не совпала с площадью душевой.');return unchanged;}
 return {contours,grossAreaM2,areaM2:Math.max(0,grossAreaM2-excludedAreaM2),excludedAreaM2,cuts,errors};
}
