import assert from 'node:assert/strict';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
const original=createExhibitionWorkspace();
const snapshot=JSON.stringify(original);
for(const location of ['table','inventory','hand']) {
  const workspace=structuredClone(original);
  workspace.projects[workspace.activePlanId].inspectionInventory={noiseMeter:location};
  const restored=restoreWorkspace(JSON.stringify(workspace));
  const project=restored.projects[workspace.activePlanId];
  assert.equal(project.inspectionInventory.noiseMeter,location==='hand'?'inventory':location);
  assert.deepEqual(project.geometry,restoreWorkspace(snapshot).projects[workspace.activePlanId].geometry);
  assert.deepEqual(project.equipment,restoreWorkspace(snapshot).projects[workspace.activePlanId].equipment);
}
assert.equal(restoreWorkspace(snapshot).projects[original.activePlanId].inspectionInventory,undefined);
const invalid=structuredClone(original);
invalid.projects[invalid.activePlanId].inspectionInventory={noiseMeter:'lost'};
assert.throws(()=>restoreWorkspace(JSON.stringify(invalid)),/инвентарь/);
assert.equal(JSON.stringify(original),snapshot);
console.log('PASS tour inventory: table/bag/held restore, legacy defaults, invalid data, unchanged equipment and geometry');
