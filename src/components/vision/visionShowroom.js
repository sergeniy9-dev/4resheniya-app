import {createVisionBenchmark86} from './visionBenchmark86.js';
import {checkedGeometry} from './planGeometry.js';
import {floorSurfaces} from './surfaceCommands.js';
import {mountDeviceOnWall} from './deviceWallMount.js';
import {equipmentPorts,createEquipment,editEquipment} from './equipmentModel.js';
import {orthogonalRoutePoints} from './orthogonalRoutes.js';

// A separate demo, not an automatic migration of a user's project.
export function createVisionShowroom() {
 let p=createVisionBenchmark86();const scale=1.9;
 // Record only exact, unique factory connections BEFORE scaling the apartment.
 const kinds={ 'pipe-cws':'cws','pipe-hws':'hws','pipe-sewer':'sewer','pipe-heating':'heating',vent:'vent','cable-data':'data' };
 for(const r of p.routes){
  const ports=p.equipment.flatMap(e=>equipmentPorts(e)).filter(port=>port.system===kinds[r.kind]);
  for(const [end,field] of [[0,'sourcePort'],[r.points.length-1,'destinationPort']]){
   const candidates=ports.filter(port=>Math.hypot(...port.point.map((v,i)=>v-r.points[end][i]))<1e-7);
   if(candidates.length===1)r[field]={equipmentId:candidates[0].equipmentId,portId:candidates[0].id};
  }
 }
 const point=v=>[v[0]*scale,v[1],v[2]];
 const oldWalls=p.geometry.walls;
 p.geometry=checkedGeometry({...p.geometry,walls:oldWalls.map(w=>({...w,x1:w.x1*scale,x2:w.x2*scale})),openings:p.geometry.openings.map(o=>{
  const old=oldWalls.find(w=>w.id===o.wallId),next=p.geometry.walls.find(w=>w.id===o.wallId);
  const ratio=Math.hypot((next.x2-next.x1)*scale,next.z2-next.z1)/Math.hypot(old.x2-old.x1,old.z2-old.z1);
  return {...o,position:o.position*ratio};
 })});
 p.name='VISION Showroom · просторная квартира';
 p.roomRegistry=p.roomRegistry.map(r=>({...r,anchor:[r.anchor[0]*scale,r.anchor[1]]}));
 p.devices=p.devices.map(d=>mountDeviceOnWall({...d,point:point(d.point)},p.geometry));
 p.equipment=p.equipment.map(e=>({...e,position:point(e.position)}));
 p.routes=p.routes.map(r=>({...r,points:r.points.map(point),hiddenWorkStatus:'planned',hiddenWorkAct:'',name:r.name.replace('benchmark','шоурум')}));
 for(const r of p.routes){
  for(const [end,field] of [[0,'sourcePort'],[r.points.length-1,'destinationPort']]){
   const ref=r[field];if(ref){const e=p.equipment.find(e=>e.id===ref.equipmentId);const port=e&&equipmentPorts(e).find(port=>port.id===ref.portId);if(port)r.points[end]=[...port.point];}
  }
  const source=p.devices.find(d=>d.id===r.sourceId),destination=p.devices.find(d=>d.id===r.destinationId);
  if(source)r.points[0]=[...source.point];if(destination)r.points[r.points.length-1]=[...destination.point];
  r.points=orthogonalRoutePoints(r.points);
 }
 const rooms=floorSurfaces(p);
 // The sensor is a separate body, not part of the bath envelope. New demos only.
 const bathSensor=p.equipment.find(e=>e.type==='leak-sensor'&&e.name.includes('санузел'));
 if(bathSensor)p=editEquipment(p,bathSensor.id,{position:[12.4,0,2.75]});
 const kitchenSensor=p.equipment.find(e=>e.type==='leak-sensor'&&e.name.includes('мойкой'));
 if(kitchenSensor)p=editEquipment(p,kitchenSensor.id,{position:[9,0,.9]});
 p=editEquipment(p,'b86-eq-bathtub',{type:'bathtub-corner',name:'Ванна · треугольная угловая',size:[1.8,.62,1.8],position:[13.16,0,1.04],rotation:0});
 // Only new factory water branches are rebuilt; saved/manual projects are untouched.
 p.routes=p.routes.map(r=>{
  if(!['pipe-cws','pipe-hws'].includes(r.kind) || !r.sourcePort || !r.destinationPort) return r;
  const start=r.points[0],end=r.points.at(-1);
  return {...r,points:orthogonalRoutePoints([start,[start[0],.18,start[2]],[end[0],.18,start[2]],[end[0],.18,end[2]],end])};
 });
 p.ceilings=p.ceilings.map((c,i)=>{const room=rooms.find(r=>r.name===p.roomRegistry[i]?.name)||rooms[i];if(!room)return c;const xs=room.contour.map(v=>v.x),zs=room.contour.map(v=>v.z);return {...c,x:Math.min(...xs),z:Math.min(...zs),width:Math.max(...xs)-Math.min(...xs),depth:Math.max(...zs)-Math.min(...zs),contour:room.contour.map((v,j)=>({...v,id:`showroom-${i}-${j}`})),mounts:(c.mounts||[]).map(m=>({...m,x:m.x*scale}))};});
 p.finishes.wallAssignments=[];
 p.finishes.floorJoints=[];
 const showerRoom=rooms.find(r=>r.name==='Санузел');
 if(showerRoom)p.finishes.showerAssemblies=[{id:'showroom-shower',surfaceId:showerRoom.surfaceId,name:'Душевая · эскиз линейного трапа',x:13,z:1.4,widthM:1.2,depthM:1.2,slopePercent:2,baseMm:20,screedMm:40,waterproofMm:2,adhesiveMm:5,tileMm:10,drainDepthMm:60,routeId:'',source:''}];
 const placements=[['sofa',[4,0,1.4]],['dining-table',[8.8,0,2.6]],['bed',[16.3,0,5.7]],['bed',[3,0,6.2]],['desk',[9,0,7.2]],['air-conditioner',[6,2.4,.3]],['air-conditioner',[16.3,2.4,7.7]]];
 for(const [i,[type,position]] of placements.entries())p=createEquipment(p,type,position,`showroom-eq-${i}`);
 p.review=(p.review||[]).map(r=>({...r,status:'todo',note:'Шоурум: требуется отдельная проверка узлов, нагрузок, уклонов и монтажных зон. Не нормативный эталон.'}));
 return p;
}
