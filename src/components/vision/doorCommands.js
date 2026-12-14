import {polygonsOverlap} from './polygonGeometry.js';
import {equipmentDimensions} from './equipmentModel.js';
import {doorLeaf,doorLeaves,leafBlocksPoint} from './doorOperation.js';
function footprint(a,b,thickness) {
 const length=Math.hypot(b.x-a.x,b.z-a.z),nx=-(b.z-a.z)/length*thickness/2,nz=(b.x-a.x)/length*thickness/2;
 return [{x:a.x+nx,z:a.z+nz},{x:b.x+nx,z:b.z+nz},{x:b.x-nx,z:b.z-nz},{x:a.x-nx,z:a.z-nz}];
}
export function doorPoseIssues(project,openingId,angleDeg,walkPoint=null) {
 const plan={...project.geometry,climate:project.climate},leaf=doorLeaf(plan,openingId,angleDeg);
 if(!leaf)return ['Полотно/угол не определены.'];
 const polygon=footprint(leaf.a,leaf.b,leaf.thickness),o=plan.openings.find(o=>o.id===openingId),issues=[];
 if(walkPoint&&leafBlocksPoint(leaf,walkPoint.x,walkPoint.z))issues.push('Дверь пересечёт позицию наблюдателя. Отойдите от полотна.');
 for(const e of project.equipment||[]){const [width,height,depth]=equipmentDimensions(e);if(e.type==='leak-sensor'||e.position[1]>=leaf.bottom+leaf.height||e.position[1]+height<=leaf.bottom)continue;
  const angle=(e.rotation||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),rect=[[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]].map(([x,z])=>({x:e.position[0]+x*c-z*s,z:e.position[2]+x*s+z*c}));
  if(polygonsOverlap(polygon,rect))issues.push('Полотно пересекает '+(e.name||e.id));
 }
 for(const w of plan.walls){if(w.id===o.wallId)continue;if(polygonsOverlap(polygon,footprint({x:w.x1,z:w.z1},{x:w.x2,z:w.z2},w.thickness)))issues.push('Полотно пересекает стену '+w.id);}
 for(const other of doorLeaves(plan)){if(other.openingId!==openingId&&polygonsOverlap(polygon,footprint(other.a,other.b,other.thickness)))issues.push('Полотно пересекает дверь '+other.openingId);}
 return issues;
}
export function setDoorAngle(project,openingId,angleDeg,walkPoint=null) {
 if(!Number.isFinite(angleDeg)||angleDeg<0||angleDeg>90)throw new Error('Угол должен быть от 0 до 90°.');
 const old=project.climate?.doors.find(d=>d.openingId===openingId);if(!old)throw new Error('Дверь не настроена в климате.');
 const start=old.angleDeg??0,steps=Math.max(1,Math.ceil(Math.abs(angleDeg-start)));let previous=doorPoseIssues(project,openingId,start,walkPoint);
 // Sampled sweep: existing overlaps may only be reduced, never newly introduced.
 for(let i=1;i<=steps;i++){const issues=doorPoseIssues(project,openingId,start+(angleDeg-start)*i/steps,walkPoint);if(issues.some(e=>!previous.includes(e)))throw new Error(issues.join(' '));previous=issues;}
 if(previous.length)throw new Error(previous.join(' '));
 return {...project.climate,doors:project.climate.doors.map(d=>d.openingId===openingId?{...d,angleDeg}:d)};
}
