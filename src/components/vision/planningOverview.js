import {pointInPolygon} from './polygonGeometry.js';

// Display helpers only. Never replace the saved wall height or opening geometry.
export function exteriorWallDirections(plan, rooms = []) {
  const walls=plan.walls || [];
  if(!walls.length)return [];
  const xs=walls.flatMap(w=>[w.x1,w.x2]),zs=walls.flatMap(w=>[w.z1,w.z2]);
  const bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
  return walls.flatMap(w=>{
    const dx=w.x2-w.x1,dz=w.z2-w.z1,length=Math.hypot(dx,dz);
    if(length<.001)return [];
    const x=(w.x1+w.x2)/2,z=(w.z1+w.z2)/2,nx=-dz/length,nz=dx/length,d=(w.thickness || .2)/2+.025;
    const inside=sign=>rooms.some(r=>r.contour?.length && pointInPolygon({x:x+sign*nx*d,z:z+sign*nz*d},r.contour,{includeBoundary:true}));
    const plus=inside(1),minus=inside(-1);
    if(plus!==minus){const sign=plus?-1:1;return [{id:w.id,x,z,nx:nx*sign,nz:nz*sign}];}
    // An unclosed sketch has no rooms yet: cut only actual bounding edges.
    if(!rooms.length){
      const edge=Math.abs(x-bounds.minX)<.001?[-1,0]:Math.abs(x-bounds.maxX)<.001?[1,0]:Math.abs(z-bounds.minZ)<.001?[0,-1]:Math.abs(z-bounds.maxZ)<.001?[0,1]:null;
      if(edge)return [{id:w.id,x,z,nx:edge[0],nz:edge[1]}];
    }
    return [];
  });
}

export function overviewWallCaps(directions, camera, height, cap=.85) {
  return Object.fromEntries(directions.filter(w=>{
    const dx=camera[0]-w.x,dz=camera[2]-w.z,length=Math.hypot(dx,dz);
    return length>1e-6 && (dx*w.nx+dz*w.nz)/length>.18;
  }).map(w=>[w.id,Math.min(height,cap)]));
}

export function fitPlanningCamera({bounds,height=3,aspect=1,fov=42,top=false,offset=[0,0],padding=1.2}) {
  const target=[(bounds.minX+bounds.maxX)/2-offset[0],height*.38,(bounds.minZ+bounds.maxZ)/2-offset[1]];
  const wide=bounds.maxX-bounds.minX>(bounds.maxZ-bounds.minZ)*1.3;
  const raw=top?[0,1,.0001]:wide?[.24,1.75,1]:[1,1.35,1.2],norm=Math.hypot(...raw),d=raw.map(v=>v/norm);
  const rn=Math.hypot(d[0],d[2]),right=[d[2]/rn,0,-d[0]/rn];
  const up=[d[1]*right[2],d[2]*right[0]-d[0]*right[2],-d[1]*right[0]];
  const tan=Math.tan(fov*Math.PI/360),safeAspect=Math.max(.15,aspect);
  let distance=2;
  for(const x of [bounds.minX,bounds.maxX])for(const y of [0,height])for(const z of [bounds.minZ,bounds.maxZ]){
    const v=[x-offset[0]-target[0],y-target[1],z-offset[1]-target[2]],dot=a=>a.reduce((sum,n,i)=>sum+n*v[i],0);
    distance=Math.max(distance,dot(d)+padding*Math.max(Math.abs(dot(right))/(tan*safeAspect),Math.abs(dot(up))/tan));
  }
  return {target,position:target.map((v,i)=>v+d[i]*distance),distance};
}
