import assert from 'node:assert/strict';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import {insertWaterAssembly,layBasinWaterRoute,moveWaterAssemblyPoint} from '../src/components/vision/waterAssembly.js';
import {equipmentPorts,equipmentIntersections} from '../src/components/vision/equipmentModel.js';
import {projectHydraulicStates} from '../src/components/vision/hydraulicProject.js';
import {setWaterShutoff} from '../src/components/vision/waterNetwork.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {serviceLength} from '../src/components/vision/servicesModel.js';
import {quantitiesCsv,reportQuantities} from '../src/components/vision/projectOutputs.js';
import {routeIsOrthogonal} from '../src/components/vision/orthogonalRoutes.js';
import {routeVisibleInInstallationView} from '../src/components/vision/routeVisibility.js';
const workspace=createExhibitionWorkspace(),id=workspace.activePlanId,base=workspace.projects[id],snapshot=JSON.stringify(base);
let project=base;
for(const system of ['cws','hws']){
 const routeId=`exhibit-${system}-filter-line`,itemId=`test-meter-${system}`,tailId=`test-tail-${system}`,old=project.routes.find(r=>r.id===routeId);
 const result=insertWaterAssembly(project,routeId,`water-water-meter-${system}`,itemId,tailId);
 assert.equal(result.project.equipment.length,project.equipment.length+1);assert.equal(result.project.routes.length,project.routes.length+1);
 project=result.project;
 const before=project.routes.find(r=>r.id===routeId),after=project.routes.find(r=>r.id===tailId),pins=equipmentPorts(result.item);
 assert.deepEqual(before.sourcePort,old.sourcePort);assert.deepEqual(after.destinationPort,old.destinationPort);
 assert.deepEqual(before.points[0],old.points[0]);assert.deepEqual(after.points.at(-1),old.points.at(-1));
 assert.deepEqual(before.points.at(-1),pins.find(p=>p.id==='in').point);assert.deepEqual(after.points[0],pins.find(p=>p.id==='out').point);
 assert.equal(equipmentIntersections(project,result.item).length,0);
 assert.ok(Math.abs(serviceLength(before)+serviceLength(after)-serviceLength(old)-2*Math.abs(result.offset)+.24)<1e-7);
 assert.equal(projectHydraulicStates(project)[`exhibit-${system}-fixture`].status,'available');
 assert.equal(projectHydraulicStates(setWaterShutoff(project,`exhibit-${system}-valve`,true))[`exhibit-${system}-fixture`].status,'isolated');
 assert.ok(quantitiesCsv(project).includes(result.item.name));
 // A manual adjustment preserves the end connections and is serialized as real geometry.
 const point=[...before.points[1]];point[1]-=.05;
 const moved=moveWaterAssemblyPoint(project,routeId,1,point);
 assert.deepEqual(moved.routes.find(r=>r.id===routeId).sourcePort,old.sourcePort);
 assert.deepEqual(moved.routes.find(r=>r.id===routeId).points[0],old.points[0]);
 assert.ok(routeIsOrthogonal(moved.routes.find(r=>r.id===routeId)));
 assert.throws(()=>moveWaterAssemblyPoint(project,routeId,0,point));
}
assert.equal(JSON.stringify(base),snapshot);
const loaded=restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[id]:project}})).projects[id];
for(const s of ['cws','hws'])assert.equal(projectHydraulicStates(loaded)[`exhibit-${s}-fixture`].status,'available');
assert.throws(()=>insertWaterAssembly(base,'exhibit-cws-filter-line','water-water-meter-hws','bad','bad-tail'));
assert.throws(()=>insertWaterAssembly(base,'exhibit-cws-inlet','water-water-meter-cws','bad','bad-tail'));
assert.throws(()=>insertWaterAssembly(base,'exhibit-cws-filter-line','water-water-meter-cws','exhibit-cws-in','bad-tail'));
assert.throws(()=>insertWaterAssembly({...base,routes:base.routes.map(r=>r.id==='exhibit-cws-filter-line'?{...r,installationSections:[{}]}:r)},'exhibit-cws-filter-line','water-water-meter-cws','bad','bad-tail'));
console.log('PASS water assembly: CWS/HWS insertion, collision check, directed ports, isolated branches, immutable source, route lengths, CSV, point editing and JSON');

let handLaid=base;
for(const [system,height,depth] of [['cws',.42,16.63],['hws',.61,16.32]]){
 const kind='pipe-'+system,replaceId=`exhibit-${system}-fixture`,existing=base.routes.find(r=>r.id===replaceId);
 const options={kind,source:existing.sourcePort,basinId:'exhibit-basin',replaceId,diameterMm:16,
  material:'Труба для умывальника',bends:[[8.82,height,depth],[9.54,height,depth]]};
 assert.throws(()=>layBasinWaterRoute(handLaid,{...options,replaceId:undefined,id:'duplicate'}),/занят/);
 if(system==='cws')assert.throws(()=>layBasinWaterRoute(handLaid,{...options,
  source:{equipmentId:'exhibit-manifold',portId:'cws-1'}}),/занят/);
 const updated=layBasinWaterRoute(handLaid,options);
 const run=updated.routes.find(route=>route.id===replaceId);
 assert.equal(updated.routes.length,handLaid.routes.length);
 assert.ok(routeIsOrthogonal(run));
 assert.deepEqual(run.points.at(-1),existing.points.at(-1));
 assert.deepEqual(run.sourcePort,existing.sourcePort);
 assert.deepEqual(run.destinationPort,existing.destinationPort);
 const bend=run.points.findIndex((point,index)=>index>0&&index<run.points.length-1&&point[1]===height);
 const shifted=[...run.points[bend]];shifted[1]+=.12;
 handLaid=moveWaterAssemblyPoint(updated,run.id,bend,shifted);
 const moved=handLaid.routes.find(route=>route.id===replaceId);
 assert.notDeepEqual(moved.points,run.points);
 assert.deepEqual(moved.points[0],run.points[0]);
 assert.deepEqual(moved.points.at(-1),run.points.at(-1));
 assert.ok(routeIsOrthogonal(moved));
 const fresh=layBasinWaterRoute({...handLaid,routes:handLaid.routes.filter(r=>r.id!==replaceId)},
  {...options,replaceId:undefined,id:'manual-'+system});
 assert.equal(projectHydraulicStates(fresh)['manual-'+system].status,'available');
 assert.ok(routeVisibleInInstallationView(fresh.routes.find(r=>r.id==='manual-'+system),'finish'));
}
const reopened=restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[id]:handLaid}})).projects[id];
const quantities=reportQuantities(reopened);
for(const system of ['cws','hws']){
 const routeId=`exhibit-${system}-fixture`;
 const moved=handLaid.routes.find(route=>route.id===routeId);
 assert.deepEqual(reopened.routes.find(route=>route.id===routeId),moved);
 assert.equal(projectHydraulicStates(reopened)[routeId].status,'available');
 assert.equal(quantities.routes.find(route=>route.id===routeId).length,serviceLength(moved));
 assert.ok(quantitiesCsv(reopened).includes(moved.name));
}
assert.equal(JSON.stringify(base),snapshot);
console.log('PASS manual basin runs: both supplies, occupied ports, bends, preserved endpoints, reload and route quantities');
