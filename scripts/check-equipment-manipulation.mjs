import assert from 'node:assert/strict';
import {equipmentDragPlane,equipmentDragPosition} from '../src/components/vision/equipmentManipulation.js';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import {insertWaterAssembly} from '../src/components/vision/waterAssembly.js';
import {editEquipment,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
const workspace=createExhibitionWorkspace(),id=workspace.activePlanId,base=workspace.projects[id];
const {project,item}=insertWaterAssembly(base,'exhibit-cws-filter-line','water-water-meter-cws','test-meter','test-tail');
const ports=equipmentPorts(item),routes=JSON.stringify(project.routes);
const turned=editEquipment(project,item.id,{meterDisplaySide:'back'});
assert.deepEqual(equipmentPorts(turned.equipment.find(e=>e.id===item.id)),ports);
assert.equal(JSON.stringify(turned.routes),routes,'Display orientation must not change supply pipes.');
const restored=restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[id]:turned}}));
assert.equal(restored.projects[id].equipment.find(e=>e.id===item.id).meterDisplaySide,'back');
assert.throws(()=>editEquipment(project,item.id,{meterDisplaySide:'invalid'}));
for(const rotation of [0,90,180,37]){
 const rotated={...item,rotation},normal=equipmentDragPlane(rotated).normal;
 const target=equipmentDragPosition(rotated,[item.position[0]+.123,item.position[1]+.105,item.position[2]-.217]);
 assert.ok(Math.abs(target.reduce((sum,v,i)=>sum+(v-item.position[i])*normal[i],0))<1e-9,'Wall drag preserves depth even at arbitrary yaw.');
 assert.ok(Math.abs(target[1]-Math.round((item.position[1]+.105)*100)/100)<1e-9);
}
assert.deepEqual(equipmentDragPlane({type:'sofa',rotation:0}).normal,[0,1,0]);
assert.equal(equipmentDragPosition(item,[1,2,3],'floor')[1],item.position[1]);
assert.equal(project.equipment.find(e=>e.id===item.id).meterDisplaySide,undefined);
console.log('PASS 3D manipulation: wall/floor planes, arbitrary rotation depth, display flip independent of ports/pipes, validation, JSON and immutable source');
import {wallGaps,positionAtGap,copyNearby} from '../src/components/vision/placementGeometry.js';
import {createWorkspace,createEmptyProject} from '../src/components/vision/workspaceModel.js';
import {createEquipment} from '../src/components/vision/equipmentModel.js';
{
 const w=createEmptyProject(createWorkspace(),{name:'Контроль зазоров',width:6,depth:6,height:3});
 const p=createEquipment(w.projects[w.activePlanId],'washing-machine',[3,0,3],'washer');
 const washer={...p.equipment[0],size:[.6,.8,.4],rotation:45};
 const geometry={...p.geometry,walls:[p.geometry.walls[0]]};
 const [gap]=wallGaps(geometry,washer);
 assert(Math.abs(gap.distance-(3-.06-.5*Math.SQRT1_2))<1e-8);
 const position=positionAtGap(washer,gap,0);
 assert(wallGaps(geometry,{...washer,position})[0].distance<1e-8);
 const door={wallId:gap.wallId,position:gap.to.x-.75,width:1};
 assert.equal(wallGaps({...geometry,openings:[door]},washer).length,0);
 assert.equal(wallGaps({...geometry,openings:[{...door,position:gap.to.x+.2}]},washer).length,1);
 const equipment=copyNearby(p,p.equipment[0],'independent');
 const restored=restoreWorkspace(JSON.stringify({...w,projects:{...w.projects,[w.activePlanId]:{...p,equipment}}}));
 assert.equal(restored.projects[w.activePlanId].equipment.at(-1).id,'independent');
 assert.equal(p.equipment.length,1);
 console.log('PASS rotated wall clearance, touching face, door offsets and copied item after reload');
}
