import assert from 'node:assert/strict';
import { createVisionBenchmark86 } from '../src/components/vision/visionBenchmark86.js';
import { editEquipment, equipmentPorts } from '../src/components/vision/equipmentModel.js';
import { repairBenchmarkPlacement } from '../src/components/vision/benchmarkPlacementRepair.js';
import { routeIsOrthogonal } from '../src/components/vision/orthogonalRoutes.js';
const project = createVisionBenchmark86();
for (const system of ['cws', 'hws']) {
  const valve = project.equipment.find(e=>e.id===`b86-eq-valve-${system}`);
  const valvePorts = equipmentPorts(valve);
  const inlet = project.routes.find(r=>r.id===`b86-${system}-inlet-valve`);
  const outlet = project.routes.find(r=>r.id===`b86-${system}-valve-manifold`);
  assert.deepEqual(inlet.points.at(-1),valvePorts.find(p=>p.id==='in').point);
  assert.deepEqual(outlet.points[0],valvePorts.find(p=>p.id==='out').point);
  assert.ok(routeIsOrthogonal(inlet) && routeIsOrthogonal(outlet));
}
const id = 'b86-eq-water-manifold';
const old = editEquipment(project, id, { position: [9.55, .72, 2.72], rotation: 180 });
const repaired = repairBenchmarkPlacement(old);
assert.deepEqual(repaired.equipment.find(e=>e.id===id).position, [10.62,.72,2.4]);
const ports = equipmentPorts(repaired.equipment.find(e=>e.id===id));
for (const route of repaired.routes.filter(r=>r.id.startsWith('b86-cws-manifold') || r.id.startsWith('b86-hws-manifold'))) {
  assert.ok(routeIsOrthogonal(route));
}
for (const port of ports) {
  const wasConnected = old.routes.some(r=>r.points.some((point,index)=> (index===0 || index===r.points.length-1) && equipmentPorts(old.equipment.find(e=>e.id===id)).some(p=>p.id===port.id && p.point.every((v,a)=>Math.abs(v-point[a])<1e-6))));
  if (wasConnected) assert.ok(repaired.routes.some(r=>[r.points[0],r.points.at(-1)].some(point=>port.point.every((v,a)=>Math.abs(v-point[a])<1e-6))), port.id);
}
assert.deepEqual(repairBenchmarkPlacement(repaired), repaired);
const custom = editEquipment(project,id,{position:[10.60,.72,2.35],rotation:270});
assert.deepEqual(repairBenchmarkPlacement(custom),custom);
assert.deepEqual(old.equipment.find(e=>e.id===id).position,[9.55,.72,2.72]);
console.log('PASS benchmark placement: connected ports, idempotence, user placement preservation, immutability');
