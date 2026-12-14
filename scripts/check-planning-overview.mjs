import assert from 'node:assert/strict';
import {exteriorWallDirections,overviewWallCaps,fitPlanningCamera} from '../src/components/vision/planningOverview.js';
import {createVisionShowroom} from '../src/components/vision/visionShowroom.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import * as THREE from 'three';
const p=createVisionShowroom(),before=JSON.stringify(p),rooms=floorSurfaces(p),plan=p.geometry;
const directions=exteriorWallDirections(plan,rooms);
assert.ok(directions.length>=4);
const xs=plan.walls.flatMap(w=>[w.x1,w.x2]),zs=plan.walls.flatMap(w=>[w.z1,w.z2]);
const bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
const caps=overviewWallCaps(directions,[bounds.maxX+10,9,bounds.maxZ+10],3);
assert.ok(Object.keys(caps).length>0 && Object.keys(caps).length<plan.walls.length);
assert.ok(Object.values(caps).every(h=>h===.85));
assert.notDeepEqual(caps,overviewWallCaps(directions,[bounds.minX-10,9,bounds.minZ-10],3));
for(const aspect of [.39,1,1.8,2.4])for(const top of [true,false]){
 const fit=fitPlanningCamera({bounds,height:3,aspect,top,offset:[bounds.maxX/2,bounds.maxZ/2]});
 const c=new THREE.PerspectiveCamera(42,aspect,.05,500);c.position.set(...fit.position);c.lookAt(...fit.target);c.updateMatrixWorld();
 for(const x of [bounds.minX,bounds.maxX])for(const y of [0,3])for(const z of [bounds.minZ,bounds.maxZ]){
  const v=new THREE.Vector3(x-bounds.maxX/2,y,z-bounds.maxZ/2).project(c);
  assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1,JSON.stringify({aspect,top,v:v.toArray()}));
 }
}
const shifted=fitPlanningCamera({bounds:{minX:20,maxX:28,minZ:30,maxZ:38},height:3,aspect:1});
assert.deepEqual(shifted.target,[24,1.1400000000000001,34]);
assert.equal(JSON.stringify(p),before,'All display decisions must be read-only');
console.log('PASS planning overview: exterior-only camera-facing wall caps, rotation, perspective/top fitting across aspect ratios, shifted origins, no model edits');
