import {ShapeUtils,Vector2} from 'three';
import {clipFloorPolygon} from './roomFloorRegions.js';
// Local view crop of the actual floor, not a cut/void in the saved construction.
export function floorMountInspection(preview){
  const p=preview;
  if(!p?.room||!p.rows?.length||!Number.isFinite(p.radiusM))return null;
  const margin=Math.max(.15,p.radiusM+.08),[a,b]=[p.start,p.end];
  const bounds={minX:Math.min(a[0],b[0])-margin,maxX:Math.max(a[0],b[0])+margin,minZ:Math.min(a[2],b[2])-margin,maxZ:Math.max(a[2],b[2])+margin};
  const contours=(p.regions?.contours||[p.room.contour]).flatMap(poly=>{
    return ShapeUtils.triangulateShape(poly.map(v=>new Vector2(v.x,v.z)),[]).flatMap(t=>{
      let result=t.map(i=>poly[i]);
      for(const [axis,value,less] of [['x',bounds.minX,false],['x',bounds.maxX,true],['z',bounds.minZ,false],['z',bounds.maxZ,true]]){result=result&&clipFloorPolygon(result,axis,value,less);}
      return result?[result]:[];
    });
  });
  return contours.length?{bounds,contours,rows:p.rows,surfaceId:p.room.surfaceId,layerId:p.layer?.id,sceneOffsetY:p.sceneOffsetY||0}:null;
}

// Longitudinal view cut: expose the near half without moving the pipe or
// exploding the saved layers. The half-plane follows arbitrary X/Z segments.
export function floorMountLongitudinalCut(section, start, end) {
  let nx=-(end[2]-start[2]),nz=end[0]-start[0];
  if(Math.hypot(nx,nz)<1e-8){nx=1;nz=0;}
  if(nx*.8+nz*1.2<0){nx=-nx;nz=-nz;}
  const distance=p=>(p.x-start[0])*nx+(p.z-start[2])*nz;
  const contours=section.contours.flatMap(poly=>{
    const result=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b),insideA=da<=1e-9,insideB=db<=1e-9;
      if(insideA)result.push(a);
      if(insideA!==insideB){const t=da/(da-db);result.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
    }
    // Drop line/point contacts; they are not actual floor fragment area.
    const area=result.reduce((sum,p,i)=>{const q=result[(i+1)%result.length];return sum+p.x*q.z-q.x*p.z;},0);
    return result.length>=3&&Math.abs(area)>1e-10?[result]:[];
  });
  return {...section,contours};
}
