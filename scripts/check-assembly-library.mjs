import assert from 'node:assert/strict';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import {createWorkspace,createEmptyProject,restoreWorkspace,routeLength} from '../src/components/vision/workspaceModel.js';
import {insertWaterAssembly} from '../src/components/vision/waterAssembly.js';
import {assemblyPose,previewAssembly,assemblySnapshot,insertAssembly} from '../src/components/vision/assemblyLibrary.js';
import {assemblyRows,reportQuantities} from '../src/components/vision/projectOutputs.js';
import {waterNetworkReport,setWaterInlet} from '../src/components/vision/waterNetwork.js';
const w=createExhibitionWorkspace();
let p=w.projects[w.activePlanId];
for(const kind of ['cws','hws'])p=insertWaterAssembly(p,'exhibit-'+kind+'-filter-line','water-water-meter-'+kind,'meter-'+kind,'tail-'+kind).project;
const ids=p.equipment.filter(e=>/^(meter-|exhibit-(water-board|manifold|cws-|hws-))/.test(e.id)).map(e=>e.id);
const source=JSON.stringify(p);
const template=assemblySnapshot(p,ids,'Щит №1');
assert.equal(template.equipment.length,10);
assert.equal(template.routes.length,8);
assert.equal(template.external.length,3);
const dst=createEmptyProject(createWorkspace(),{name:'Другая квартира',width:10,depth:8,height:3});
const id=dst.activePlanId,room=dst.projects[id];
const {first,...patch}=insertAssembly(room,template,4,4);
dst.projects[id]={...room,...patch};
const saved=restoreWorkspace(JSON.stringify(dst)).projects[id];
assert.equal(assemblyRows(saved).length,18);
assert.equal(reportQuantities(saved).routes.length,8);
const initial=waterNetworkReport(saved);
for(const r of saved.routes)assert.equal(initial.routeStates[r.id].status,'unverified');
let commissioned=saved;
for(const e of saved.equipment.filter(e=>/^water-inlet-/.test(e.type))){
 commissioned=setWaterInlet(commissioned,e.id,{pressureBar:2,source:'Test'});
}
const network=waterNetworkReport(commissioned);
for(const [i,r] of saved.routes.entries()){
 assert.equal(network.routeStates[r.id].status,'available',r.name);
 assert(Math.abs(routeLength(r)-routeLength(template.routes[i]))<1e-6);
 assert(!p.routes.some(old=>old.id===r.id));
}
assert.throws(()=>insertAssembly(saved,template,4,4));
assert.throws(()=>insertAssembly(saved,template,0,0));
const second=insertAssembly(saved,template,7,5);
assert.equal(second.equipment.length,20);
assert.equal(new Set(second.routes.map(r=>r.id)).size,16);
assert.notEqual(first,second.first);
assert.equal(JSON.stringify(p),source);
console.log('PASS water board: 10 items, 8 connected pipes, 3 external ends, 2 meters, quantities, independent copies, reload and collision checks');

for(const [x,z] of [[.2,4],[9.8,4],[5,.2],[5,7.8]]){
 const pose=assemblyPose(room.geometry,template,x,z,0,true);
 assert(pose.wall);
 const ghost=previewAssembly(room,template,pose);
 assert(ghost.patch,ghost.error);
 const moved=restoreWorkspace(JSON.stringify({...dst,projects:{...dst.projects,[id]:{...room,equipment:ghost.patch.equipment,routes:ghost.patch.routes,devices:ghost.patch.devices}}})).projects[id];
 assert.equal(assemblyRows(moved).length,18);
 let tested=moved;
 for(const e of moved.equipment.filter(e=>/^water-inlet-/.test(e.type)))tested=setWaterInlet(tested,e.id,{pressureBar:2,source:'Test'});
 const report=waterNetworkReport(tested);
 for(const [i,r] of moved.routes.entries()){
  assert.equal(report.routeStates[r.id].status,'available');
  assert(Math.abs(routeLength(r)-routeLength(template.routes[i]))<1e-6);
 }
}
console.log('PASS all four walls, rotated pipes, restored network and quantities');
