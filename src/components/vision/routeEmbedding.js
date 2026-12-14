// Geometric containment only, not permission to chase a structural wall.
export function wallEmbedding(plan,start,end) {
  const candidates=[];
  for(const wall of plan.walls||[]) {
    const dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,len=Math.hypot(dx,dz);
    const thickness=wall.thickness;
    if(!(len>0&&Number.isFinite(thickness)&&thickness>0)) continue;
    const coords=[start,end].map(p=>({along:((p[0]-wall.x1)*dx+(p[2]-wall.z1)*dz)/len,normal:((p[0]-wall.x1)*dz-(p[2]-wall.z1)*dx)/len,y:p[1]}));
    if(coords.some(p=>p.along<0||p.along>len||p.y<0||p.y>(wall.height??plan.height)||Math.abs(p.normal)>thickness/2)) continue;
    // Reject segments touching an opening's bounding rectangle, including diagonals.
    const overlaps=(plan.openings||[]).some(o=>{
      if(o.wallId!==wall.id) return false;
      const sill=o.sillHeight??(o.type==='door'?0:undefined),height=o.height;
      if(!Number.isFinite(height)||!Number.isFinite(o.width)||!Number.isFinite(sill)||!Number.isFinite(o.position)) return true;
      return Math.max(...coords.map(p=>p.along))>=o.position&&Math.min(...coords.map(p=>p.along))<=o.position+o.width&&Math.max(...coords.map(p=>p.y))>=sill&&Math.min(...coords.map(p=>p.y))<=sill+height;
    });
    if(overlaps) continue;
    candidates.push({wallId:wall.id,depthsMm:coords.map(p=>(thickness/2-Math.abs(p.normal))*1000)});
  }
  return candidates.length===1?{status:'inside-wall',...candidates[0]}:{status:candidates.length?'ambiguous':'unconfirmed'};
}
