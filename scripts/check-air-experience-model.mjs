import assert from 'node:assert/strict';
import {createVentilationBenchmark} from '../src/components/vision/climateBenchmark.js';
import {airTerminals,selectedAirTerminal,terminalDirectionGuides,terminalCeilingInspection} from '../src/components/vision/airExperienceModel.js';
import {pointInPolygon,polygonArea} from '../src/components/vision/polygonGeometry.js';
import {equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {roomWalkStart} from '../src/components/vision/firstPersonNavigation.js';

const p=createVentilationBenchmark(),before=JSON.stringify(p),ts=airTerminals(p);
assert.equal(ts.length,7);
for(const t of ts){
  assert.ok(t.ready);assert.equal(selectedAirTerminal(ts,{type:'equipment',id:t.item.id}),t);assert.equal(selectedAirTerminal(ts,{type:'route',id:t.branch.routeId}),t);
  const cut=terminalCeilingInspection(p,t).hole;assert.ok(cut);assert.ok(polygonArea(cut.contour)>.5);
  assert.ok(Math.abs(t.item.position[1]-cut.bottom)<.005,'QA grille underside must use actual room ceiling datum');
  const end=t.purpose==='supply'?t.branch.points.at(-1):t.branch.points[0];assert.deepEqual(end,equipmentPorts(t.item)[0].point);
  const main=t.branch.points[t.purpose==='supply'?0:3];assert.ok(main[1]-t.branch.diameterMm/2000>cut.bottom,'QA main duct must not protrude below the finish');
  const paths=terminalDirectionGuides(p,t);assert.equal(paths.length,4);
  for(const path of paths){assert.ok(path.every(v=>pointInPolygon({x:v[0],z:v[2]},t.room.contour,{includeBoundary:false})));assert.ok(t.purpose==='supply'?path.at(-1)[1]<path[0][1]:path.at(-1)[1]>path[0][1]);}
}
assert.equal(JSON.stringify(p),before,'Viewing/selecting/inspection must be read-only');
const t=ts.find(t=>t.purpose==='supply'),stale=structuredClone(p);stale.routes.find(r=>r.id===t.branch.routeId).diameterMm+=5;
const viewPoint=roomWalkStart({...p.geometry,climate:p.climate},t.room,p.equipment,.18,p.finishes.showerAssemblies,t.item.position);
assert.ok(viewPoint&&pointInPolygon(viewPoint,t.room.contour));assert.ok(Math.abs(Math.hypot(viewPoint.x-t.item.position[0],viewPoint.z-t.item.position[2])-2.4)<.15,'Inspection must have a comfortable safe distance, not stand under the grille');
const invalid=airTerminals(stale).find(v=>v.item.id===t.item.id);assert.ok(!invalid.ready);assert.deepEqual(terminalDirectionGuides(stale,invalid),[]);
const zero=structuredClone(p);zero.climate.ventilation.branches.find(b=>b.routeId===t.branch.routeId).flowM3h=0;assert.deepEqual(terminalDirectionGuides(zero,airTerminals(zero).find(v=>v.item.id===t.item.id)),[]);
const unknown=structuredClone(p);unknown.climate.ventilation.branches.find(b=>b.routeId===t.branch.routeId).flowM3h=null;assert.deepEqual(terminalDirectionGuides(unknown,airTerminals(unknown).find(v=>v.item.id===t.item.id)),[]);
const unconfigured={...p,climate:undefined};assert.ok(airTerminals(unconfigured).every(t=>!t.ready));assert.equal(selectedAirTerminal(ts,{type:'wall',id:t.item.id}),null);
const blocked=structuredClone(p);blocked.equipment.push({id:'test-obstacle',type:'sofa',position:[t.item.position[0],t.item.position[1]-.4,t.item.position[2]],rotation:0,size:[1,.4,1]});assert.equal(terminalDirectionGuides(blocked,t).length,0);
const cutProject=structuredClone(p),c=cutProject.ceilings.find(c=>c.id===terminalCeilingInspection(p,t).hole.ceilingId),[x,y,z]=t.item.position;
c.type='hybrid';c.assembly={geometry:{mode:'inner-contour',innerContour:[{x:x-.2,z:z-.8},{x:x+.2,z:z-.8},{x:x+.2,z:z+.8},{x:x-.2,z:z+.8}]}};
assert.equal(terminalCeilingInspection(cutProject,t).hole,null,'Do not cut across a hybrid seam');
c.type='drywall';c.contour=[{x:x-.7,z:z-.7},{x:x+.7,z:z-.7},{x:x+.7,z:z+.7},{x:x+.1,z:z+.7},{x:x+.1,z:z+.15},{x:x-.1,z:z+.15},{x:x-.1,z:z+.7},{x:x-.7,z:z+.7}];
assert.equal(terminalCeilingInspection(cutProject,t).hole,null,'Corners alone must not permit a hole across a concave boundary');
assert.equal(terminalCeilingInspection(p,{...t,item:{...t.item,position:[x,y-1,z]}}).hole,null);
console.log('PASS air experience: read-only room/port identity, actual ceiling datum, duct clearance, contained direction symbols, stale/zero/unknown/obstacle guards, hybrid and concave cut boundaries');
