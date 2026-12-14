import {pointInPolygon,polygonEdges} from './polygonGeometry.js';
import {surfaceFloorLevels,FLOOR_SCENE_ORIGIN_Y} from './floorElevation.js';

export const REPLACE_ROOM_FLOOR='replace-room-floor';
export function showerWithinRoom(s,room) {
 if(!room||![s.x,s.z,s.widthM,s.depthM].every(Number.isFinite)||s.widthM<=0||s.depthM<=0)return false;
 const corners=[{x:s.x,z:s.z},{x:s.x+s.widthM,z:s.z},{x:s.x+s.widthM,z:s.z+s.depthM},{x:s.x,z:s.z+s.depthM}];
 if(!corners.every(p=>pointInPolygon(p,room.contour)))return false;
 const epsilon=1e-8;
 return !polygonEdges(room.contour).some(([a,b])=>{
  let from=0,to=1;
  for(const [axis,min,max] of [['x',s.x,s.x+s.widthM],['z',s.z,s.z+s.depthM]]){
   const delta=b[axis]-a[axis];
   if(Math.abs(delta)<epsilon){if(a[axis]<=min+epsilon||a[axis]>=max-epsilon)return false;continue;}
   const near=(min+epsilon-a[axis])/delta,far=(max-epsilon-a[axis])/delta;
   from=Math.max(from,Math.min(near,far));to=Math.min(to,Math.max(near,far));
   if(from>to)return false;
  }
  return from<=to;
 });
}
export function showerFloorReference(s,finishes=[]) {
 const levels=surfaceFloorLevels(s.surfaceId,finishes),replacement=s.floorPlacement===REPLACE_ROOM_FLOOR;
 const referenceMm=replacement?levels.baseMm:levels.finishedMm;
 return {replacement,valid:Number.isFinite(referenceMm),referenceMm,roomFinishedMm:levels.finishedMm,
  roomBaseMm:levels.baseMm,explicit:levels.explicit,source:levels.source,
  originY:FLOOR_SCENE_ORIGIN_Y+(replacement?0:.001)};
}
