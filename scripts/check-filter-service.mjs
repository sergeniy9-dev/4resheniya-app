import assert from 'node:assert/strict';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import {filterServiceState,serviceFilter} from '../src/components/vision/waterMaintenance.js';
import {setWaterShutoff,waterNetworkReport} from '../src/components/vision/waterNetwork.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
const workspace=createExhibitionWorkspace(),id=workspace.activePlanId,original=workspace.projects[id],before=JSON.stringify(original),filter='exhibit-cws-filter';
assert.throws(()=>serviceFilter(original,filter,'drain'),/перекройте/);
let p=setWaterShutoff(original,'exhibit-cws-valve',true);
assert.throws(()=>serviceFilter(p,filter,'open'),/сброс/);
p=serviceFilter(p,filter,'drain');
for(let i=0;i<4;i++){
 p=serviceFilter(p,filter,'step');const state=filterServiceState(p,filter);
 assert.ok(Math.abs(state.remainingL+state.spilledL-.4)<1e-9);
}
assert.equal(filterServiceState(p,filter).released,true);
p=serviceFilter(p,filter,'open');
assert.equal(waterNetworkReport(p).routeStates['exhibit-cws-fixture'].status,'isolated');
assert.equal(waterNetworkReport(p).routeStates['exhibit-hws-fixture'].status,'available');
assert.throws(()=>setWaterShutoff(p,'exhibit-cws-valve',false),/соберите/);
const restored=restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[id]:p}})).projects[id];
assert.deepEqual(restored.hydraulics.maintenance,p.hydraulics.maintenance);
p=serviceFilter(restored,filter,'assemble');p=serviceFilter(p,filter,'close-drain');
p=setWaterShutoff(p,'exhibit-cws-valve',false);p=serviceFilter(p,filter,'charge');
assert.equal(filterServiceState(p,filter).remainingL,.4);
assert.equal(filterServiceState(p,filter).spilledL,.4);
assert.equal(JSON.stringify(original),before);
console.log('PASS filter service: isolation, residual-volume conservation, disassembly guard, independent HWS, refill, journal and reload');
