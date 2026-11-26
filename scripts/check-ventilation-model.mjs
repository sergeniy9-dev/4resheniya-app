import assert from 'node:assert/strict';
import {roundDuctLoss,evaluateVentilation,newVentilationBranch,validateVentilation,roomAirflowsFromRoutes,ventilationReportRows,ventilationTerminal} from '../src/components/vision/ventilationModel.js';
import {createVentilationBenchmark,createClimateBenchmark,addClimateBenchmark} from '../src/components/vision/climateBenchmark.js';
import {calculateClimate,validateClimate,rebindClimate} from '../src/components/vision/climateModel.js';
import {createWorkspace,restoreWorkspace,duplicateProject,mergeWorkspaceCopies,WORKSPACE_VERSION} from '../src/components/vision/workspaceModel.js';
import {createEquipment,equipmentPorts,editEquipment} from '../src/components/vision/equipmentModel.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import {setDoorAngle} from '../src/components/vision/doorCommands.js';
import {quantitiesCsv,projectReportHtml} from '../src/components/vision/projectOutputs.js';
import {engineeringReadiness} from '../src/components/vision/engineeringReadiness.js';
import {ceilingContainsPoint,newCeilingMount} from '../src/components/vision/ceilingSystem.js';
import {applyCeilingVentilation,previewCeilingVent} from '../src/components/vision/ceilingVentRelocation.js';
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const base={diameterMm:100,lengthM:10,flowM3h:.15*Math.PI*.1**2/4*3600,roughnessMm:.09,lossK:2,densityKgM3:1.2,viscosityPaS:.000018};
const laminar=roundDuctLoss(base);assert.equal(laminar.status,'calculated');near(laminar.reynolds,1000);near(laminar.frictionFactor,.064);near(laminar.straightLossPa,.0864);near(laminar.localLossPa,.027);near(laminar.totalLossPa,.1134);
const turbulent=roundDuctLoss({...base,flowM3h:100});assert.equal(turbulent.regime,'turbulent');const x=1/Math.sqrt(turbulent.frictionFactor);near(x+2*Math.log10(.00009/(3.7*.1)+2.51*x/turbulent.reynolds),0);near(turbulent.totalLossPa,turbulent.localLossPa+turbulent.straightLossPa);
const transition=roundDuctLoss({...base,flowM3h:base.flowM3h*3});assert.equal(transition.status,'transition');assert.equal(transition.totalLossPa,null);
const zero=roundDuctLoss({...base,flowM3h:0});near(zero.totalLossPa,0);assert.equal(roundDuctLoss({...base,roughnessMm:null}).status,'incomplete');assert.equal(roundDuctLoss({...base,diameterMm:5,roughnessMm:1}).totalLossPa,null);assert.equal(roundDuctLoss({...base,flowM3h:10000}).totalLossPa,null);
const p=createVentilationBenchmark(),snapshot=JSON.stringify(p),report=evaluateVentilation(p),balance=calculateClimate(p);assert.equal(report.status,'calculated');assert.equal(report.branches.length,7);assert.equal(balance.status,'calculated');assert.equal(JSON.stringify(p),snapshot,'Calculation must be read-only');
for(const r of balance.rooms){const original=p.climate.rooms.find(z=>z.roomId===r.roomId);near(r.supplyM3h,original.supplyM3h);near(r.exhaustM3h,original.exhaustM3h);near(r.massResidualM3h,0,1e-4);near(r.energyResidualW,0,1e-4);}
const first=p.climate.ventilation.branches[0],supply=p.climate.ventilation.branches.find(b=>p.routes.find(r=>r.id===b.routeId).purpose==='supply');
const changed=fn=>{const q=structuredClone(p);fn(q);return q;};
for(const modify of [q=>q.routes.find(r=>r.id===first.routeId).diameterMm+=10,q=>q.routes.find(r=>r.id===first.routeId).points[1][0]+=.1,q=>q.routes.find(r=>r.id===first.routeId).purpose='supply',q=>q.routes=q.routes.filter(r=>r.id!==first.routeId),q=>q.equipment=q.equipment.filter(e=>e.id!==report.branches[0].terminalId),q=>q.climate.ventilation.branches[0].flowM3h=null,q=>q.climate.ventilation.branches[0].source='',q=>q.routes.push({...q.routes.find(r=>r.id===first.routeId),id:'competing-duct'})])assert.equal(calculateClimate(changed(modify)).status,'incomplete','No stale or duplicate terminal rate');
const noFriction=changed(q=>q.climate.ventilation.branches[0].roughnessMm=null);assert.equal(calculateClimate(noFriction).status,'calculated','Prescribed rate is separate from pressure-loss knowledge');assert.equal(evaluateVentilation(noFriction).branches[0].loss.totalLossPa,null);
assert.equal(evaluateVentilation(changed(q=>q.climate.ventilation.branches[0].diameterIsInternal=false)).branches[0].loss.totalLossPa,null);assert.equal(evaluateVentilation(changed(q=>q.climate.air.source='')).branches[0].loss.totalLossPa,null);
const reserve=changed(q=>q.climate.rooms.filter(r=>r.airflowMode==='routes').forEach(r=>{r.supplyM3h=null;r.exhaustM3h=null;r.supplyC=null;}));assert.equal(calculateClimate(reserve).status,'calculated','Route mode must not depend on manual reserve numbers');
const shut=changed(q=>q.climate=setDoorAngle(q,'b86-door-bath',0));assert.equal(evaluateVentilation(shut).status,'calculated','Angle does not stale duct geometry');assert.equal(calculateClimate(shut).status,'calculated');
const rebind=changed(q=>q.geometry.openings[0].position+=.01);rebind.climate=rebindClimate(rebind);assert.deepEqual(rebind.climate.ventilation,p.climate.ventilation);
const bad=changed(q=>q.climate.ventilation.branches.push({...first}));assert.throws(()=>validateClimate(bad.climate));assert.throws(()=>validateVentilation({...p.climate.ventilation,viscosityPaS:NaN}));assert.throws(()=>validateClimate({...p.climate,rooms:p.climate.rooms.map(r=>({...r,airflowMode:'automatic-fan'}))}));
// An extra explicitly placed terminal cannot be silently treated as zero.
let extra=createEquipment(p,'air-terminal-exhaust',[18.8,2.7,2.3],'extra-unknown-terminal');assert.equal(calculateClimate(extra).status,'incomplete');
const staleMove=editEquipment(p,report.branches[0].terminalId,{position:[18.8,2.7,2.3]});assert.equal(calculateClimate(staleMove).status,'incomplete','Following the port is not automatic approval of prior loss data');
// Correct new-route creation is possible before its purpose is edited afterward.
let made=createEquipment(createClimateBenchmark(),'air-terminal-supply',[9.5,2.7,1.6],'new-grille');const port=equipmentPorts(made.equipment.at(-1))[0];
assert.throws(()=>createServiceRoute(made,'vent',[[9.5,2.75,1],port.point],'bad-direction'),/Приточная решётка/);
made=createServiceRoute(made,'vent',[[9.5,2.75,1],port.point],'new-duct',{purpose:'supply'});assert.equal(newVentilationBranch(made,'new-duct').diameterIsInternal,false);assert.throws(()=>editServiceRoute(made,'new-duct',{purpose:'exhaust'}),/Приточная решётка/);
assert.throws(()=>newVentilationBranch(p,p.routes.find(r=>r.kind!=='vent').id));
// Weighted supply temperature across two independent known terminal rates.
const v=structuredClone(report);const room=p.climate.rooms.find(r=>r.roomId===supply.roomId);v.branches=v.branches.filter(b=>b.roomId!==room.roomId);v.branches.push({roomId:room.roomId,purpose:'supply',bindingStatus:'bound',flowM3h:30,supplyC:18,terminalId:p.equipment.find(e=>e.id===report.branches.find(b=>b.routeId===supply.routeId).terminalId).id},{roomId:room.roomId,purpose:'supply',bindingStatus:'bound',flowM3h:90,supplyC:22,terminalId:'weighted-independent'});const derived=roomAirflowsFromRoutes(p,p.climate,v).rooms.find(r=>r.roomId===room.roomId);near(derived.supplyM3h,120);near(derived.supplyC,21);
let w=createWorkspace();w.projects.lab=p;w.activePlanId='lab';const restored=restoreWorkspace(JSON.stringify(w));assert.equal(restored.version,WORKSPACE_VERSION);assert.deepEqual(restored.projects.lab.climate,p.climate);assert.equal(evaluateVentilation(restored.projects.lab).status,'calculated');assert.equal(calculateClimate(restored.projects.lab).status,'calculated');
const copy=duplicateProject(restored,'lab');assert.equal(calculateClimate(copy.projects[copy.activePlanId]).status,'calculated');const imported=mergeWorkspaceCopies(createWorkspace(),restored);assert.ok(Object.values(imported.projects).some(q=>q.climate?.ventilation&&evaluateVentilation(q).status==='calculated'));
const old=createWorkspace();old.version=10;old.projects.lab=createClimateBenchmark();old.activePlanId='lab';const oldSnapshot=structuredClone(old.projects.lab.climate);const migration=restoreWorkspace(JSON.stringify(old));assert.deepEqual(migration.projects.lab.climate,oldSnapshot);assert.equal(migration.projects.lab.climate.ventilation,undefined);assert.equal(calculateClimate(migration.projects.lab).status,'calculated');
const prior=JSON.stringify(w),added=addClimateBenchmark(w);assert.equal(JSON.stringify(w),prior);assert.equal(added.projects.lab,w.projects.lab);assert.equal(evaluateVentilation(added.projects[added.activePlanId]).status,'calculated');
assert.ok(ventilationReportRows(p).some(row=>row.includes('Внутренний круглый')));assert.match(quantitiesCsv(p),/Ветвь вентиляции/);assert.match(projectReportHtml(p),/f Дарси/);const escaped=changed(q=>q.climate.ventilation.branches[0].source='<img src=x onerror=alert(1)>');assert.match(projectReportHtml(escaped),/&lt;img/);
assert.ok(engineeringReadiness(p).items.some(i=>i.message.includes('задан и связан')));assert.ok(engineeringReadiness(noFriction).items.some(i=>i.status==='review'&&i.id===first.routeId));
const mounted=structuredClone(p);
const routeIds=['Кабинет','Постирочная'].map(name=>mounted.routes.find(route=>route.kind==='vent'&&route.purpose&&route.name.includes(name)).id);
const hosts=new Set();
for (const id of routeIds) {
 const route=mounted.routes.find(item=>item.id===id),terminal=ventilationTerminal(mounted,route);
 const [x,,z]=terminal.port.point,ceiling=mounted.ceilings.find(item=>ceilingContainsPoint(item,{x,z}));
 hosts.add(ceiling.id);
 ceiling.mounts.push({...newCeilingMount(`vent-${route.purpose}`,'vent'),x,z,openingMm:route.diameterMm+40,routeId:id});
}
const lower=mounted.ceilings.map(item=>hosts.has(item.id)?{...item,bottom:item.bottom-.1}:item);
for (const id of routeIds) assert.deepEqual(previewCeilingVent(mounted,lower,id).conflicts,[]);
const moved=applyCeilingVentilation(mounted,lower,routeIds);
for (const id of routeIds) {
 const before=mounted.routes.find(item=>item.id===id),after=moved.routes.find(item=>item.id===id);
 assert.deepEqual(ventilationTerminal(moved,after).errors,[]);
 const trunk=points=>before.purpose==='supply'?points.slice(0,-1):points.slice(1);
 assert.deepEqual(trunk(before.points),trunk(after.points));
 assert.deepEqual([after.sourcePort,after.destinationPort],[before.sourcePort,before.destinationPort]);
 const oldRow=evaluateVentilation(mounted).branches.find(item=>item.routeId===id),row=evaluateVentilation(moved).branches.find(item=>item.routeId===id);
 assert.equal(row.bindingStatus,'bound');near(row.lengthM-oldRow.lengthM,.1);assert.equal(row.lossK,oldRow.lossK);assert.ok(row.loss.totalLossPa>oldRow.loss.totalLossPa);
}
const narrowed=lower.map(item=>({...item,mounts:item.mounts.map(mount=>mount.routeId===routeIds[0]?{...mount,openingMm:50}:mount)}));
assert.throws(()=>applyCeilingVentilation(mounted,narrowed,routeIds),/отверстие/);
const stale=structuredClone(mounted);
stale.climate.ventilation.branches.find(item=>item.routeId===routeIds[0]).signature='old';
assert.equal(previewCeilingVent(stale,lower,routeIds[0]).calculation,'review');
assert.equal(evaluateVentilation(applyCeilingVentilation(stale,lower,[routeIds[0]])).branches.find(item=>item.routeId===routeIds[0]).bindingStatus,'incomplete');
w.projects.lab=moved;
const movedReloaded=restoreWorkspace(JSON.stringify(w)).projects.lab;
assert.deepEqual(movedReloaded.climate,moved.climate);
assert.deepEqual(movedReloaded.equipment,moved.equipment);
assert.deepEqual(movedReloaded.routes,moved.routes);
console.log('PASS ventilation: analytical laminar/Colebrook losses, transition/unknown/inner-diameter guards, explicit terminal roles+creation, read-only route aggregation, no stale/double/unknown flow, door independence, library10->11/copy/import/CSV/HTML, non-destructive demo');
