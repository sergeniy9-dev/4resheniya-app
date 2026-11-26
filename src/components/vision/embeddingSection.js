export function embeddingSection(plan,finishes,segment) {
  const assignment=finishes?.wallAssignments?.find(a=>a.faceId===segment?.section?.faceId);
  const wall=plan.walls.find(w=>w.id===assignment?.wallId);
  const plasterMm=assignment?.preparation?.thicknessMm;
  if(!wall||!(wall.thickness>0)||!(plasterMm>0)||![1,-1].includes(assignment.side)) return null;
  const dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,len=Math.hypot(dx,dz);
  if(!len) return null;
  const normals=[segment.start,segment.end].map(p=>assignment.side*(dx*(p[2]-wall.z1)-dz*(p[0]-wall.x1))/len*1000);
  if(Math.abs(normals[0]-normals[1])>.1) return null;
  const substrateMm=wall.thickness*1000,axisMm=normals[0]+substrateMm/2;
  return {substrateMm,plasterMm,axisMm,inside:axisMm>=0&&axisMm<=substrateMm+plasterMm};
}
