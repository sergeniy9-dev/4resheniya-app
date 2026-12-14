import assert from 'node:assert/strict';
import { createWorkspace } from '../src/components/vision/workspaceModel.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { planBounds } from '../src/components/vision/planGeometry.js';
import { wallFinishFaces, wallFinishFaceAtScenePoint } from '../src/components/vision/wallFinishFaces.js';

const workspace = createWorkspace();
const project = workspace.projects[workspace.activePlanId];
const plan = { ...project.geometry, floorSurfaces: floorSurfaces(project) };
const { width, depth } = planBounds(plan);
let count = 0;
for (const wall of plan.walls) {
  const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
  const ux = (wall.x2 - wall.x1) / length, uz = (wall.z2 - wall.z1) / length;
  for (const face of wallFinishFaces(plan, wall)) {
    for (const fraction of [.1, .5, .9]) {
      const t = face.from + (face.to - face.from) * fraction;
      const point = {
        x: wall.x1 + ux * t - uz * face.side * wall.thickness / 2 - width / 2,
        z: wall.z1 + uz * t + ux * face.side * wall.thickness / 2 - depth / 2,
      };
      assert.equal(wallFinishFaceAtScenePoint(plan, wall, point, width, depth)?.id, face.id, `${wall.id}: ${face.roomName}`);
      count++;
    }
  }
}
assert.ok(count >= 60, 'Expected real benchmark room faces');
console.log(`PASS ${count} scene-space selections on benchmark room faces`);
