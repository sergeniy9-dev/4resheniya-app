import assert from 'node:assert/strict';
import {createVisionShowroom} from '../src/components/vision/visionShowroom.js';
import {equipmentPorts,editEquipment,replaceBathtubWithCorner} from '../src/components/vision/equipmentModel.js';
import {createWorkspace,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
let p=createVisionShowroom();const before=structuredClone(p),id='b86-eq-bathtub';
const item=p.equipment.find(e=>e.id===id);
assert.equal(item.type,'bathtub-corner');
const linked=p.routes.filter(r=>r.destinationPort?.equipmentId===id);
assert.equal(linked.length,2);
for(const r of linked)assert.deepEqual(r.points.at(-1),equipmentPorts(item).find(port=>port.id===r.destinationPort.portId).point);
p=editEquipment(p,id,{position:[item.position[0]+.2,0,item.position[2]+.15]});
for(const r of linked){
 const moved=p.routes.find(v=>v.id===r.id);
 assert.equal(moved.points.length,r.points.length,'Movement does not insert route points');
 assert.deepEqual(moved.points.at(-1),equipmentPorts(p.equipment.find(e=>e.id===id)).find(port=>port.id===r.destinationPort.portId).point);
 assert.deepEqual(moved.points[0],r.points[0]);
 for(let i=1;i<moved.points.length;i++)assert.ok(moved.points[i].filter((v,a)=>Math.abs(v-moved.points[i-1][a])>1e-7).length<=1,'Factory water approaches remain orthogonal');
}
assert.deepEqual(before,createVisionShowroom(),'factory deterministic; original immutable');
p=replaceBathtubWithCorner(p,id);
assert.throws(()=>editEquipment(p,id,{type:'sofa'}),/порт/);
const w=createWorkspace();w.projects[w.activePlanId]=p;
const loaded=restoreWorkspace(JSON.stringify(w)).projects[w.activePlanId];
assert.equal(loaded.equipment.find(e=>e.id===id).type,'bathtub-corner');
for(const r of p.routes.filter(r=>r.destinationPort?.equipmentId===id))assert.deepEqual(loaded.routes.find(v=>v.id===r.id).destinationPort,r.destinationPort);
console.log('PASS corner bathtub: exact showroom ports, linked move without extra points, replacement, incompatible swap rejected, persistence');
