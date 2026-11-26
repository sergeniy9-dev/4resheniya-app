import assert from 'node:assert/strict';
import {createDrainageBenchmark,addDrainageBenchmark} from '../src/components/vision/drainageBenchmark.js';
import {drainageNetwork,selectedDrainageNode,drainageReportRows} from '../src/components/vision/drainageNodes.js';
import {editEquipment,equipmentPort} from '../src/components/vision/equipmentModel.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import {WORKSPACE_VERSION,restoreWorkspace,duplicateProject,routeLength} from '../src/components/vision/workspaceModel.js';
import {quantitiesCsv,projectReportHtml,reportQuantities} from '../src/components/vision/projectOutputs.js';
import {engineeringReadiness} from '../src/components/vision/engineeringReadiness.js';
import {createFloorPourBenchmark} from '../src/components/vision/floorPourBenchmark.js';
import {showerSection} from '../src/components/vision/showerAssembly.js';
import {showerFloorReference} from '../src/components/vision/showerPlacement.js';

const p=createDrainageBenchmark(),before=JSON.stringify(p),node=q=>selectedDrainageNode(drainageNetwork(q),{type:'equipment',id:'drain-lab-ac'});
const patch=(id,value)=>({...p,routes:p.routes.map(r=>r.id===id?{...r,...value}:r)});
const n=node(p),net=drainageNetwork(p);
assert.equal(n.routes.length,3);assert.equal(n.items.length,4);assert.equal(n.state,'linked');assert.equal(n.topologyConnected,true);
assert.equal(n.lengthM,p.routes.reduce((sum,r)=>sum+routeLength(r),0));
assert.ok(n.unknown.some(m=>m.includes('Гидрозатвор')));assert.ok(n.unknown.some(m=>m.includes('напору')));assert.ok(n.unknown.some(m=>m.includes('питания')));
assert.ok(Math.abs(net.routes[0].segments[0].slopePct-2.4)<1e-8);
assert.ok(Math.abs(net.routes[1].liftM-.56)<1e-8);assert.equal(net.routes[1].errors.length,0,'Pumped uphill/flat segments are not gravity errors');
assert.equal(net.routes[2].segments.at(-1).status,'vertical');assert.equal(net.routes[2].errors.length,0);
assert.equal(selectedDrainageNode(net,null),null);assert.equal(selectedDrainageNode(net,{type:'wall',id:'w1'}),null);
assert.equal(selectedDrainageNode(net,{type:'route',id:p.routes[1].id}).lengthM,n.lengthM);
const gravity=p.routes[0],pump=p.equipment[1],receiver=p.equipment[2];
for(const endpoint of ['sourcePort','destinationPort']){
 const free=node(patch(gravity.id,{[endpoint]:null}));assert.equal(free.topologyConnected,false);assert.equal(free.state,'incomplete');
 const invalid=selectedDrainageNode(drainageNetwork(patch(gravity.id,{[endpoint]:{equipmentId:'missing',portId:'in'}})),{type:'route',id:gravity.id});assert.equal(invalid.state,'error');
}
const stale=node(patch(gravity.id,{points:gravity.points.map((pt,i)=>i===0?[pt[0]+.00001,pt[1],pt[2]]:pt)}));assert.ok(stale.errors.some(m=>m.includes('устарела')));
for(const points of [gravity.points.map(pt=>[pt[0],gravity.points[0][1],pt[2]]),gravity.points.map((pt,i)=>[pt[0],gravity.points[0][1]+i*.01,pt[2]])])assert.ok(node(patch(gravity.id,{points})).errors.some(m=>m.includes('Самотёк')));
assert.throws(()=>editServiceRoute(p,gravity.id,{purpose:'condensate-pumped'}),/самотёчн/);
assert.throws(()=>editServiceRoute(p,p.routes[1].id,{purpose:'wastewater'}),/напорного/);
assert.throws(()=>editServiceRoute(p,p.routes[2].id,{purpose:'condensate-gravity'}),/бытовой/);
assert.throws(()=>editEquipment(p,pump.id,{type:'condensate-receiver'}),/отвод бытовой/,'Same in/out IDs must not bypass role validation');
assert.throws(()=>createServiceRoute(p,'pipe-sewer',[gravity.points[0],equipmentPort(p.equipment[3],'branch').point],'bad-direct',{purpose:'condensate-gravity'}),/стояка/);
const noPump=patch(p.routes[1].id,{sourcePort:null});assert.ok(drainageNetwork(noPump).routes[1].unknown.some(m=>m.includes('не начинается')));
const multiple={...p,routes:[...p.routes,{...gravity,id:'duplicate'}]};assert.equal(node(multiple).state,'error');assert.ok(node(multiple).errors.some(m=>m.includes('один порт')));
const loop={...p,routes:[{...p.routes[1],id:'cycle',destinationPort:{equipmentId:pump.id,portId:'in'}}]};
assert.ok(drainageNetwork(loop).routes[0].errors.some(m=>m.includes('цикл')));
const changed=editEquipment({...p,routes:p.routes.map(r=>({...r,hiddenWorkStatus:'accepted',hiddenWorkAct:'Учебный акт'}))},pump.id,{rotation:90,position:[2.1,2.05,.9],size:[.36,.18,.16]});
for(const r of changed.routes.slice(0,2)){
 const field=r.id===gravity.id?'destinationPort':'sourcePort',point=field==='sourcePort'?r.points[0]:r.points.at(-1);
 assert.deepEqual(point,equipmentPort(changed.equipment[1],r[field].portId).point);assert.equal(r.hiddenWorkStatus,'planned');assert.equal(r.hiddenWorkAct,'Учебный акт');
}
assert.equal(drainageNetwork(changed).routes[0].destination.status,'connected');
const w={version:WORKSPACE_VERSION,activePlanId:'qa',projects:{qa:p}},loaded=restoreWorkspace(JSON.stringify(w));
assert.equal(node(loaded.projects.qa).lengthM,n.lengthM);assert.equal(node(loaded.projects.qa).state,'linked');
const copy=duplicateProject(loaded,'qa');assert.equal(node(copy.projects[copy.activePlanId]).lengthM,n.lengthM);assert.deepEqual(copy.projects[copy.activePlanId].routes,p.routes);
const invalidImport=restoreWorkspace(JSON.stringify({...w,projects:{qa:patch(gravity.id,{destinationPort:{equipmentId:'missing',portId:'in'}})}}));
assert.equal(selectedDrainageNode(drainageNetwork(invalidImport.projects.qa),{type:'route',id:gravity.id}).state,'error','Import preserves broken references for repair, never deletes them silently');
const next=addDrainageBenchmark(loaded);assert.equal(JSON.stringify(next.projects.qa),JSON.stringify(loaded.projects.qa));assert.notEqual(next.activePlanId,'qa');assert.throws(()=>addDrainageBenchmark(loaded,1),/места/);
assert.equal(quantitiesCsv(p).includes('Узел отвода'),true);assert.equal(projectReportHtml(p).includes('Узлы отвода'),true);
assert.equal(drainageReportRows(p).filter(r=>r[0]==='Узел отвода').length,3);
assert.ok(engineeringReadiness(patch(gravity.id,{sourcePort:{equipmentId:'missing',portId:'in'}})).items.some(i=>i.id===gravity.id&&i.status==='error'));
const q=JSON.stringify(reportQuantities(p));drainageReportRows(p);node(p);assert.equal(JSON.stringify(reportQuantities(p)),q);assert.equal(JSON.stringify(p),before);
// Shower source: compute from the existing assembly/datum, not a nearby vertex.
let showerProject=createFloorPourBenchmark();const shower=showerProject.finishes.showerAssemblies[0],outlet=showerSection(shower,showerFloorReference(shower,showerProject.surfaceFinishes).referenceMm).outlet;
showerProject=createServiceRoute(showerProject,'pipe-sewer',[outlet,[outlet[0]+.3,outlet[1]-.01,outlet[2]]],'qa-trap',{purpose:'wastewater',orthogonal:false});
showerProject=editServiceRoute(showerProject,'qa-trap',{sourceShowerId:shower.id});
showerProject={...showerProject,finishes:{...showerProject.finishes,showerAssemblies:[{...shower,routeId:'qa-trap'}]}};
assert.equal(drainageNetwork(showerProject).routes.find(r=>r.id==='qa-trap').source.status,'connected');
assert.ok(selectedDrainageNode(drainageNetwork(showerProject),{type:'floor',id:shower.surfaceId}).routes.some(r=>r.id==='qa-trap'));
const shifted={...showerProject,finishes:{...showerProject.finishes,showerAssemblies:[{...shower,routeId:'qa-trap',x:shower.x+.01}]}};
assert.equal(drainageNetwork(shifted).routes.find(r=>r.id==='qa-trap').source.status,'error');
console.log('PASS drainage nodes: real port roles, source/receiver/pump/riser, profile and lift, missing/stale/ambiguous/cyclic links, move/rotate/resize and act invalidation, restore/copy, shower datum, read-only quantities and exports');
