import assert from 'node:assert/strict';
import {projectContext, selectedProjectContext, contextRoomsForPath} from '../src/components/vision/projectContext.js';
import {waterFixture} from './water-network-fixture.mjs';
import {floorRouteBindingFixture} from './floor-route-binding-fixture.mjs';
import {createRoomRegistry} from '../src/components/vision/roomIdentity.js';
import {createWorkspace, createEmptyProject, restoreWorkspace, duplicateProject, routeLength} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {setWaterShutoff} from '../src/components/vision/waterNetwork.js';
import {equipmentPorts, createEquipment} from '../src/components/vision/equipmentModel.js';
import {previewFloorRouteBinding, applyFloorRouteBinding} from '../src/components/vision/floorRouteBinding.js';

const w=waterFixture(), id=w.activePlanId, p=w.projects[id];
p.geometry.walls.push({...p.geometry.walls[0],id:'divider',x1:6,z1:0,x2:6,z2:8,thickness:.1}, {...p.geometry.walls[0],id:'wet-divider',x1:6,z1:3.5,x2:10,z2:3.5,thickness:.1});
p.roomRegistry=createRoomRegistry(p.geometry);
const rooms=floorSurfaces(p);assert.equal(rooms.length,3);
p.equipment=p.equipment.map(e=>({...e,roomId:contextRoomsForPath(rooms,[e.position])[0]?.id||rooms[0].id}));
p.roomRegistry=p.roomRegistry.map(r=>({...r,name:contextRoomsForPath([rooms.find(room=>room.id===r.id)],[[7,0,2.5]]).length?'Кухня':contextRoomsForPath([rooms.find(room=>room.id===r.id)],[[7,0,4.5]]).length?'Санузел':'Инженерный узел'}));
const before=JSON.stringify(p),c=projectContext(p),row=id=>c.routes.find(r=>r.id===id),system=c.systems.find(s=>s.id==='cws');
assert.equal(system.routes.length,p.routes.filter(r=>r.kind==='pipe-cws').length);
assert.equal(system.lengthM,system.routes.reduce((sum,r)=>sum+routeLength(r.route),0));
assert.ok(system.roomIds.length>=3,'One water system spans all three rooms');
assert.equal(new Set(system.routes.map(r=>r.id)).size,system.routes.length);
assert.deepEqual(row('cs').source.target,{type:'equipment',id:'man'});
assert.deepEqual(row('cs').destination.target,{type:'equipment',id:'sink'});
assert.equal(row('cs').destination.status,'connected');assert.equal(row('cs').water.status,'available');
assert.equal(row('lab').source.status,'free');assert.equal(row('lab').water.status,'unverified');
assert.equal(selectedProjectContext(c,{type:'equipment',id:'sink'}).ports.find(p=>p.id==='cws').status,'connected');
assert.equal(selectedProjectContext(c,{type:'equipment',id:'sink'}).routeIds.length,3);
assert.equal(selectedProjectContext(c,{type:'equipment',id:'missing'}),null);assert.equal(selectedProjectContext(c,null),null);
assert.equal(selectedProjectContext(c,{type:'wall',id:'divider'}),null);
assert.equal(projectContext(setWaterShutoff(p,'cv',true)).routes.find(r=>r.id==='cs').water.status,'isolated');
assert.equal(row('cs').water.pressureAtPoints,null);assert.equal(row('cs').water.flowLMin,null);
for(const change of [r=>({...r,destinationPort:{equipmentId:'deleted',portId:'cws'}}),r=>({...r,destinationPort:{equipmentId:'sink',portId:'absent'}}),r=>({...r,points:[...r.points.slice(0,-1),[8,1,4]]})]){
 const q={...p,routes:p.routes.map(r=>r.id==='cs'?change(r):r)},bad=projectContext(q).routes.find(r=>r.id==='cs');assert.equal(bad.destination.status,'invalid');assert.equal(bad.water.status,'unverified');
}
const nearby={...p,routes:p.routes.map(r=>{if(r.id!=='cs')return r;const {destinationPort,...rest}=r;return rest;})};
assert.equal(selectedProjectContext(projectContext(nearby),{type:'equipment',id:'sink'}).ports.find(p=>p.id==='cws').status,'nearby');
assert.ok(!selectedProjectContext(projectContext(nearby),{type:'equipment',id:'sink'}).routeIds.includes('cs'));
const renamed={...p,roomRegistry:p.roomRegistry.map(r=>({...r,name:`Новое ${r.name}`}))};assert.ok(projectContext(renamed).rooms.every(r=>r.name.startsWith('Новое')));
assert.equal(JSON.stringify(p),before,'Derived context never changes the project');
const loaded=restoreWorkspace(JSON.stringify(w)),copy=duplicateProject(loaded,id);
assert.deepEqual(projectContext(loaded.projects[id]).systems.map(s=>[s.id,s.lengthM]),c.systems.map(s=>[s.id,s.lengthM]));
assert.deepEqual(projectContext(copy.projects[copy.activePlanId]).routes.map(r=>[r.id,r.source.status,r.destination.status]),c.routes.map(r=>[r.id,r.source.status,r.destination.status]));
// Reversed / diagonal paths crossing concave rooms, vertical segments and boundary contact.
const contour=[{x:0,z:0},{x:4,z:0},{x:4,z:4},{x:3,z:4},{x:3,z:1},{x:1,z:1},{x:1,z:4},{x:0,z:4}],synthetic=[{surfaceId:'concave',contour}];
for(const path of [[[-1,0,2],[5,0,2]],[[5,3,2],[-1,2,2]],[[-1,0,-1],[5,3,5]],[[0,0,2],[0,3,2]],[[.5,0,2],[.5,3,2]]])assert.equal(contextRoomsForPath(synthetic,path).length,1);
assert.equal(contextRoomsForPath(synthetic,[[2,0,2],[2,3,2]]).length,0);assert.equal(contextRoomsForPath(synthetic,[[-1,0,5],[5,0,5]]).length,0);
// Exact electrical proxy links, never service port proximity.
let ep=createEmptyProject(createWorkspace(),{name:'Electrical context QA',width:6,depth:6,height:3});let e=createEquipment(ep.projects[ep.activePlanId],'air-conditioner',[3,2.4,3],'ac');
const electric=equipmentPorts(e.equipment[0]).find(p=>p.system==='electric');
e.devices=[{id:'panel',type:'panel',name:'Щит',point:[1,1,1]},{id:'proxy',type:'socket',name:'Сплит · питание',equipmentId:'ac',portId:electric.id,point:electric.point}];
e.routes=[{id:'power',name:'Линия питания',kind:'cable',points:[e.devices[0].point,e.devices[1].point],sourceId:'panel',destinationId:'proxy'}];
assert.equal(selectedProjectContext(projectContext(e),{type:'equipment',id:'ac'}).ports.find(p=>p.system==='electric').status,'connected');
assert.equal(selectedProjectContext(projectContext(e),{type:'device',id:'proxy'}).owner.id,'ac');
const shifted={...e,devices:e.devices.map(d=>d.id==='proxy'?{...d,point:[3,2.3,3]}:d),routes:e.routes.map(r=>({...r,points:[r.points[0],[3,2.3,3]]}))};
assert.equal(projectContext(shifted).routes[0].destination.status,'invalid','Even matching line/device cannot mask a shifted equipment proxy');
assert.equal(selectedProjectContext(projectContext(shifted),{type:'equipment',id:'ac'}).ports.find(p=>p.system==='electric').status,'invalid');
const noProxy={...e,devices:[e.devices[0]],routes:[]};assert.equal(selectedProjectContext(projectContext(noProxy),{type:'equipment',id:'ac'}).ports.find(p=>p.system==='electric').status,'free');
// Explicit floor hosts, stale records, unmatched current segments, no duplicate totals.
const f=floorRouteBindingFixture(),bound=applyFloorRouteBinding(f.project,previewFloorRouteBinding(f.project,'qa-gravity',0,f.options)),fc=projectContext(bound);
assert.equal(fc.installations[0].status,'recorded');assert.equal(fc.installations[0].host.target.id,f.room.surfaceId);
assert.deepEqual(selectedProjectContext(fc,{type:'floor',id:f.room.surfaceId}).routeIds,['qa-gravity']);
const moved={...bound,routes:bound.routes.map(r=>r.id==='qa-gravity'?{...r,points:[r.points[0],[3.1,.35,1]]}:r)},mc=projectContext(moved);
assert.equal(mc.installations.find(s=>s.routeId==='qa-gravity'&&s.status==='stale').lengthM,null);
assert.equal(mc.installations.filter(s=>s.routeId==='qa-gravity'&&s.status==='missing').length,1);
assert.equal(mc.installations.filter(s=>s.routeId==='qa-gravity'&&s.index>=0).reduce((sum,s)=>sum+s.lengthM,0),routeLength(moved.routes[0]));
const changedHost={...bound,surfaceFinishes:bound.surfaceFinishes.map(f=>({...f,construction:{...f.construction,note:'Host changed'}}))};assert.equal(projectContext(changedHost).installations[0].status,'stale');
const empty=projectContext({geometry:{walls:[],openings:[],height:3},roomRegistry:[],routes:[],equipment:[],devices:[]});assert.equal(empty.routes.length,0);assert.equal(empty.rooms.length,0);
console.log('PASS unified context: whole cross-room systems, exact service/electrical IDs, no proximity links, unknown/isolated water, concave/diagonal location, renamed rooms, explicit floor hosts/stale sections, no duplicate length, immutable reload/copy and empty project');
