import assert from 'node:assert/strict';
import { placeWallDevice } from '../src/components/vision/devicePlacement.js';
const wall = {id:'partition',x1:3,z1:0,x2:3,z2:4,thickness:.12};
const plan = {height:3,walls:[wall],openings:[]};
for (const x of [2.9,3.1]) {
  const p = placeWallDevice(plan,{x,z:2},.9);
  assert.equal(Math.sign(p.point[0]-3),Math.sign(x-3));
  assert.ok(Math.abs(p.point[0]-(x<3?2.9:3.1))<1e-9);
  const reversed = placeWallDevice({...plan,walls:[{...wall,x1:3,z1:4,x2:3,z2:0}]},{x,z:2},.9);
  assert.deepEqual(reversed.point,p.point);
  const atAxis = placeWallDevice(plan,{x:3,z:2},.9,p);
  assert.deepEqual(atAxis.point,p.point);
}
assert.deepEqual(placeWallDevice(plan,{x:3,z:2},.9).point,[3,.9,2]);
assert.deepEqual(placeWallDevice(plan,{x:2,z:2},.9,{rotation:1}).rotation,1);
assert.deepEqual(placeWallDevice({...plan,openings:[{wallId:wall.id,position:1,width:1,sillHeight:0,height:2}]},{x:2.95,z:1.5},.9).point,[2.95,.9,1.5]);
assert.deepEqual(placeWallDevice(plan,{x:2.95,z:4.1},.9).point,[2.95,.9,4.1]);
assert.deepEqual(placeWallDevice({...plan,walls:[{...wall,z2:0}]},{x:2.95,z:0},.9).point,[2.95,.9,0]);
assert.deepEqual(placeWallDevice({...plan,walls:[{...wall,thickness:.6}]},{x:2.68,z:2},.9).point,[2.66,.9,2]);
console.log('PASS placement: both partition faces, reversed wall, axis retention, free rotation, opening, wall end, degenerate and thick walls');
