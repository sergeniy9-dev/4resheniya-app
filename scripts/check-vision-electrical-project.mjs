import assert from 'node:assert/strict';
import { createVisionBenchmark86 } from '../src/components/vision/visionBenchmark86.js';
import {
  electricalPanelAudit,
  electricalProjectAudit,
} from '../src/components/vision/electricalCircuitModel.js';
import { addDevice, autoRouteElectricalRoute, editDevice, editElectricalRoute, moveRoutePoint, moveRouteSegment, rebindElectricalRouteEndpoint, reconnectRoute, validateCableSpec } from '../src/components/vision/electricalModel.js';
import { routeIsOrthogonal } from '../src/components/vision/orthogonalRoutes.js';
import { createWorkspace, restoreWorkspace } from '../src/components/vision/workspaceModel.js';

const project = createVisionBenchmark86();
const audit = electricalProjectAudit(project);

assert.equal(audit.panels.length, 1, 'Benchmark 86 должен содержать один квартирный щит.');
assert.equal(audit.circuits.length, 8, 'Benchmark 86 должен содержать восемь оформленных групп.');
assert.equal(audit.ready, true, audit.issues.join('\n'));

const panel = audit.panels[0];
assert.equal(panel.occupiedModules, 13);
assert.equal(panel.lastOccupiedPosition, 13);
assert.equal(panel.orphanRoots.length, 0);
assert.ok(panel.phaseDemandW.L1 > 0 && panel.phaseDemandW.L2 > 0 && panel.phaseDemandW.L3 > 0);
assert.ok(panel.circuits.every(item => item.members.unresolvedCableSpecCount === 0));
assert.ok(panel.circuits.every(item => item.members.installedCableLengthM > item.members.geometricCableLengthM));

assert.throws(() => validateCableSpec({ conductorMaterial: 'copper', cores: 0, crossSectionMm2: 2.5, reservePercent: 10 }), /Проверьте материал жил/);
const edited = editElectricalRoute(project, 'b86-el-panel-living', {
  cableSpec: { conductorMaterial: 'copper', cores: 5, crossSectionMm2: 4, reservePercent: 15 },
});
assert.equal(edited.routes.find(route => route.id === 'b86-el-panel-living').cableSpec.cores, 5);

const endpointTarget = {
  id: 'test-rebind-socket',
  type: 'socket',
  name: 'Тестовая розетка',
  point: [2, 0.3, 2],
  rotation: 0,
};
const withEndpointTarget = addDevice(project, endpointTarget);
const endpointRoute = withEndpointTarget.routes.find(route => route.id === 'b86-el-panel-living');
const rebound = rebindElectricalRouteEndpoint(
  withEndpointTarget,
  endpointRoute.id,
  endpointRoute.points.length - 1,
  endpointTarget.id,
);
const reboundRoute = rebound.routes.find(route => route.id === endpointRoute.id);
assert.equal(reboundRoute.destinationId, endpointTarget.id);
assert.deepEqual(reboundRoute.points.at(-1), endpointTarget.point);

const movedEndpointPoint = [2.75, 0.3, 2.4];
const followed = editDevice(rebound, endpointTarget.id, { point: movedEndpointPoint });
const followedRoute = followed.routes.find(route => route.id === endpointRoute.id);
assert.deepEqual(followedRoute.points.at(-1), movedEndpointPoint, 'Конец кабеля должен следовать за прибором.');
assert.ok(
  followedRoute.points.at(-2)[0] === movedEndpointPoint[0] || followedRoute.points.at(-2)[2] === movedEndpointPoint[2],
  'Последний участок кабеля должен оставаться ортогональным.',
);

const autoRouted = autoRouteElectricalRoute(rebound, endpointRoute.id);
const autoRoute = autoRouted.routes.find(route => route.id === endpointRoute.id);
assert.equal(autoRoute.routeMode, 'auto');
assert.equal(routeIsOrthogonal(autoRoute), true, 'Автотрасса должна состоять только из прямых углов.');
const autoMovedPoint = [3.1, 0.3, 2.7];
const autoMoved = editDevice(autoRouted, endpointTarget.id, { point: autoMovedPoint });
const autoMovedRoute = autoMoved.routes.find(route => route.id === endpointRoute.id);
assert.deepEqual(autoMovedRoute.points.at(-1), autoMovedPoint);
assert.equal(routeIsOrthogonal(autoMovedRoute), true, 'Автотрасса должна перестраиваться после перемещения прибора.');
const manualPointIndex = Math.min(2, autoMovedRoute.points.length - 2);
const manuallyAdjusted = moveRoutePoint(autoMoved, autoMovedRoute.id, manualPointIndex, {
  x: autoMovedRoute.points[manualPointIndex][0] + 0.1,
  z: autoMovedRoute.points[manualPointIndex][2],
});
assert.equal(manuallyAdjusted.routes.find(route => route.id === autoMovedRoute.id).routeMode, 'manual');
const segmentRoute = autoRouted.routes.find(route => route.id === endpointRoute.id);
const movableSegment = segmentRoute.points.slice(1, -2).findIndex((point, index) => {
  const next = segmentRoute.points[index + 2];
  return next && (Math.abs(point[0] - next[0]) < .001 || Math.abs(point[2] - next[2]) < .001);
}) + 1;
assert.ok(movableSegment > 0, 'В автотрассе должен быть внутренний перемещаемый участок.');
const segmentMidpoint = {
  x: (segmentRoute.points[movableSegment][0] + segmentRoute.points[movableSegment + 1][0]) / 2 + .15,
  z: (segmentRoute.points[movableSegment][2] + segmentRoute.points[movableSegment + 1][2]) / 2 + .15,
};
const segmentMoved = moveRouteSegment(autoRouted, segmentRoute.id, movableSegment, segmentMidpoint);
assert.equal(segmentMoved.routes.find(route => route.id === segmentRoute.id).routeMode, 'manual');

const missingEndpoint = structuredClone(project);
const brokenRoute = missingEndpoint.routes.find(route => route.origin === 'user');
brokenRoute.sourceId = 'missing-device';
assert.throws(
  () => reconnectRoute(missingEndpoint, brokenRoute.id),
  /Не найден прибор на одном из концов линии/,
);

const workspace = createWorkspace();
workspace.projects[workspace.activePlanId] = edited;
const restored = restoreWorkspace(JSON.stringify(workspace));
assert.equal(restored.projects[workspace.activePlanId].routes.find(route => route.id === 'b86-el-panel-living').cableSpec.cores, 5);

const overlap = structuredClone(project);
overlap.electricalCircuits[1].panelPosition = overlap.electricalCircuits[0].panelPosition;
assert.match(electricalPanelAudit(overlap, 'b86-panel-main').issues.join('\n'), /занята группами/);

const orphan = structuredClone(project);
orphan.electricalCircuits = orphan.electricalCircuits.slice(1);
assert.match(electricalPanelAudit(orphan, 'b86-panel-main').issues.join('\n'), /не оформлена как группа/);

const stale = structuredClone(project);
stale.routes.find(route => route.id === 'b86-el-panel-living').points[0][0] += 0.25;
assert.match(electricalProjectAudit(stale).issues.join('\n'), /концы не совпадают/);

console.log('PASS electrical project: panel, groups, loads, DIN positions, orphan roots and stale routes');
