import assert from 'node:assert/strict';
import { createWorkspace, createEmptyProject, restoreWorkspace } from '../src/components/vision/workspaceModel.js';
import { defaultFinishes } from '../src/components/vision/projectWorkflow.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { wallFinishFaces } from '../src/components/vision/wallFinishFaces.js';
import { assignDeviceProduct, deviceProductLabel, validateDeviceProduct } from '../src/components/vision/deviceProduct.js';
import { wallFaceSystems } from '../src/components/vision/wallFaceSystems.js';

const workspace = createEmptyProject(createWorkspace(), { name: 'Wall systems QA', width: 6, depth: 4, height: 3 });
const project = workspace.projects[workspace.activePlanId];
project.finishes = defaultFinishes();
const plan = { ...project.geometry, floorSurfaces: floorSurfaces(project) };
const face = plan.walls.flatMap(wall => wallFinishFaces(plan, wall))[0];
const wall = plan.walls.find(item => item.id === face.wallId);
const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
const t = (face.from + face.to) / 2 / length;
const localPoint = [wall.x1 + (wall.x2 - wall.x1) * t + (wall.z2 - wall.z1) * face.side * wall.thickness / 2, 0.3, wall.z1 + (wall.z2 - wall.z1) * t - (wall.x2 - wall.x1) * face.side * wall.thickness / 2];
project.devices = [
  { id: 'socket-1', type: 'socket', name: 'Розетка у тумбы', point: localPoint, rotation: Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) * face.side, mountingBox: { faceId: face.id, name: 'Подрозетник', holeDiameterMm: 72, holeDepthMm: 55, boxDiameterMm: 68, boxDepthMm: 50 } },
  { id: 'switch-1', type: 'switch', name: 'Выключатель', point: [localPoint[0], 1.2, localPoint[2]], rotation: Math.atan2(wall.x2 - wall.x1, wall.z2 - wall.z1) * face.side, targetIds: [], isOn: false },
];
project.routes = [{ id: 'route-1', origin: 'user', kind: 'cable', name: 'Линия стены', material: 'Кабель', installation: 'В стене', protection: 'Гофра', source: 'Розетка', destination: 'Выключатель', sourceId: 'socket-1', destinationId: 'switch-1', routingHeight: 0.3, points: [localPoint, [localPoint[0], 1.2, localPoint[2]]] }];
const systems = wallFaceSystems(project, face);
assert.ok(systems.devices.length >= 1);
assert.equal(systems.routes.length, 1);
assert.ok(systems.devices.some(item => item.device.id === 'socket-1'));
assert.ok(systems.routes[0].totalLength > 0);
assert.ok(systems.warnings.length <= 1);
const choice = { deviceType: 'socket', supply: 'catalog', name: 'Премиум серия', manufacturer: 'Каталог проекта', article: 'PREMIUM-01', source: 'Внутренний демонстрационный каталог', note: 'Требует подтверждения', color: '#4f565d', widthMm: 80, heightMm: 80, depthMm: 45 };
assert.equal(validateDeviceProduct(choice, 'socket').article, 'PREMIUM-01');
const changed = assignDeviceProduct(project, 'socket-1', choice);
assert.equal(deviceProductLabel(changed.devices[0]), 'Каталог проекта · Премиум серия · PREMIUM-01');
assert.equal(changed.devices[0].product.supply, 'catalog');
assert.equal(project.devices[0].product, undefined);
const restored = restoreWorkspace(JSON.stringify({ ...workspace, projects: { ...workspace.projects, [workspace.activePlanId]: { ...project, devices: changed.devices } } })).projects[workspace.activePlanId];
assert.equal(restored.devices.find(item => item.id === 'socket-1').product.article, 'PREMIUM-01');
assert.throws(() => validateDeviceProduct({ ...choice, deviceType: 'switch' }, 'socket'));
assert.throws(() => validateDeviceProduct({ ...choice, source: '' }, 'socket'));
console.log('PASS wall systems: face device detection, routes, catalog/custom product metadata, immutable assignment and save/load');
