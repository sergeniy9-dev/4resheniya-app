import assert from 'node:assert/strict';
import {floorElevationFixture} from './floor-elevation-fixture.mjs';
import {roomFloorRegions} from '../src/components/vision/roomFloorRegions.js';
import {REPLACE_ROOM_FLOOR,showerFloorReference} from '../src/components/vision/showerPlacement.js';
import {saveShowerDraft,previewShowerDrain,applyShowerDrain} from '../src/components/vision/showerDrain.js';
import {setFloorConstruction,floorConstructionReport} from '../src/components/vision/floorConstruction.js';
import {showerChecks,validateShowerAssemblies} from '../src/components/vision/showerAssembly.js';
import {walkFloorHeight} from '../src/components/vision/firstPersonNavigation.js';
import {polygonArea,pointInPolygon} from '../src/components/vision/polygonGeometry.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {quantitiesCsv,projectReportHtml} from '../src/components/vision/projectOutputs.js';
import {engineeringReadiness} from '../src/components/vision/engineeringReadiness.js';

const {project:p,shower,rooms,workspace}=floorElevationFixture(),room=rooms[0],id=room.surfaceId;
const construction=p.surfaceFinishes.find(f=>f.surfaceId===id).construction;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const plan=p=>({...p.geometry,floorSurfaces:rooms,surfaceFinishes:p.surfaceFinishes,routes:p.routes});
const draft={...shower,floorPlacement:REPLACE_ROOM_FLOOR};
const before=JSON.stringify(p),saved=saveShowerDraft(p,draft);
assert.equal(JSON.stringify(p),before);
assert.deepEqual(saved.routes,p.routes,'Changing construction does not rewrite the pipe');
const regions=roomFloorRegions(room,[draft],construction);
assert.deepEqual(regions.errors,[]);near(regions.areaM2,room.area-1);near(regions.excludedAreaM2,1);
near(regions.contours.reduce((n,c)=>n+polygonArea(c),0),regions.areaM2);
assert.ok(regions.contours.every(c=>!pointInPolygon({x:1,z:1},c)),'No ordinary floor through shower');
const report=floorConstructionReport(saved).find(r=>r.surfaceId===id);
near(report.rows[0].volumeM3,(room.area-1)*.06);near(report.rows[1].volumeM3,(room.area-1)*.01);
assert.equal(showerFloorReference(draft,p.surfaceFinishes).referenceMm,-70);
near(walkFloorHeight([draft],1,1,plan(saved)),.035+.017);
near(walkFloorHeight([draft],2,3,plan(saved)),.035);
const thicker=setFloorConstruction(saved,id,{...construction,layers:construction.layers.map((l,i)=>i===0?{...l,thicknessMm:110}:l)});
near(walkFloorHeight([draft],1,1,plan(thicker)),.035-.033);
assert.ok(walkFloorHeight([draft],1,1,plan(thicker))<walkFloorHeight([draft],2,3,plan(thicker)),'A lowered shower is not masked by Math.max(room floor)');
assert.ok(previewShowerDrain(thicker,draft).valid===false,'Do not invent/clamp an underground pipe elevation');
assert.equal(showerChecks(draft,plan(thicker)).placement.explicit,false);
assert.throws(()=>setFloorConstruction(saved,id,null),/Душевая заменяет/);
assert.throws(()=>setFloorConstruction(saved,id,{...construction,layers:[]}),/Душевая заменяет/);
const noFloor={...p,surfaceFinishes:[]};assert.throws(()=>saveShowerDraft(noFloor,draft),/состав пола/);
const invalid={...draft,x:99};assert.throws(()=>saveShowerDraft(p,invalid),/границы/);
assert.throws(()=>validateShowerAssemblies([{...draft,floorPlacement:'invented'}]),/размещения/);
assert.ok(engineeringReadiness({...saved,surfaceFinishes:[]}).items.some(i=>i.status==='error'&&/состав пола/.test(i.message)));
const corner={...draft,x:Math.min(...room.contour.map(p=>p.x)),z:Math.min(...room.contour.map(p=>p.z))};
near(roomFloorRegions(room,[corner],construction).areaM2,room.area-1);
// Concave room, diagonal walls, touching boundaries, multiple disjoint zones.
for(const contour of [
 [{x:0,z:0},{x:4,z:0},{x:4,z:2},{x:2,z:2},{x:2,z:4},{x:0,z:4}],
 [{x:0,z:0},{x:5,z:0},{x:4,z:4},{x:0,z:4}],
]){
 const r={surfaceId:id,contour,area:polygonArea(contour)};
 const a={...draft,x:0,z:0},b={...draft,id:'second',x:1,z:2};
 const region=roomFloorRegions(r,[a,b],construction);assert.deepEqual(region.errors,[]);near(region.areaM2,r.area-2);
 near(region.contours.reduce((n,c)=>n+polygonArea(c),0),r.area-2);
 const reversed=roomFloorRegions({...r,contour:[...contour].reverse()},[a,b],construction);assert.deepEqual(reversed.errors,[]);near(reversed.areaM2,r.area-2);
}
assert.match(roomFloorRegions(room,[draft,{...draft,id:'overlap'}],construction).errors.join(' '),/пересекаются/);
assert.ok(roomFloorRegions(room,[shower],construction).excludedAreaM2===0,'Legacy showers are never migrated');
assert.deepEqual(roomFloorRegions(room,[shower],construction).contours,[room.contour]);
// Anchored slab datum stays fixed when the ordinary floor grows.
const anchored=setFloorConstruction(saved,id,{...construction,datum:{mode:'base-fixed',baseMm:0,source:'QA, not instructions'}});
const grown=setFloorConstruction(anchored,id,{...anchored.surfaceFinishes.find(f=>f.surfaceId===id).construction,layers:construction.layers.map((l,i)=>i===0?{...l,thicknessMm:110}:l)});
near(showerChecks(draft,plan(anchored)).section.outlet[1],showerChecks(draft,plan(grown)).section.outlet[1]);
let proposal=previewShowerDrain(anchored,draft);assert.ok(proposal.valid,proposal.errors.join(' '));
const linked=applyShowerDrain(anchored,proposal);assert.equal(showerChecks(draft,plan(linked)).connection.status,'linked');
const round=restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[workspace.activePlanId]:linked}})).projects[workspace.activePlanId];
assert.deepEqual(round.finishes.showerAssemblies,linked.finishes.showerAssemblies);assert.deepEqual(round.routes,linked.routes);
const csv=quantitiesCsv(round),html=projectReportHtml(round);
assert.match(csv,/Без повторного учёта/);assert.match(csv,/исключается из слоёв комнаты/);assert.match(html,/Замена участка пола/);
assert.doesNotMatch(html,/Объёмы отдельно от общей конструкции пола; возможное пересечение/);
assert.match(quantitiesCsv({...saved,surfaceFinishes:[]}),/Не определён/);
console.log('PASS shower floor integration: exact net areas, convex/concave/diagonal/corner cuts, volumes, common datum, lower walking surface, no implicit pipe edits, invalid/stale refs, legacy, import and reports');
