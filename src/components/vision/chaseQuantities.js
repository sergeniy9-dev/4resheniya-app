import {installationSectionIndex} from './routeInstallation.js';
import {previewWallRouteBinding} from './wallRouteBinding.js';
import {wallFaceLevels} from './wallFinishElevation.js';
// Explicitly assigned, rectangular straight chases. Overlaps require manual review.
export function chaseQuantities(project,face) {
  if(!(project.routes||[]).some(r=>(r.installationSections||[]).some(s=>s.method==='chase'&&s.faceId===face.id))) return {litres:0,warnings:[],count:0,chaseLengthM:0,plasterRouteLengthM:0};
  const wall=project.geometry.walls.find(w=>w.id===face.wallId),items=[],warnings=[];
  if(!wall) return {litres:null,warnings:['Стена не найдена.']};
  const dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,len=Math.hypot(dx,dz);
  if(!(len>0&&Number.isFinite(wall.thickness)&&wall.thickness>0)) return {litres:null,warnings:['Не заданы геометрия и толщина основания.']};
  for(const route of project.routes||[]) for(const s of route.installationSections||[]) {
    if(s.method!=='chase'||s.faceId!==face.id) continue;
    const fail=message=>warnings.push(`${route.name||route.id}: ${message}`);
    if(installationSectionIndex(route,s)<0) {fail('описание штробы устарело');continue;}
    if(s.wallBinding){const p=previewWallRouteBinding(project,route.id,installationSectionIndex(route,s),s.wallBinding);if(p.status!=='geometry-fit'||p.hostSignature!==s.wallBinding.hostSignature){fail('габарит стены требует повторной проверки');continue;}}
    if(!(s.widthMm>0&&s.chaseDepthMm>0&&Number.isFinite(s.occupiedAreaMm2))) {fail('нужны ширина, глубина борозды и занятое сечение');continue;}
    const gross=s.widthMm*s.chaseDepthMm;
    if(s.occupiedAreaMm2>gross) {fail('занятое сечение больше борозды');continue;}
    const coords=[s.start,s.end].map(p=>({u:((p[0]-wall.x1)*dx+(p[2]-wall.z1)*dz)/len,y:p[1],n:(dx*(p[2]-wall.z1)-dz*(p[0]-wall.x1))/len}));
    const [a,b]=coords,w=s.widthMm/2000;
    const plaster=s.hostLayer==='plaster';
    const preparation=project.finishes?.wallAssignments?.find(a=>a.faceId===face.id)?.preparation;
    const thickness=preparation?.thicknessMm*(preparation?.layers??1);
    if(plaster&&!(thickness>0)) {fail('толщина штукатурного слоя не задана');continue;}
    const outer=wall.thickness/2+(plaster?thickness/1000:0),inner=s.wallBinding?outer-s.chaseDepthMm/1000:plaster?wall.thickness/2:0;
    if(Math.abs(a.n-b.n)>.001||coords.some(p=>p.n*face.side<inner-.001||p.n*face.side>outer+.001)) {fail('ось не подтверждена внутри выбранного слоя');continue;}
    if(Math.abs(a.u-b.u)>.001&&Math.abs(a.y-b.y)>.001) {fail('диагональная борозда требует ручного расчёта');continue;}
    const vertical=Math.abs(a.u-b.u)<=.001;
    const rect={x0:Math.min(a.u,b.u)-(vertical?w:0),x1:Math.max(a.u,b.u)+(vertical?w:0),y0:Math.min(a.y,b.y)-(vertical?0:w),y1:Math.max(a.y,b.y)+(vertical?0:w)};
    const floorBottom=face.roomId?wallFaceLevels(project,face).bottomM:0;
    if(rect.x0<face.from||rect.x1>face.to||rect.y0<floorBottom||rect.y1>(wall.height??project.geometry.height)||s.chaseDepthMm>(plaster?thickness:wall.thickness*1000)) {fail('борозда выходит за границы выбранного слоя');continue;}
    const intersects=(r,t)=>r.x0<t.x1&&r.x1>t.x0&&r.y0<t.y1&&r.y1>t.y0;
    if((project.geometry.openings||[]).filter(o=>o.wallId===wall.id).some(o=>{const sill=o.sillHeight??(o.type==='door'?0:NaN);return ![sill,o.position,o.width,o.height].every(Number.isFinite)||intersects(rect,{x0:o.position,x1:o.position+o.width,y0:sill,y1:sill+o.height});})) {fail('проём пересекает борозду или размеры проёма неизвестны');continue;}
    const length=Math.hypot(...s.end.map((v,i)=>v-s.start[i]));
    const group=s.chaseGroup?.trim();
    const existing=group&&items.find(i=>i.group===group);
    if(existing) {
      if(existing.plaster!==plaster||existing.depth!==s.chaseDepthMm||Object.keys(rect).some(k=>Math.abs(rect[k]-existing.rect[k])>1e-7)) {fail('общая борозда имеет разные границы, слой или глубину');continue;}
      existing.occupied+=s.occupiedAreaMm2;
      if(existing.occupied>gross) fail('суммарное занятое сечение больше общей борозды');
      existing.litres=plaster?0:length*(gross-existing.occupied)/1000;
      continue;
    }
    if(items.some(i=>i.plaster===plaster&&intersects(rect,i.rect))) fail('пересечение без единой общей борозды: расчёт остановлен');
    items.push({rect,group,plaster,depth:s.chaseDepthMm,occupied:s.occupiedAreaMm2,length,litres:plaster?0:length*(gross-s.occupiedAreaMm2)/1000});
  }
  return {litres:warnings.length?null:items.reduce((sum,i)=>sum+i.litres,0),warnings,count:items.length,chaseLengthM:items.filter(i=>!i.plaster).reduce((s,i)=>s+i.length,0),plasterRouteLengthM:items.filter(i=>i.plaster).reduce((s,i)=>s+i.length,0)};
}
