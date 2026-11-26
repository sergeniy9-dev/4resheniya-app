import assert from 'node:assert/strict';
import { moveFirstPerson, planCenterOffset,roomWalkStart,walkFloorHeight } from '../src/components/vision/firstPersonNavigation.js';

const plan = {
  walls: [
    { id: 'left', x1: 0, z1: 0, x2: 0, z2: 4, thickness: .12 },
    { id: 'top', x1: 0, z1: 0, x2: 6, z2: 0, thickness: .12 },
    { id: 'right', x1: 6, z1: 0, x2: 6, z2: 4, thickness: .12 },
    { id: 'bottom', x1: 0, z1: 4, x2: 6, z2: 4, thickness: .12 },
    { id: 'split', x1: 3, z1: 0, x2: 3, z2: 4, thickness: .12 },
  ],
  openings: [{ id: 'door', wallId: 'split', type: 'door', position: 1.5, width: 1, height: 2.1, sillHeight: 0 }],
};

assert.deepEqual(planCenterOffset(plan), { x: 3, z: 2 });
const roomLeft = { x: -1, z: 0 };
const blocked = moveFirstPerson(plan, roomLeft, { x: 2, z: -1.2 });
assert.ok(blocked.x < -.2, 'A solid part of the partition must block movement.');
const throughDoor = moveFirstPerson(plan, roomLeft, { x: 2, z: 0 });
assert.ok(throughDoor.x > .2, 'A door opening must allow movement.');
const outside = moveFirstPerson(plan, { x: -2.5, z: 0 }, { x: -2, z: 0 });
assert.ok(outside.x > -2.8, 'Outer walls must keep the camera inside.');
const slide = moveFirstPerson(plan, { x: -.3, z: -1 }, { x: .5, z: .7 });
assert.ok(slide.x < -.15 && slide.z > -.5, 'Diagonal movement must slide along a wall.');
const furniture = [{ position: [1.5, 0, 2], rotation: 0, size: [1, 1, 1] }];
const stoppedByFurniture = moveFirstPerson(plan, { x: -2.2, z: 0 }, { x: 1, z: 0 }, .18, furniture);
assert.ok(stoppedByFurniture.x < -2, 'Equipment footprint must block the camera.');
const sensor = [{ type: 'leak-sensor', position: [1.5, 0, 2], rotation: 0, size: [.08, .025, .08] }];
assert.deepEqual(
  moveFirstPerson(plan, { x: -2.2, z: 0 }, { x: 1, z: 0 }, .18, sensor),
  moveFirstPerson(plan, { x: -2.2, z: 0 }, { x: 1, z: 0 }),
  'Floor leak sensor must not block walking',
);

console.log('PASS first-person navigation: outer walls, partitions, doors and wall sliding');
const room={contour:[{x:3.1,z:.1},{x:5.9,z:.1},{x:5.9,z:3.9},{x:3.1,z:3.9}]};
const start=roomWalkStart(plan,room);
assert.ok(start.x>3.1&&start.x<5.9&&start.z>.1&&start.z<3.9);
const occupied=[{position:[4.5,0,2],size:[1,2,1]}];
const shifted=roomWalkStart(plan,room,occupied);
assert.ok(Math.abs(shifted.x-4.5)>=.68||Math.abs(shifted.z-2)>=.68);
assert.equal(roomWalkStart(plan,room,[{position:[4.5,0,2],size:[10,2,10]}]),null);
console.log('PASS room walk entry: selected room, occupied centre avoidance, no free space');
const shower={x:4,z:1,widthM:1,depthM:1.2,slopePercent:2,baseMm:20,screedMm:40,waterproofMm:2,adhesiveMm:5,tileMm:10};
const showers=[shower];
assert.ok(Math.abs(walkFloorHeight(showers,4.5,1)-.113)<1e-9);
assert.ok(Math.abs(walkFloorHeight(showers,4.5,2.2)-.137)<1e-9);
assert.equal(walkFloorHeight(showers,4.5,.9),0);
const entry=moveFirstPerson(plan,{x:1.5,z:-1.4},{x:0,z:.8},.18,[],showers);
assert.ok(entry.z> -1,'Open shower entrance allows entry');
const exit=moveFirstPerson(plan,entry,{x:0,z:-.8},.18,[],showers);
assert.ok(exit.z< -1,'Open shower entrance allows exit');
const glass=moveFirstPerson(plan,{x:1.5,z:-.4},{x:1,z:0},.18,[],showers);
assert.ok(glass.x<1.82,'Glass blocks movement, including a long frame step');
const tall=moveFirstPerson(plan,{x:1.5,z:-1.4},{x:0,z:.8},.18,[],[{...shower,baseMm:300}]);
assert.ok(tall.z< -1,'Cannot walk through a high shower platform');
const along=moveFirstPerson(plan,{x:1.5,z:-.5},{x:.8,z:.3},.18,[],showers);
assert.ok(along.x<1.82&&along.z>-.5,'Slide along shower glass');
console.log('PASS shower navigation: shared elevations, slope, entrance/exit, glass and high platform');
