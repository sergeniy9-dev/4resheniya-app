import assert from 'node:assert/strict';
import { createExhibitionWorkspace } from '../src/components/vision/visionExhibition.js';
import { addExhibitionBathroomDrain, upgradeExhibitionBathroom } from '../src/components/vision/exhibitionBathroom.js';
import { restoreWorkspace } from '../src/components/vision/workspaceModel.js';
import { floorConstructionReport } from '../src/components/vision/floorConstruction.js';
import { createFloorPourBenchmark } from '../src/components/vision/floorPourBenchmark.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { showerChecks } from '../src/components/vision/showerAssembly.js';
import { drainageNetwork } from '../src/components/vision/drainageNodes.js';
import { moveFirstPerson, planCenterOffset, walkFloorHeight } from '../src/components/vision/firstPersonNavigation.js';
import { equipmentDimensions, equipmentIntersections } from '../src/components/vision/equipmentModel.js';
import { quantitiesCsv, projectReportHtml } from '../src/components/vision/projectOutputs.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`);
const workspace = createExhibitionWorkspace();
const original = workspace.projects[workspace.activePlanId];
const draft = addExhibitionBathroomDrain(original);
const restored = restoreWorkspace(JSON.stringify({
  ...workspace, projects:{...workspace.projects,[workspace.activePlanId]:draft},
}));
const project = restored.projects[restored.activePlanId];
const shower = project.finishes.showerAssemblies[0];
const plan = {...project.geometry, floorSurfaces:floorSurfaces(project), surfaceFinishes:project.surfaceFinishes, routes:project.routes};
const bathroom = floorConstructionReport(project).find(room => room.surfaceId === shower.surfaceId);
const report = showerChecks(shower, plan);
const drain = drainageNetwork(project).routes.find(route => route.id === shower.routeId);
assert.equal(report.connection.status, 'linked');
assert.deepEqual(report.issues, []);
assert.equal(report.envelope.status, 'geometry-checked');
assert.ok(report.envelope.intervals.flatMap(interval => interval.ends).every(end => end.bottomGapMm >= 0 && end.topGapMm >= 0));
assert.equal(report.wetNode.quantities.drainCount, 1);
assert.equal(drain.source.status, 'connected');
assert.equal(drain.destination.status, 'connected');
assert.deepEqual(drain.errors, []);
near(drain.segments[0].slopePct, 2);
near(bathroom.levels.finishedMm, 0);
near(bathroom.excludedAreaM2, 1.44);
near(walkFloorHeight([shower], 16.9, 1.4, plan), walkFloorHeight([shower], 16.9, 1.5, plan));
near(walkFloorHeight([shower], 16.9, .2, plan), .011);
assert.match(quantitiesCsv(project), /Трап душевой → стояк гостевого санузла/);
assert.match(projectReportHtml(project), /Трап душевой → стояк гостевого санузла/);

const offset = planCenterOffset(plan);
const equipment = project.equipment.map(item => ({...item, size:equipmentDimensions(item)}));
const move = (x,z,dx,dz,items=equipment) => {
  const point = moveFirstPerson(plan,{x:x-offset.x,z:z-offset.z},{x:dx,z:dz},.18,items,[shower]);
  return {x:point.x+offset.x,z:point.z+offset.z};
};
const entry = move(16.9, 1.65, 0, -.45);
near(entry.z, 1.2);
assert.ok(move(18.05, .96, -.8, 0).x > 17.68, 'Glass blocks a crossing in the actual bathroom');
const bath = equipment.find(item => item.id === 'b86-eq-bathtub');
assert.equal(bath.type, 'bathtub-corner');
assert.deepEqual(equipmentIntersections(project,bath),[]);
near(move(14.4,1.67,-.71,0,[bath]).x,13.69);
assert.ok(move(14.4,1.67,-1.95,0,[bath]).x > 12.78, 'Diagonal bath rim still blocks the walk');
near(move(12.43,2.18,0,-.58,[{...bath,rotation:90}]).z,1.6);
assert.ok(move(12.43,2.18,0,-1.8,[{...bath,rotation:90}]).z>.56, 'Rotated bath rim still blocks the walk');

const legacy = createFloorPourBenchmark();
assert.ok(upgradeExhibitionBathroom(legacy).finishes.showerAssemblies[0].routeId);
const customised = {
  ...legacy,
  surfaceFinishes:legacy.surfaceFinishes.map(item => item.surfaceId === shower.surfaceId ?
    {...item, construction:{...item.construction, note:'Ручная правка'}} : item),
};
assert.equal(upgradeExhibitionBathroom(customised),customised);
assert.equal(addExhibitionBathroomDrain(project),project);
console.log('PASS exhibition bathroom: trap and exact riser link, falling embedded pipe, shared threshold, net quantities, shower entry and glass, corner bath collision, JSON, legacy edits');
