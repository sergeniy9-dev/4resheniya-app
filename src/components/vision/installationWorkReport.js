import {floorSurfaces} from './surfaceCommands.js';
import {wallFinishFaces} from './wallFinishFaces.js';
import {chaseQuantities} from './chaseQuantities.js';
import {validateBoxWork} from './boxWork.js';
import {deviceBoxPlacement} from './deviceBox.js';
import {partitionFrameReport} from './partitionFrame.js';
export function installationWorkReport(project, frames=partitionFrameReport(project)) {
  const plan={...project.geometry,floorSurfaces:floorSurfaces(project)};
  const faces=plan.walls.flatMap(w=>wallFinishFaces(plan,w)),rows=[],warnings=[];
  const placed=[];
  for(const frame of frames)for(const part of frame.fasteners){
    const name=[`Стена ${frame.wallId}`,part.openingId].filter(Boolean).join(' · ');
    if(part.count!==null)rows.push({name,work:`${part.work} · ${part.item}`,quantity:part.count,unit:'точек',source:part.source});
    else warnings.push(`${name} · ${part.work}. Количество точек не определено.`);
  }
  for(const device of project.devices||[]) {
    if(!device.mountingBox) continue;
    const placement=deviceBoxPlacement(device,plan,faces);
    if(placement.error) {warnings.push(`${device.name}: ${placement.error}`);continue;}
    const {face,box,u,y}=placement,name=`${face.roomName} · ${face.wallId} · ${device.name}`;
    if(placed.some(p=>p.face.id===face.id&&Math.hypot(p.u-u,p.y-y)<(p.box.holeDiameterMm+box.holeDiameterMm)/2000)) warnings.push(`${name}: отверстия приборов пересекаются — проверьте блок коробок.`);
    placed.push(placement);
    rows.push({name,work:`Отверстие Ø${box.holeDiameterMm} × ${box.holeDepthMm} мм · из прибора`,quantity:1,unit:'шт.'},{name,work:`Подрозетник ${box.name} · из прибора`,quantity:1,unit:'шт.'});
    if(project.finishes?.wallAssignments?.some(a=>a.faceId===face.id&&a.boxWork?.length)) warnings.push(`${name}: на грани есть ручные подрозетники — исключите дублирование.`);
  }
  for(const route of project.routes||[]) for(const s of route.installationSections||[]) if(s.method==='chase'&&!faces.some(f=>f.id===s.faceId)) warnings.push(`${route.name||route.id}: штроба не привязана к актуальной грани.`);
  for(const face of faces) {
    const q=chaseQuantities(project,face),name=`${face.roomName} · ${face.wallId}`;
    if(q.litres===null) warnings.push(...q.warnings.map(w=>`${name}: ${w}`));
    else if(q.count) rows.push({name,work:'Штробление основания',quantity:q.chaseLengthM,unit:'м'},{name,work:'Размещение в штукатурке',quantity:q.plasterRouteLengthM,unit:'м'},{name,work:'Заделка основания · чистый объём',quantity:q.litres,unit:'л'});
  }
  for(const a of project.finishes?.wallAssignments||[]) {
    if(!a.boxWork?.length) continue;
    const face=faces.find(f=>f.id===a.faceId);
    if(!face) {warnings.push(`${a.wallId}: ведомость подрозетников потеряла привязку.`);continue;}
    for(const b of validateBoxWork(a.boxWork)) {
      const name=`${face.roomName} · ${face.wallId}`;
      rows.push({name,work:`Отверстие Ø${b.holeDiameterMm} × ${b.holeDepthMm} мм`,quantity:b.count,unit:'шт.'},{name,work:`Подрозетник ${b.name}`,quantity:b.count,unit:'шт.'});
      const litres=b.count*Math.PI/4*(b.holeDiameterMm**2*b.holeDepthMm-b.boxDiameterMm**2*b.boxDepthMm)/1e6;
      rows.push({name,work:'Зазор вокруг корпусов · справочно, не добавлен к смеси',quantity:litres,unit:'л'});
    }
  }
  return {rows,warnings};
}
