import {pointInPolygon,polygonEdges} from './polygonGeometry.js';
import {showerFloorHeight,showerGlassWall} from './showerAssembly.js';
import {roomFloorAt,surfaceFloorLevels,FLOOR_SCENE_ORIGIN_Y} from './floorElevation.js';
import {showerFloorReference,REPLACE_ROOM_FLOOR,showerWithinRoom} from './showerPlacement.js';
import {doorLeaves,leafBlocksPoint} from './doorOperation.js';
const WALK_OPENINGS = new Set(['door', 'door_double', 'door_sliding_pocket', 'arch', 'niche_through']);
export function walkFloorHeight(showers,x,z,plan) {
 const roomFloor=roomFloorAt(plan,x,z),floor=roomFloor?FLOOR_SCENE_ORIGIN_Y+roomFloor.finishedMm/1000:0;
 const replacement=(showers||[]).find(s=>s.floorPlacement===REPLACE_ROOM_FLOOR&&showerFloorHeight(s,x,z,showerFloorReference(s,plan?.surfaceFinishes).referenceMm)!==null&&showerWithinRoom(s,plan?.floorSurfaces?.find(r=>r.surfaceId===s.surfaceId)));
 if(replacement)return showerFloorHeight(replacement,x,z,showerFloorReference(replacement,plan?.surfaceFinishes).referenceMm);
 return Math.max(floor,...(showers||[]).filter(s=>s.floorPlacement!==REPLACE_ROOM_FLOOR).map(s=>showerFloorHeight(s,x,z,surfaceFloorLevels(s.surfaceId,plan?.surfaceFinishes).finishedMm)??floor));
}
function showerBlocked(showers,x,z,radius) {
 return (showers||[]).some(s=>distanceToWall(x,z,showerGlassWall(s)).distance<radius+.004);
}
const distanceToWall = (x, z, wall) => {
  const dx = wall.x2 - wall.x1;
  const dz = wall.z2 - wall.z1;
  const length2 = dx * dx + dz * dz;
  const t = length2 > 0
    ? Math.max(0, Math.min(1, ((x - wall.x1) * dx + (z - wall.z1) * dz) / length2))
    : 0;
  const px = wall.x1 + dx * t;
  const pz = wall.z1 + dz * t;
  return { distance: Math.hypot(x - px, z - pz), along: Math.sqrt(length2) * t };
};

function equipmentBlocked(equipment, x, z, radius) {
  return (equipment || []).some(item => {
    // Floor sensing pucks are selectable, but are not full-height obstacles.
    if (item.type === 'leak-sensor') return false;
    const size = item.size || item.collisionSize;
    if (!Array.isArray(size) || size.length < 3) return false;
    const dx = x - item.position[0];
    const dz = z - item.position[2];
    const angle = -(item.rotation || 0) * Math.PI / 180;
    const localX = dx * Math.cos(angle) - dz * Math.sin(angle);
    const localZ = dx * Math.sin(angle) + dz * Math.cos(angle);
    if (item.type === 'access-gate') {
      return Math.abs(Math.abs(localX) - size[0] * .46) < size[0] * .04 + radius &&
        Math.abs(localZ) < size[2] / 2 + radius;
    }
    const halfWidth = size[0] / 2;
    const halfDepth = size[2] / 2;
    if (Math.abs(localX) >= halfWidth + radius || Math.abs(localZ) >= halfDepth + radius) return false;
    if (item.type !== 'bathtub-corner') return true;
    // The corner bath has a diagonal outer rim in both plan and 3D.
    const outline = [{x:-halfWidth,z:-halfDepth},{x:halfWidth,z:-halfDepth},{x:-halfWidth,z:halfDepth}];
    return pointInPolygon({x:localX,z:localZ},outline) || polygonEdges(outline).some(([a,b]) =>
      distanceToWall(localX,localZ,{x1:a.x,z1:a.z,x2:b.x,z2:b.z}).distance < radius
    );
  });
}

function pointBlocked(plan, x, z, radius, leaves=doorLeaves(plan)) {
  if (plan.openCourtyards?.some(contour => pointInPolygon({ x, z }, contour))) return true;
  if(leaves.some(leaf=>leafBlocksPoint(leaf,x,z,radius)))return true;
  return plan.walls.some(wall => {
    const hit = distanceToWall(x, z, wall);
    if (hit.distance >= wall.thickness / 2 + radius) return false;
    const door = (plan.openings || []).find(opening =>
      opening.wallId === wall.id &&
      WALK_OPENINGS.has(opening.type) &&
      (opening.sillHeight || 0) <= .22 &&
      (opening.sillHeight || 0) + opening.height >= 1.65 &&
      hit.along >= opening.position + radius &&
      hit.along <= opening.position + opening.width - radius
    );
    return !door;
  });
}

export function planCenterOffset(plan) {
  const xs = plan.walls.flatMap(wall => [wall.x1, wall.x2]);
  const zs = plan.walls.flatMap(wall => [wall.z1, wall.z2]);
  return {
    x: Math.max(...xs) / 2,
    z: Math.max(...zs) / 2,
  };
}

export function roomWalkStart(plan,room,equipment=[],radius=.18,showers=[],focusTarget=null,preferredStart=null) {
  const contour=room?.contour;
  if(!contour?.length)return null;
  const xs=contour.map(p=>p.x),zs=contour.map(p=>p.z);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
  const preferred=Number.isFinite(preferredStart?.x)&&Number.isFinite(preferredStart?.z);
  const hasTarget=focusTarget?.length===3&&focusTarget.every(Number.isFinite);
  let best=null,bestDistance=Infinity;
  const leaves=doorLeaves(plan);
  // Bounded deterministic search, including concave rooms and occupied centres.
  for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){
    const x=minX+(maxX-minX)*i/40,z=minZ+(maxZ-minZ)*j/40;
    if(!pointInPolygon({x,z},contour,{includeBoundary:false})||pointBlocked(plan,x,z,radius,leaves)||equipmentBlocked(equipment,x,z,radius)||showerBlocked(showers,x,z,radius))continue;
    const distance=preferred?(x-preferredStart.x)**2+(z-preferredStart.z)**2:hasTarget
      ? (Math.hypot(x-focusTarget[0],z-focusTarget[2])-2.4)**2+.002*((x-cx)**2+(z-cz)**2)
      : (x-cx)**2+(z-cz)**2;
    if(distance<bestDistance){best={x,z};bestDistance=distance;}
  }
  return best;
}

export function moveFirstPerson(plan, position, movement, radius = .18, equipment = [], showers = []) {
  const offset = planCenterOffset(plan);
  let x = position.x + offset.x;
  let z = position.z + offset.z;
  const distance = Math.hypot(movement.x, movement.z);
  const steps = Math.max(1, Math.ceil(distance / .04));
  const stepX = movement.x / steps;
  const stepZ = movement.z / steps;

  for (let index = 0; index < steps; index += 1) {
    // 220 mm is a navigation step limit, not an approved construction threshold.
    const blocked = (nextX, nextZ) => pointBlocked(plan, nextX, nextZ, radius) || equipmentBlocked(equipment, nextX, nextZ, radius) || showerBlocked(showers,nextX,nextZ,radius) || Math.abs(walkFloorHeight(showers,nextX,nextZ,plan)-walkFloorHeight(showers,x,z,plan))>.22;
    if (!blocked(x + stepX, z + stepZ)) {
      x += stepX;
      z += stepZ;
      continue;
    }
    if (!blocked(x + stepX, z)) x += stepX;
    if (!blocked(x, z + stepZ)) z += stepZ;
  }

  return { x: x - offset.x, z: z - offset.z };
}
