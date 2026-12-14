import assert from 'node:assert/strict';
import { createWorkspace, createEmptyProject, restoreWorkspace } from '../src/components/vision/workspaceModel.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { wallFinishFaces } from '../src/components/vision/wallFinishFaces.js';
import { applyFinishToUnassignedFaces, resetWallFinish, wallFinishArea, wallFinishQuantities } from '../src/components/vision/wallFinishQuantities.js';
import { buildQuantityModel } from '../src/components/vision/quantityEngine.js';
import { quantitiesCsv, projectReportHtml } from '../src/components/vision/projectOutputs.js';
import { defaultFinishes } from '../src/components/vision/projectWorkflow.js';
import { applyWallMaterial, materialTargets } from '../src/components/vision/wallMaterialApplication.js';
import { WALL_MATERIAL_SAMPLES } from '../src/components/vision/wallMaterialLibrary.js';

const geometry = { height: 3, walls: [{ id: 'wall' }], openings: [
  { wallId: 'wall', type: 'window', position: 1, width: 2, height: 1.5, sillHeight: 1 },
] };
const testFace = { wallId: 'wall', from: 0, to: 4 };
assert.equal(wallFinishArea(geometry, testFace, 1.5), 5);
assert.equal(wallFinishArea(geometry, testFace, 3), 9);
geometry.openings.push({ ...geometry.openings[0] });
assert.equal(wallFinishArea(geometry, testFace, 3), 9, 'Duplicate openings must not deduct twice');
geometry.openings.push({ wallId: 'wall', type: 'door', position: 2, width: 1.5, height: 2, sillHeight: 0 });
assert.equal(wallFinishArea(geometry, testFace, 3), 7, 'Overlapping openings deduct their union');
assert.equal(wallFinishArea(geometry, { ...testFace, from: 0, to: 1 }, 3), 3);

const workspace = createEmptyProject(createWorkspace(), { name: 'Finish quantities QA', width: 6, depth: 4, height: 3 });
const project = workspace.projects[workspace.activePlanId];
project.finishes = defaultFinishes();
const plan = { ...project.geometry, floorSurfaces: floorSurfaces(project) };
const faces = plan.walls.flatMap(wall => wallFinishFaces(plan, wall));
const face = faces[0], other = faces[1];
const original = buildQuantityModel(project);
const originalWall = original.items.find(row => row.id === 'surface-wall');
assert.ok(originalWall);
const assignment = { ...face, faceId: face.id, finishType: 'tile', material: 'Tile <sample>', color: '#abcdef', heightM: 1.5 };
const splitProject=structuredClone(project);
splitProject.geometry.openings.push({id:'split-window',wallId:face.wallId,type:'window',position:face.from+.5,width:1,height:1,sillHeight:1.2});
splitProject.finishes.wallAssignments=[{...assignment,heightM:3,splitFinish:{enabled:true,heightM:1.5,finishType:'paint',material:'Upper paint',color:'#ffffff'}}];
const splitRows=wallFinishQuantities(splitProject).rows;
assert.equal(splitRows.length,2);
assert.ok(Math.abs(splitRows.reduce((s,r)=>s+r.area,0)-wallFinishArea(splitProject.geometry,face,3))<1e-8,'Split zones must cover net face exactly');
assert.ok(Math.abs(splitRows[1].area-(wallFinishArea(splitProject.geometry,face,3)-wallFinishArea(splitProject.geometry,face,1.5)))<1e-8,'Upper openings deducted at actual elevation');
assert.deepEqual(restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[workspace.activePlanId]:splitProject}})).projects[workspace.activePlanId].finishes.wallAssignments,splitProject.finishes.wallAssignments);
project.finishes.wallAssignments = [assignment, { ...other, faceId: other.id, finishType: 'paint', material: 'Other wall', color: '#ffffff', heightM: 3 }];
const saved = restoreWorkspace(JSON.stringify(workspace)).projects[workspace.activePlanId];
assert.deepEqual(saved.finishes.wallAssignments, project.finishes.wallAssignments);
const model = buildQuantityModel(saved);
const surfaces = model.items.filter(item => item.id === 'surface-wall' || item.id.startsWith('wall-finish-'));
assert.equal(surfaces.length, 3);
assert.ok(Math.abs(surfaces.reduce((sum, item) => sum + item.quantity, 0) - originalWall.quantity) < 1e-8, 'No double counting');
assert.equal(wallFinishQuantities(saved).rows[0].area, (face.to - face.from) * 1.5);
assert.ok(quantitiesCsv(saved).includes('Tile <sample>'));
assert.ok(projectReportHtml(saved).includes('Tile &lt;sample&gt;'));

const preparation = { material: 'Plaster', source: 'Test sheet', thicknessMm: 10, kgM2At10Mm: 8, bagKg: 30, wastePct: 0, chaseFillLitres: 0 };
saved.finishes.wallAssignments[0].preparation = preparation;
const before = structuredClone(saved.finishes);
saved.finishes = resetWallFinish(saved.finishes, face.id, 3);
assert.deepEqual(before.wallAssignments[1], saved.finishes.wallAssignments[1]);
assert.deepEqual(saved.finishes.wallAssignments[0].preparation, preparation);
assert.equal(saved.finishes.wallAssignments[0].inheritFinish, true);
assert.equal(wallFinishQuantities(saved).rows.length, 1);
assert.equal(before.wallAssignments[0].inheritFinish, undefined, 'Reset is immutable');
workspace.projects[workspace.activePlanId] = saved;
assert.equal(restoreWorkspace(JSON.stringify(workspace)).projects[workspace.activePlanId].finishes.wallAssignments[0].inheritFinish, true);
saved.finishes = resetWallFinish(saved.finishes, other.id, 3);
assert.equal(saved.finishes.wallAssignments.length, 1, 'Plain finish removed on reset');
saved.finishes.wallAssignments = [{ ...assignment, faceId: 'stale-face' }];
assert.equal(wallFinishQuantities(saved).warnings.length, 1);
assert.equal(wallFinishQuantities(saved).rows.length, 0);
saved.finishes.wallAssignments = [assignment, { ...assignment }];
assert.equal(wallFinishQuantities(saved).rows.length, 0, 'Ambiguous assignments are not summed');
console.log('PASS wall finishes: clipped openings, overlap union, separate materials, no double count, save/load, exports, reset preserves preparation, stale/duplicate bindings');

const target = faces[2];
const originalFinishes = { ...project.finishes, wallAssignments: [
  { ...assignment, preparation },
  { ...other, faceId: other.id, material: 'Accent', finishType: 'paint', color: '#123456', heightM: 3 },
  { ...target, faceId: target.id, inheritFinish: true, color: '#ffffff', heightM: 3, preparation: { ...preparation, material: 'Target plaster' } },
] };
const untouched = structuredClone(originalFinishes);
const copied = applyFinishToUnassignedFaces(originalFinishes, face.id, [...faces, { ...target, id: 'outside-room', roomId: 'other-room' }]);
assert.deepEqual(originalFinishes, untouched);
assert.equal(copied.wallAssignments.length, 4);
assert.equal(copied.wallAssignments.find(item => item.faceId === other.id).material, 'Accent');
assert.equal(copied.wallAssignments.find(item => item.faceId === target.id).material, assignment.material);
assert.equal(copied.wallAssignments.find(item => item.faceId === target.id).preparation.material, 'Target plaster');
assert.equal(copied.wallAssignments.find(item => item.faceId === faces[3].id).preparation, undefined);
assert.equal(copied.wallAssignments.some(item => item.faceId === 'outside-room'), false);
assert.deepEqual(applyFinishToUnassignedFaces(copied, face.id, faces), copied, 'Repeat application is idempotent');
console.log('PASS apply room finish: retains accents and per-face preparation, excludes other rooms, immutable and idempotent');

const sample = WALL_MATERIAL_SAMPLES.find(item => item.id === 'paint-sage');
const targets = materialTargets(faces, face, originalFinishes.wallAssignments, 'room', 'all');
assert.ok(!targets.some(item => item.id === other.id), 'Room scope keeps existing accents');
const applied = applyWallMaterial(project, originalFinishes, targets, sample, sample.color, 'all');
assert.deepEqual(originalFinishes, untouched);
assert.deepEqual(applied.wallAssignments.find(item => item.faceId === target.id).preparation, untouched.wallAssignments[2].preparation);
assert.deepEqual(applied.wallAssignments.find(item => item.faceId === other.id), untouched.wallAssignments[1]);
const splitBefore = splitProject.finishes.wallAssignments[0];
const upperOnly = applyWallMaterial(splitProject, splitProject.finishes, [face], sample, sample.color, 'upper').wallAssignments[0];
assert.deepEqual({...upperOnly, splitFinish:splitBefore.splitFinish}, splitBefore);
assert.equal(upperOnly.splitFinish.heightM, splitBefore.splitFinish.heightM);
assert.equal(upperOnly.splitFinish.texture.sampleId, sample.id);
