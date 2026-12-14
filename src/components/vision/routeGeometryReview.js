const EPS = 1e-7;
const cross = (x,z,u,v) => x*v-z*u;

// Centreline crossing review only: wall thickness, sleeves, structure and
// installation permissions require separate modelling, not a green verdict.
export function routeWallCrossings(geometry, start, end) {
  if (!start || !end) return [];
  const dx=end[0]-start[0], dz=end[2]-start[2];
  return (geometry?.walls || []).flatMap(wall => {
    const wx=wall.x2-wall.x1, wz=wall.z2-wall.z1;
    const denominator=cross(dx,dz,wx,wz);
    if (Math.abs(denominator)<EPS) return [];
    const qx=wall.x1-start[0], qz=wall.z1-start[2];
    const t=cross(qx,qz,wx,wz)/denominator;
    const u=cross(qx,qz,dx,dz)/denominator;
    if (t<=EPS || t>=1-EPS || u<=EPS || u>=1-EPS) return [];
    const height=start[1]+(end[1]-start[1])*t;
    if(height<0 || height>(wall.height ?? geometry.height ?? Infinity)) return [];
    const along=u*Math.hypot(wx,wz);
    const opening=(geometry.openings || []).find(o=>o.wallId===wall.id && along>=o.position && along<=o.position+o.width && height>=(o.sillHeight||0) && height<=(o.sillHeight||0)+o.height);
    if(opening) return [];
    return [{wall,point:[start[0]+dx*t,height,start[2]+dz*t],status:'review-required',code:'wall-crossing'}];
  });
}

export function validateSegmentReplacement(project, route, index, replacement) {
  if (!Number.isInteger(index) || !route?.points?.[index+1] || !Array.isArray(replacement) || replacement.length<2 || replacement.length>200 || !replacement.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))) throw Error('Некорректное предложение обхода.');
  const matches=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<EPS);
  if(!matches(replacement[0],route.points[index]) || !matches(replacement.at(-1),route.points[index+1])) throw Error('Концы участка изменились. Постройте предложение заново.');
  if(replacement.slice(1).some((p,i)=>routeWallCrossings(project.geometry,replacement[i],p).length)) throw Error('Предложенный обход всё ещё пересекает стену. Применение отменено.');
}
