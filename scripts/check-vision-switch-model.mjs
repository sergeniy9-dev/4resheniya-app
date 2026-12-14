import assert from 'node:assert/strict';
import { createWorkspace, restoreWorkspace } from '../src/components/vision/workspaceModel.js';
import {floorPlans} from '../src/data/floorPlans.js';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import {editElectricalCircuit} from '../src/components/vision/electricalCircuitModel.js';
import {
  addDevice, editDevice, removeDevice, validateDevices, validateElectricalProject,
  createElectricalRoute, removeElectricalRoute, reconnectRoute, connectionIssues,
  configureSwitch, toggleSwitch, lightingState,
  cabinetBranches, cabinetLightingMeter, simulateCabinetLightingHour,
} from '../src/components/vision/electricalModel.js';

const workspace = createWorkspace();
const planId = workspace.activePlanId;
const base = {...workspace.projects[planId],devices:[],routes:[],equipment:[],electricalCircuits:[],floorHeatingZones:[],waterProtection:null,hydraulics:undefined,climate:undefined};
const device = (id, type, x, z, extra = {}) => ({
  id, type, name: id, point: [x, type === 'light' ? 2.4 : 1, z], rotation: 0, ...extra,
});
let project = base;
for (const item of [
  device('panel', 'panel', .5, .5), device('box', 'junction', 1, 1),
  device('box-2', 'junction', 2, 1), device('light-a', 'light', 3, 1),
  device('light-b', 'light', 3, 2), device('switch', 'switch', 2, 2),
  device('switch-2', 'switch', 2, 3), device('socket', 'socket', 1, 3),
]) project = addDevice(project, item);
const defaultSwitch = project.devices.find(item => item.id === 'switch');
assert.deepEqual(defaultSwitch.targetIds, []);
assert.equal(defaultSwitch.isOn, false);
assert.equal('targetIds' in project.devices.find(item => item.id === 'light-a'), false);
assert.equal(base.devices.length, 0);
const emptyState = lightingState(project, 'light-a');
assert.equal(emptyState.on, false);
assert.match(emptyState.reason, /Назначьте выключатель/);
assert.equal(lightingState(project, 'missing').on, false);

const assignedUnpowered = configureSwitch(project, 'switch', ['light-a', 'light-b']);
assert.equal(lightingState(assignedUnpowered, 'light-a').on, false);
assert.match(lightingState(assignedUnpowered, 'light-a').reason, /Нет питающей линии: light-a/);
assert.equal(lightingState(toggleSwitch(assignedUnpowered, 'switch'), 'light-a').on, false);
assert.deepEqual(defaultSwitch.targetIds, []);
assert.throws(() => configureSwitch(project, 'missing', []), /Выключатель не найден/);
assert.throws(() => configureSwitch(project, 'light-a', []), /Выключатель не найден/);
assert.throws(() => toggleSwitch(project, 'socket'), /Выключатель не найден/);
for (const targets of [null, 'light-a', [''], [null], [2], ['x'.repeat(121)], ['light-a', 'light-a']]) {
  assert.throws(() => configureSwitch(project, 'switch', targets), /Выберите светильники/);
}
for (const targets of [['missing'], ['socket'], ['switch'], ['panel'], ['box']]) {
  assert.throws(() => configureSwitch(project, 'switch', targets), /только существующим светильником/);
}
assert.throws(() => configureSwitch(assignedUnpowered, 'switch-2', ['light-a']), /уже есть выключатель/);
for (const isOn of ['false', 0, 1, null]) {
  assert.throws(() => validateDevices([device('bad', 'switch', 1, 1, { isOn })], 2.7), /состояние выключателя/);
}
const switchFeed=createElectricalRoute(project, 'switch', 'light-a', [], 2.4, 'switch-feed');
assert.equal(switchFeed.routes.at(-1).sourceId,'switch','Switches are now supported feeding nodes; this does not imply power supply');
assert.equal(lightingState(switchFeed,'light-a').on,false,'A line from an unpowered switch does not power the light');
assert.throws(() => createElectricalRoute(project, 'light-a', 'switch', [], 2.4, 'bad-source'));

project = assignedUnpowered;
for (const [source, destination, id] of [
  ['panel', 'box', 'root'], ['box', 'box-2', 'branch'],
  ['box-2', 'light-a', 'light-a-line'], ['box', 'light-b', 'light-b-line'],
  ['box-2', 'switch', 'switch-line'],
]) project = createElectricalRoute(project, source, destination, [], 2.4, id);
assert.deepEqual(lightingState(project, 'light-a'), { on: false, switchId: 'switch', reason: 'Выключатель выключен.' });
const on = toggleSwitch(project, 'switch');
for (const light of ['light-a', 'light-b']) assert.deepEqual(lightingState(on, light), { on: true, switchId: 'switch', reason: 'Свет включён.' });
assert.equal(project.devices.find(item => item.id === 'switch').isOn, false);
assert.equal(lightingState(toggleSwitch(on, 'switch'), 'light-a').on, false);
assert.throws(() => createElectricalRoute(on, 'panel', 'switch', [], 2.4, 'duplicate-feed'), /уже есть питающая линия/);

const noSwitchSupply = removeElectricalRoute(on, 'switch-line');
assert.equal(lightingState(noSwitchSupply, 'light-a').on, false);
assert.match(lightingState(noSwitchSupply, 'light-a').reason, /Нет питающей линии: switch/);
const noLightSupply = removeElectricalRoute(on, 'light-a-line');
assert.equal(lightingState(noLightSupply, 'light-a').on, false);
assert.match(lightingState(noLightSupply, 'light-a').reason, /Нет питающей линии: light-a/);
assert.equal(lightingState(noLightSupply, 'light-b').on, true);
const noRoot = removeElectricalRoute(on, 'root');
assert.equal(lightingState(noRoot, 'light-a').on, false);
assert.match(lightingState(noRoot, 'light-a').reason, /Нет питающей линии: box/);

const wrongCircuit = createElectricalRoute(noSwitchSupply, 'panel', 'switch', [], 2.4, 'separate-root');
assert.equal(lightingState(wrongCircuit, 'light-a').on, false);
assert.match(lightingState(wrongCircuit, 'light-a').reason, /разным группам/);
assert.match(lightingState(toggleSwitch(wrongCircuit, 'switch'), 'light-a').reason, /разным группам/);

// A branch can be intact at the light while a shared upstream endpoint is stale.
const originalSnapshot = JSON.stringify(on);
const moved = editDevice(on, 'box', { point: [1.2, 1, 1] });
assert.deepEqual(connectionIssues(moved.routes.find(item => item.id === 'light-a-line'), moved.devices), []);
assert.equal(lightingState(moved, 'light-a').on, true,'Moving a junction follows linked endpoints');
const stale={...moved,routes:moved.routes.map(r=>r.id==='root'?{...r,points:r.points.map((p,i)=>i===r.points.length-1?[1,1,1]:p)}:r)};
assert.equal(lightingState(stale, 'light-a').on, false);
assert.match(lightingState(stale, 'light-a').reason, /концы не совпадают/);
assert.match(lightingState(toggleSwitch(stale, 'switch'), 'light-a').reason, /концы не совпадают/);
assert.equal(JSON.stringify(on), originalSnapshot);
let reconnected = stale;
for (const id of ['root', 'branch', 'light-b-line']) reconnected = reconnectRoute(reconnected, id);
assert.equal(lightingState(reconnected, 'light-a').on, true);
assert.equal(lightingState(reconnected, 'light-b').on, true);

assert.throws(() => removeDevice(noLightSupply, 'light-a'), /снимите назначение светильника/);
assert.throws(() => removeDevice(on, 'switch'), /удалите связанные/);
const unassigned = configureSwitch(noLightSupply, 'switch', ['light-b']);
assert.ok(!removeDevice(unassigned, 'light-a').devices.some(item => item.id === 'light-a'));
assert.match(lightingState(removeDevice(noSwitchSupply, 'switch'), 'light-a').reason, /Назначьте выключатель/);
const assignment = ['light-a'];
const copied = configureSwitch(project, 'switch', assignment);
assignment.push('light-b');
assert.deepEqual(copied.devices.find(item => item.id === 'switch').targetIds, ['light-a']);

for (const version of [1, 2]) {
  const old = structuredClone(workspace);
  old.projects=Object.fromEntries(floorPlans.map(plan=>[plan.id,old.projects[plan.id]]));
  old.activePlanId=floorPlans[0].id;
  old.version = version;
  for (const item of Object.values(old.projects)) {
    delete item.devices;
    if (version === 1) delete item.geometry;
  }
  const restored=restoreWorkspace(JSON.stringify(old));
  assert.equal(restored.activePlanId,old.activePlanId);
  assert.ok(floorPlans.every(plan=>restored.projects[plan.id]),'Legacy projects are retained');
  assert.ok(floorPlans.every(plan=>restored.projects[plan.id].devices.length===0),'Versions 1/2 have no electrical device records in original plans');
  const normalized=restoreWorkspace(JSON.stringify(restored));
  for(const plan of floorPlans)assert.deepEqual(normalized.projects[plan.id],restored.projects[plan.id],'Original legacy project is stable; newly injected demo is normalized separately');
  assert.equal(JSON.stringify(restoreWorkspace(JSON.stringify(normalized))),JSON.stringify(normalized),'Canonical migration is idempotent');
}
workspace.projects[planId] = on;
const canonical=restoreWorkspace(JSON.stringify(workspace));
assert.equal(JSON.stringify(restoreWorkspace(JSON.stringify(canonical))),JSON.stringify(canonical),'JSON representation is stable (undefined and -0 are not JSON fields)');
assert.equal(lightingState(restoreWorkspace(JSON.stringify(workspace)).projects[planId], 'light-a').on, true);
workspace.projects[planId] = stale;
assert.equal(lightingState(restoreWorkspace(JSON.stringify(workspace)).projects[planId], 'light-a').on, false);
const oldSwitch = structuredClone(workspace);
for (const item of oldSwitch.projects[planId].devices.filter(item => item.type === 'switch')) {
  delete item.targetIds; delete item.isOn;
}
const restoredOldSwitch = restoreWorkspace(JSON.stringify(oldSwitch)).projects[planId].devices.find(item => item.id === 'switch');
assert.deepEqual(restoredOldSwitch.targetIds, []);
assert.equal(restoredOldSwitch.isOn, false);
for (const [id, patch] of [
  ['switch', { targetIds: ['missing'] }], ['switch', { targetIds: ['socket'] }],
  ['switch', { targetIds: ['light-a', 'light-a'] }], ['switch', { isOn: 'yes' }],
  ['switch-2', { targetIds: ['light-a'] }],
]) {
  const bad = structuredClone(workspace);
  Object.assign(bad.projects[planId].devices.find(item => item.id === id), patch);
  assert.throws(() => restoreWorkspace(JSON.stringify(bad)));
}
const partial = structuredClone(on);
partial.routes = partial.routes.filter(item => item.id !== 'root');
assert.doesNotThrow(() => validateElectricalProject(partial));
assert.equal(lightingState(partial, 'light-a').on, false);

const exhibition = createExhibitionWorkspace();
const demo = exhibition.projects[exhibition.activePlanId];
const apartmentPanelId = 'b86-panel-main';
const readMeter = project => cabinetLightingMeter(project,
  project.devices.find(item => item.id === apartmentPanelId));
assert.deepEqual(readMeter(demo), { readingKWh: 0, powerW: 0 }, 'Plug loads do not count as switched-on lighting');
assert.equal(cabinetBranches(demo, demo.devices.find(item => item.id === apartmentPanelId))
  .filter(branch => branch.circuit?.name.startsWith('Свет ·')).length, 4);
assert.throws(() => simulateCabinetLightingHour(demo, apartmentPanelId), /Включите светильник/);

const kitchenOn = toggleSwitch(demo, 'b86-switch-living');
assert.equal(lightingState(kitchenOn, 'b86-light-living').on, true);
assert.deepEqual(readMeter(kitchenOn), { readingKWh: 0, powerW: 80 });
const recorded = simulateCabinetLightingHour(kitchenOn, apartmentPanelId);
assert.deepEqual(readMeter(recorded), { readingKWh: 0.08, powerW: 80 });
assert.deepEqual(recorded.routes, demo.routes);
assert.equal(readMeter(kitchenOn).readingKWh, 0);

const kitchenBreaker = recorded.electricalCircuits.find(circuit => circuit.rootRouteId === 'b86-el-panel-light-living');
const cut = editElectricalCircuit(recorded, kitchenBreaker.id, { breakerOpen: true });
assert.equal(lightingState(cut, 'b86-light-living').on, false);
assert.deepEqual(readMeter(cut), { readingKWh: 0.08, powerW: 0 });
const hotBath = toggleSwitch(cut, 'b86-switch-bath');
const twoHours = simulateCabinetLightingHour(hotBath, apartmentPanelId);
exhibition.projects[exhibition.activePlanId] = twoHours;
const restoredLighting = restoreWorkspace(JSON.stringify(exhibition)).projects[exhibition.activePlanId];
assert.deepEqual(readMeter(restoredLighting), { readingKWh: 0.16, powerW: 80 });
assert.equal(lightingState(restoredLighting, 'b86-light-living').on, false);
assert.equal(lightingState(restoredLighting, 'b86-light-bath').on, true);
assert.throws(() => editDevice(demo, 'b86-light-living', { demoLightingWh: 50 }), /счётчика/);
assert.throws(() => editDevice(demo, apartmentPanelId, { demoLightingWh: -1 }), /счётчика/);
console.log('PASS apartment cabinet: named groups, switch and breaker, lighting-only energy, saved reading, validation');

console.log('PASS switch model: defaults, assignments, supply paths, shared groups, on/off, stale endpoints, deletion guards, migration and persistence');
