import {equipmentFootprint,equipmentPlacement,validateEquipment} from './equipmentModel.js';
import {wallFaceSegments} from './snapEngine.js';

const footprint=item=>equipmentFootprint(item,item.position,item.rotation,0);
const dot=(a,b)=>a.x*b.x+a.z*b.z;
const sub=(a,b)=>({x:a.x-b.x,z:a.z-b.z});
const along=(a,d,t)=>({x:a.x+d.x*t,z:a.z+d.z*t});

// Distances to finite wall faces. A perpendicular has to land on both
// the supporting edge of the oriented bounding box and the solid wall.
export function wallGaps(geometry,item){
  const corners=footprint(item),candidates=[];
  if(!corners.length)return [];
  for(const wall of geometry.walls){
    for(const face of wallFaceSegments(wall)){
      const edge=sub(face.b,face.a),length=Math.hypot(edge.x,edge.z);
      const tangent={x:edge.x/length,z:edge.z/length};
      const sign=face.side==='left'?1:-1;
      const normal={x:-sign*tangent.z,z:sign*tangent.x};
      const projected=corners.map(p=>({distance:dot(sub(p,face.a),normal),t:dot(sub(p,face.a),tangent)}));
      const distance=Math.min(...projected.map(p=>p.distance));
      if(distance< -1e-7)continue;
      const contacts=projected.filter(p=>p.distance-distance<1e-7).map(p=>p.t);
      const start=Math.max(0,Math.min(...contacts)),end=Math.min(length,Math.max(...contacts));
      if(start>end+1e-7)continue;
      const t=(start+end)/2;
      if(geometry.openings?.some(o=>o.wallId===wall.id&&t>=o.position&&t<=o.position+o.width))continue;
      const to=along(face.a,tangent,t),from=along(to,normal,distance);
      candidates.push({wallId:wall.id,from,to,normal,distance:Math.max(0,distance)});
    }
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  const result=[];
  for(const gap of candidates){
    if(result.some(other=>Math.abs(dot(other.normal,gap.normal))>.98))continue;
    // Do not dimension through another wall.
    if(geometry.walls.some(w=>{
      if(w.id===gap.wallId)return false;
      const a={x:w.x1,z:w.z1},b={x:w.x2,z:w.z2};
      const axis={x:-gap.normal.z,z:gap.normal.x};
      const u=dot(sub(a,gap.to),axis),v=dot(sub(b,gap.to),axis);
      if(u*v>0||Math.abs(u-v)<1e-8)return false;
      const d=dot(sub(along(a,sub(b,a),u/(u-v)),gap.to),gap.normal);
      return d>0&&d<gap.distance;
    }))continue;
    result.push(gap);
    if(result.length===2)break;
  }
  return result;
}

export function positionAtGap(item,gap,mm){
  if(!Number.isFinite(mm)||mm<0)throw Error('Введите неотрицательный зазор.');
  const delta=mm/1000-gap.distance;
  return [item.position[0]+delta*gap.normal.x,item.position[1],item.position[2]+delta*gap.normal.z];
}

export function copyNearby(project,source,id){
  const corners=footprint(source);
  const span=k=>Math.max(...corners.map(p=>p[k]))-Math.min(...corners.map(p=>p[k]))+.1;
  const dx=span('x'),dz=span('z');
  for(const [x,z] of [[dx,0],[-dx,0],[0,dz],[0,-dz],[dx,dz],[-dx,dz],[dx,-dz],[-dx,-dz]]){
    const position=[source.position[0]+x,source.position[1],source.position[2]+z];
    const copy={...source,id,name:source.name.slice(0,150)+' · копия',position};
    delete copy.placementGroupId;
    const placement=equipmentPlacement(project,copy);
    if(!placement.valid||placement.roomId!==source.roomId)continue;
    return validateEquipment([...project.equipment,copy],project);
  }
  throw Error('Рядом нет места для копии. Освободите место в этой комнате.');
}
