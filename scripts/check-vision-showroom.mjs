import assert from 'node:assert/strict';
import {createVisionShowroom} from '../src/components/vision/visionShowroom.js';
import {createVisionBenchmark86} from '../src/components/vision/visionBenchmark86.js';
import {createWorkspace,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {equipmentPorts,equipmentPlacement} from '../src/components/vision/equipmentModel.js';
const old=createVisionBenchmark86(),before=JSON.stringify(old),project=createVisionShowroom();
assert.equal(JSON.stringify(old),before);
const rooms=floorSurfaces(project),area=rooms.reduce((s,r)=>s+r.area,0);assert.ok(area>140&&area<200);assert.equal(rooms.length,7);
for(const e of project.equipment.filter(e=>e.id.startsWith('showroom-')))assert.equal(equipmentPlacement(project,e).valid,true);
assert.equal(project.equipment.filter(e=>e.type==='air-conditioner').length,2);
for(const route of project.routes)for(const [field,point] of [['sourcePort',route.points[0]],['destinationPort',route.points.at(-1)]]){const ref=route[field];if(!ref)continue;const port=equipmentPorts(project.equipment.find(e=>e.id===ref.equipmentId)).find(p=>p.id===ref.portId);assert.deepEqual(point,port.point);}
const workspace=createWorkspace();workspace.projects.showroom=project;workspace.activePlanId='showroom';const restored=restoreWorkspace(JSON.stringify(workspace));assert.equal(restored.projects.showroom.equipment.length,26);assert.equal(restored.activePlanId,'showroom');
console.log(`PASS separate showroom: ${area.toFixed(2)} m², 7 rooms, reusable furniture/AC, equipment containment, linked ports, reload, unchanged old bench`);
