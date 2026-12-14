import {wallEmbedding} from './routeEmbedding.js';

export function inspectionCut(plan,route,index,padding=.12) {
  const start=route?.points[index],end=route?.points[index+1];
  if(!start||!end) return null;
  const embedding=wallEmbedding(plan,start,end);
  if(embedding.status!=='inside-wall') return null;
  const wall=plan.walls.find(w=>w.id===embedding.wallId);
  const dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,length=Math.hypot(dx,dz);
  const along=p=>((p[0]-wall.x1)*dx+(p[2]-wall.z1)*dz)/length;
  return {wallId:wall.id,from:Math.max(0,Math.min(along(start),along(end))-padding),to:Math.min(length,Math.max(along(start),along(end))+padding),bottom:Math.max(0,Math.min(start[1],end[1])-padding),top:Math.min(wall.height??plan.height,Math.max(start[1],end[1])+padding)};
}

// Subtract a rectangular inspection window from every solid wall panel.
// This is presentation geometry only, never persisted into the project.
export function cutWallParts(parts,cut) {
  if(!cut) return parts;
  return parts.flatMap(p=>{
    const left=Math.max(p.from,cut.from),right=Math.min(p.to,cut.to);
    const bottom=Math.max(p.y,cut.bottom),top=Math.min(p.y+p.h,cut.top);
    if(right<=left||top<=bottom) return [p];
    return [
      {...p,to:left}, {...p,from:right},
      {...p,from:left,to:right,h:bottom-p.y},
      {...p,from:left,to:right,y:top,h:p.y+p.h-top},
    ].filter(q=>q.to-q.from>1e-7&&q.h>1e-7);
  });
}
