import {roomFloorLevels} from './floorElevation.js';

// Zone heights are local to the finished floor. Lowering a floor cannot invent
// missing wall below the project zero; clip to the existing physical wall.
export function wallFaceLevels(project,face) {
  const floorM=roomFloorLevels(face.roomId,project.surfaceFinishes).finishedMm/1000;
  const topM=project.geometry.walls.find(w=>w.id===face.wallId)?.height??project.geometry.height;
  return {floorM,bottomM:Math.max(0,floorM),topM,clearHeightM:topM-floorM};
}
export function wallFinishIntervals(project,face,assignment) {
  const {floorM,bottomM,topM,clearHeightM}=wallFaceLevels(project,face);
  const split=assignment?.splitFinish;
  const zone=(value,bottom,top,id)=>({...value,zone:id,bottomM:Math.max(bottomM,bottom),topM:Math.min(topM,top),heightM:Math.max(0,Math.min(topM,top)-Math.max(bottomM,bottom))});
  if(split?.enabled&&Number.isFinite(split.heightM)&&split.heightM>0) {
    const boundary=floorM+split.heightM;
    return [zone(assignment,floorM,boundary,'lower'),zone({...assignment,...split,texture:split.texture,splitFinish:undefined},boundary,topM,'upper')].filter(z=>z.heightM>0);
  }
  const fullHeight=assignment?.fullHeight===true || (assignment?.fullHeight===undefined && assignment?.heightM===project.geometry.height);
  const localHeight=fullHeight?clearHeightM:Number(assignment?.heightM)||clearHeightM;
  return [zone(assignment,floorM,floorM+localHeight,'all')].filter(z=>z.heightM>0);
}
