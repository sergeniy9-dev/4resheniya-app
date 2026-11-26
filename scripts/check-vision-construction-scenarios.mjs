import assert from 'node:assert/strict';
import { constructionScenarios, scenarioFloor, checkFloorEnvelope } from '../src/components/vision/benchmarkConstructionScenarios.js';
import { createVisionBenchmark86 } from '../src/components/vision/visionBenchmark86.js';
import { measureRooms } from '../src/components/vision/roomGeometry.js';

const rooms = measureRooms(createVisionBenchmark86().geometry).rooms;
function contains([x, z], contour) {
  let inside = false;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const a = contour[i], b = contour[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
const assigned = constructionScenarios.map(s => {
  const matches = rooms.filter(r => contains(s.anchor, r.contour));
  assert.equal(matches.length, 1, s.name);
  const floor = scenarioFloor(s);
  assert.equal(floor.finishedTopMm, 108, 'Different finishes meet at a common design elevation');
  assert.equal(scenarioFloor(s, -108).finishedTopMm, 0);
  return matches[0].id;
});
assert.equal(new Set(assigned).size, 7, 'Each room exercises its own scenario');
const raised = scenarioFloor(constructionScenarios.find(s => s.floor === 'raised'));
assert.equal(checkFloorEnvelope(raised, 'accessible-void', 10, 60).fits, true);
assert.equal(checkFloorEnvelope(raised, 'accessible-void', 10, 90).fits, false);
assert.equal(checkFloorEnvelope(raised, 'accessible-void', -1, 30).fits, false);
console.log('PASS: seven room scenarios, floor elevations, equipment envelope conflicts');
