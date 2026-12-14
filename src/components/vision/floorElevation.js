import {pointInPolygon} from './polygonGeometry.js';
import {floorSurfaces} from './surfaceCommands.js';

// Rendering origin, not the thickness of concrete or a project floor layer.
export const FLOOR_SCENE_ORIGIN_Y=.035;
export function floorLevels(construction) {
 // Persisted constructions are validated on save/import. Avoid rebuilding the
 // complete quantity section on every navigation frame.
 const explicit=!!construction?.datum;
 const thicknessMm=construction?.layers?.length?construction.layers.reduce((sum,l)=>sum+l.thicknessMm,0):null;
 const baseMm=explicit?(Number.isFinite(construction.datum.baseMm)?construction.datum.baseMm:null):thicknessMm===null?null:-thicknessMm;
 const finishedMm=explicit?(baseMm!==null&&thicknessMm!==null?baseMm+thicknessMm:null):0;
 return {explicit,thicknessMm,finishedMm,baseMm,source:construction?.datum?.source||''};
}
export function floorSceneHeight(construction) {
 return FLOOR_SCENE_ORIGIN_Y+floorLevels(construction).finishedMm/1000;
}
export function surfaceFloorLevels(surfaceId,finishes=[]) {
 return floorLevels(finishes.find(f=>f.surfaceId===surfaceId)?.construction);
}
export const roomFloorLevels = (roomId, finishes=[]) => surfaceFloorLevels(`floor:${roomId}`, finishes);
export function validateRoomFloorElevations(finishes,heightM) {
 if((finishes||[]).some(f=>f.construction?.datum&&floorLevels(f.construction).finishedMm===null))throw Error('Отметка основания не задана.');
 if((finishes||[]).some(f=>f.construction?.datum&&floorLevels(f.construction).finishedMm>=heightM*1000))throw Error('Чистый пол достигает верха помещения. Проверьте основание и толщины.');
}
export function roomFloorAt(plan,x,z) {
 const room=plan?.floorSurfaces?.find(r=>pointInPolygon({x,z},r.contour));
 if(room)return {room,...surfaceFloorLevels(room.surfaceId,plan.surfaceFinishes)};
 // Doorway halves use the neighbouring levels; no artificial dip to zero.
 for(const opening of plan?.openings||[]){
  if(opening.type!=='door'||opening.sillHeight>0)continue;
  const wall=plan.walls?.find(w=>w.id===opening.wallId);if(!wall)continue;
  const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);if(!length)continue;
  const ux=(wall.x2-wall.x1)/length,uz=(wall.z2-wall.z1)/length,dx=x-wall.x1,dz=z-wall.z1;
  const along=dx*ux+dz*uz,normal=-dx*uz+dz*ux;
  if(along<opening.position||along>opening.position+opening.width||Math.abs(normal)>wall.thickness/2+.000001)continue;
  const side=doorwayFloorLevels(plan,plan.surfaceFinishes,opening)?.sides.find(s=>s.direction===(normal<0?-1:1));
  if(side)return {room:plan.floorSurfaces.find(r=>r.surfaceId===side.surfaceId),...side};
 }
 return null;
}
export function doorwayFloorLevels(plan,finishes,opening) {
 const wall=plan.walls?.find(w=>w.id===opening.wallId);
 if(!wall)return null;
 const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
 if(!length||opening.width<=0||opening.position<0||opening.position+opening.width>length+.001)return null;
 const ux=(wall.x2-wall.x1)/length,uz=(wall.z2-wall.z1)/length;
 const x=wall.x1+ux*(opening.position+opening.width/2),z=wall.z1+uz*(opening.position+opening.width/2),distance=wall.thickness/2+.03;
 const sides=[-1,1].map(side=>{
  const room=plan.floorSurfaces?.find(r=>pointInPolygon({x:x-uz*distance*side,z:z+ux*distance*side},r.contour));
  if(!room)return null;
  const levels=surfaceFloorLevels(room.surfaceId,finishes),sillMm=(opening.sillHeight||0)*1000;
  return {surfaceId:room.surfaceId,name:room.name,direction:side,...levels,sillOffsetMm:sillMm-levels.finishedMm,clearHeightMm:Number.isFinite(opening.height)?(opening.height*1000+sillMm-Math.max(levels.finishedMm,sillMm)):null};
 }).filter(Boolean);
 const deltaMm=sides.length===2?sides[1].finishedMm-sides[0].finishedMm:null;
 return {openingId:opening.id,name:opening.name||'Дверной проём',sides,deltaMm};
}
export function floorJointLevelSignature(joint,finishes=[]) {
 return JSON.stringify(joint.sides.map(side=>{const levels=surfaceFloorLevels(side.room.surfaceId,finishes);return [side.room.surfaceId,levels.explicit,levels.finishedMm];}));
}
// Read-only consequences. Existing equipment, route points and openings do not move.
export function floorElevationConsequences(project,room,construction,rooms=floorSurfaces(project)) {
 const levels=floorLevels(construction);
 if(levels.finishedMm===null)return {levels,incomplete:true,doors:[],equipment:[],devices:[],routes:[],clearRoomHeightMm:null};
 const finishes=[...(project.surfaceFinishes||[]).filter(f=>f.surfaceId!==room.surfaceId),{surfaceId:room.surfaceId,construction}];
 const plan={...project.geometry,floorSurfaces:rooms};
 const doors=(plan.openings||[]).filter(o=>o.type==='door').map(o=>doorwayFloorLevels(plan,finishes,o)).filter(d=>d?.sides.some(s=>s.surfaceId===room.surfaceId));
 const contains=point=>pointInPolygon({x:point[0],z:point[2]},room.contour);
 const equipment=(project.equipment||[]).filter(item=>contains(item.position)).map(item=>({id:item.id,name:item.name,bottomOffsetMm:item.position[1]*1000-levels.finishedMm}));
 const devices=(project.devices||[]).filter(item=>contains(item.point)).map(item=>({id:item.id,name:item.name,heightMm:item.point[1]*1000-levels.finishedMm}));
 const routes=(project.routes||[]).filter(route=>route.points.some(contains)).map(route=>({id:route.id,name:route.name}));
 return {levels,doors,equipment,devices,routes,clearRoomHeightMm:project.geometry.height*1000-levels.finishedMm};
}
