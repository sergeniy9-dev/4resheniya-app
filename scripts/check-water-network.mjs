import assert from 'node:assert/strict';
import {waterFixture} from './water-network-fixture.mjs';
import {waterNetworkReport,setWaterInlet,setWaterShutoff,validateWaterNetworkFields,equipmentValveClosed} from '../src/components/vision/waterNetwork.js';
import {projectHydraulicStates} from '../src/components/vision/hydraulicProject.js';
import {triggerLeakProtection,resetLeakProtection} from '../src/components/vision/waterProtectionModel.js';
import {restoreWorkspace,duplicateProject,mergeWorkspaceCopies} from '../src/components/vision/workspaceModel.js';
import {equipmentPorts,editEquipment} from '../src/components/vision/equipmentModel.js';
import {createServiceRoute} from '../src/components/vision/servicesModel.js';
import {waterNetworkRows,quantitiesCsv,projectReportHtml} from '../src/components/vision/projectOutputs.js';
import {elevationSvg} from '../src/components/vision/technicalSheets.js';
const w=waterFixture(),id=w.activePlanId,p=w.projects[id],before=JSON.stringify(p);
const states=q=>waterNetworkReport(q).routeStates;
for(const r of ['ci','cm','hi','hm','cs','cb','hs']){
 assert.equal(states(p)[r].status,'available');assert.equal(states(p)[r].flowLMin,null);assert.equal(states(p)[r].pressureAtPoints,null);
}
const closed=setWaterShutoff(p,'cv',true);
for(const r of ['cm','cs','cb'])assert.equal(states(closed)[r].status,'isolated');
for(const r of ['ci','hi','hm','hs'])assert.equal(states(closed)[r].status,'available');
const outlet=setWaterShutoff(p,'man',true,'cws-1');
assert.equal(states(outlet).cs.status,'isolated');assert.equal(states(outlet).cb.status,'available');assert.equal(states(outlet).hs.status,'available');
assert.equal(states(setWaterShutoff(outlet,'man',false,'cws-1')).cs.status,'available');
const alarm=triggerLeakProtection(closed,'sensor');
for(const r of ['cm','cs','cb','hm','hs'])assert.equal(states(alarm)[r].status,'isolated');
assert.equal(equipmentValveClosed(alarm,p.equipment.find(e=>e.id==='hv')),true);
const reset=resetLeakProtection(alarm);
assert.equal(states(reset).cs.status,'isolated','Reset never erases a manual closure');assert.equal(states(reset).hs.status,'available');
assert.equal(JSON.stringify(p),before);assert.strictEqual(closed.routes,p.routes,'Topology commands never rewrite route geometry');
for(const data of [{pressureBar:null,source:'No measurement'},{pressureBar:3,source:''}])assert.equal(states(setWaterInlet(p,'cold',data)).cs.status,'unverified');
assert.equal(states(setWaterInlet(p,'cold',{pressureBar:0,source:'QA'})).cs.status,'no-supply');
assert.equal(projectHydraulicStates(p).cs.mode,'network-topology');assert.equal(projectHydraulicStates(p).lab.mode,'branch-demo');
assert.equal(states({...p,equipment:p.equipment.filter(e=>e.id!=='cold')}).cs.status,'unverified');
for(const change of [r=>({...r,destinationPort:undefined}),r=>({...r,points:[...r.points.slice(0,-1),[9,.2,1]]}),r=>({...r,sourcePort:r.destinationPort,destinationPort:r.sourcePort,points:[...r.points].reverse()})]){
 const bad={...p,routes:p.routes.map(r=>r.id==='cm'?change(r):r)};assert.equal(states(bad).cm.status,'unverified');assert.equal(states(bad).cs.status,'unverified');
}
// An alternate open but unmeasured feed prevents a false claim of isolation.
let alternate={...closed,equipment:[...closed.equipment,{...p.equipment.find(e=>e.id==='cold'),id:'cold2',position:[1,0,5]}]};
const src=equipmentPorts(alternate.equipment.at(-1)).find(q=>q.id==='out'),dst=equipmentPorts(p.equipment.find(e=>e.id==='man')).find(q=>q.id==='cws-in');
alternate=createServiceRoute(alternate,'pipe-cws',[src.point,[dst.point[0],src.point[1],src.point[2]],dst.point],'alternate');
assert.equal(states(alternate).cs.status,'unverified');
alternate=setWaterInlet(alternate,'cold2',{pressureBar:2,source:'QA alternate'});assert.equal(states(alternate).cs.status,'available');
// Cycles without any root do not fabricate availability or hang the traversal.
const cycle={...p,equipment:p.equipment.filter(e=>!e.type.startsWith('water-inlet'))};
const cv=equipmentPorts(cycle.equipment.find(e=>e.id==='cv')),man=equipmentPorts(cycle.equipment.find(e=>e.id==='man'));
const cyc=createServiceRoute(cycle,'pipe-cws',[man.find(q=>q.id==='cws-3').point,cv.find(q=>q.id==='in').point],'cycle');
assert.equal(states(cyc).cs.status,'unverified');
const stored={...w,projects:{...w.projects,[id]:outlet}},restored=restoreWorkspace(JSON.stringify(stored));
assert.deepEqual(restored.projects[id].hydraulics,outlet.hydraulics);assert.equal(states(restored.projects[id]).cs.status,'isolated');
const copy=duplicateProject(restored,id);assert.deepEqual(copy.projects[copy.activePlanId].hydraulics,outlet.hydraulics);
const merged=mergeWorkspaceCopies(restored,stored);assert.deepEqual(merged.projects[merged.activePlanId].hydraulics,outlet.hydraulics);
for(const data of [{pressureBar:-1,source:''},{pressureBar:Infinity,source:''},{pressureBar:3,source:7}])assert.throws(()=>setWaterInlet(p,'cold',data));
assert.throws(()=>setWaterShutoff(p,'sink',true));assert.throws(()=>setWaterShutoff(p,'man',true,'cws-100'));
assert.throws(()=>validateWaterNetworkFields({shutoffs:{'[invalid':true}}));
assert.throws(()=>validateWaterNetworkFields({shutoffs:{cv:1}}));
const longKey=JSON.stringify(['a'.repeat(120),'b'.repeat(120)]);assert.equal(validateWaterNetworkFields({shutoffs:{[longKey]:true}}).shutoffs[longKey],true);
const badSave=structuredClone(stored);badSave.projects[id].hydraulics.shutoffs.cv='closed';assert.throws(()=>restoreWorkspace(JSON.stringify(badSave)));
const html=projectReportHtml(setWaterInlet(outlet,'cold',{pressureBar:null,source:'<script>QA</script>'}));
assert.ok(html.includes('&lt;script&gt;QA&lt;/script&gt;'));assert.ok(!html.includes('<script>QA</script>'));
assert.ok(quantitiesCsv(outlet).includes('Связность ветви'));assert.ok(waterNetworkRows(outlet).some(row=>row.includes('isolated')));
assert.ok(waterNetworkRows(outlet).some(row=>row.includes('Не рассчитаны')));
const elevation=elevationSvg(closed,'w1',2);assert.ok(elevation.includes('отсечено краном'));assert.ok(elevation.includes('расход/напор не рассчитаны'));assert.ok(!elevation.includes('перед потребителем — бар'));
const moved=editEquipment(p,'stack',{position:[8,0,6]});const waste=moved.routes.find(r=>r.id==='waste');
assert.deepEqual(waste.points.at(-1),equipmentPorts(moved.equipment.find(e=>e.id==='stack')).find(q=>q.id==='branch').point);
console.log('PASS water topology: exact directed ports, alternate feeds/cycles, unknown pressure, valves/outlets/leak reset, immutable traces, reload/copy/import, unsafe input, stack tracking and escaped reports; no numerical network solution');
