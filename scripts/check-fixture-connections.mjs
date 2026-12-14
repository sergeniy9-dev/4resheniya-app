import {expandSelection,setPlacementGroup,copyPlacementGroup,snapPlacement} from '../src/components/vision/placementGroups.js';
import {previewPlacement} from '../src/components/vision/placementSelection.js';
import assert from 'node:assert/strict';
import { createEmptyProject, createWorkspace, restoreWorkspace } from '../src/components/vision/workspaceModel.js';
import { createEquipment, equipmentPort } from '../src/components/vision/equipmentModel.js';
import { fixtureConnectionOptions, planFixtureConnection } from '../src/components/vision/fixtureConnections.js';
import { saveShowerDraft } from '../src/components/vision/showerDrain.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { defaultFinishes } from '../src/components/vision/projectWorkflow.js';
import { drainageNetwork } from '../src/components/vision/drainageNodes.js';
import { reportQuantities } from '../src/components/vision/projectOutputs.js';
import { editServiceRoute, moveServicePoint, removeServiceRoute, serviceLength, slopeSegments } from '../src/components/vision/servicesModel.js';

const workspace = createEmptyProject(createWorkspace(), {name:'Тест монтажа воды',width:10,depth:8,height:3.2});
const id = workspace.activePlanId;
const blank = workspace.projects[id];
assert.deepEqual(fixtureConnectionOptions(blank,'pipe-cws'),{sources:[],destinations:[]});
let project = blank;
for (const [type,position,key] of [
  ['water-manifold',[1,1,1],'manifold'],
  ['water-inlet-cws',[.5,0,2],'cws-inlet'],
  ['water-inlet-hws',[.8,0,2],'hws-inlet'],
  ['sink',[2,0,3],'sink'],
  ['washing-machine',[3,0,5],'washer'],
  ['shower-mixer',[7,1,7.2],'mixer'],
  ['sewer-riser-multi',[8,-.25,6],'riser'],
  ['sewer-riser',[6,.10,6],'high-riser'],
]) project = createEquipment(project,type,position,key);

const floor = floorSurfaces(project)[0];
project = saveShowerDraft({...project,finishes:defaultFinishes()},{
  id:'shower',surfaceId:floor.surfaceId,name:'Душевая',x:7,z:6,
  widthM:1,depthM:1,slopePercent:2,baseMm:10,screedMm:30,waterproofMm:2,adhesiveMm:4,
  tileMm:8,drainDepthMm:40,routeId:'',source:'Проектная отметка тестовой душевой',
});

const port = (equipmentId,portId)=>({equipmentId,portId});
const mount = (options)=>{
  const result = planFixtureConnection(project,options);
  project = result.project;
  return result.route;
};
const checkpoint = structuredClone(project);
for (const type of ['cws','hws']) {
  const kind = `pipe-${type}`;
  mount({id:`${type}-feed`,kind,source:port(`${type}-inlet`,'out'),destination:port('manifold',`${type}-in`)});
  mount({id:`${type}-sink`,kind,source:port('manifold',`${type}-1`),destination:port('sink',type),
    bends:[[1.8,.34,2.1]],material:'Проектная труба'});
}
mount({id:'cws-washer',kind:'pipe-cws',source:port('manifold','cws-2'),destination:port('washer','cws')});
{
  const snapshot=JSON.stringify(project);
  const ids=['manifold','sink'];
  const grouped={...project,equipment:setPlacementGroup(project,ids)};
  const copy=copyPlacementGroup(grouped,ids);
  const {equipment,devices,routes}=copy;
  const saved=restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[id]:{...grouped,equipment,devices,routes}}})).projects[id];
  assert.deepEqual(expandSelection(saved.equipment,['sink']),ids);
  assert.deepEqual(expandSelection(saved.equipment,[copy.ids[0]]),copy.ids);
  assert.equal(saved.routes.length,project.routes.length+2);
  for(const route of saved.routes.slice(-2)){
    const old=project.routes.find(r=>r.kind===route.kind&&r.destinationPort.equipmentId==='sink');
    assert.equal(route.sourcePort.equipmentId,copy.ids[0]);
    assert.equal(route.destinationPort.equipmentId,copy.ids[1]);
    assert.notEqual(route.id,old.id);
    assert(Math.abs(serviceLength(route)-serviceLength(old))<1e-8);
    assert(reportQuantities(saved).routes.some(row=>row.id===route.id));
  }
  assert.equal(expandSelection(setPlacementGroup(saved,copy.ids,true),[copy.ids[0]]).length,1);
  assert.equal(JSON.stringify(project),snapshot);
  const groupMove=previewPlacement(saved,copy.ids[0],{position:equipment.at(-2).position.map((v,i)=>i===0?v+.05:v)},copy.ids);
  assert(groupMove.valid,groupMove.message);
  assert.deepEqual(groupMove.project.routes.slice(0,project.routes.length),saved.routes.slice(0,project.routes.length));
  const washer=project.equipment.find(e=>e.id==='washer');
  const wallTarget=washer.size[0]/2+project.geometry.walls[0].thickness/2;
  assert.equal(snapPlacement(project,'washer',[wallTarget+.015,0,5],['washer'])[0],wallTarget);
  assert.equal(snapPlacement(project,'washer',[2.02,0,4],['washer'])[0],2);
  console.log('PASS group copy, independent links, quantities, undoable ungroup, wall and centre snaps');
  const move=previewPlacement(project,'manifold',{position:[1.5,1,1]},ids);
  assert(move.valid,move.message);
  const restored=restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[id]:move.project}})).projects[id];
  for(const key of ['cws-sink','hws-sink']){
    const prior=project.routes.find(r=>r.id===key);
    const route=restored.routes.find(r=>r.id===key);
    assert.deepEqual(route.sourcePort,prior.sourcePort);
    assert.deepEqual(route.destinationPort,prior.destinationPort);
    assert(route.points.every(([x,y,z],i)=>Math.abs(x-prior.points[i][0]-.5)<1e-8&&y===prior.points[i][1]&&z===prior.points[i][2]));
    assert(Math.abs(serviceLength(route)-serviceLength(prior))<1e-8);
  }
  assert.deepEqual(restored.routes.find(r=>r.id==='cws-washer').points.at(-1),project.routes.find(r=>r.id==='cws-washer').points.at(-1));
  assert.equal(previewPlacement(project,'manifold',{position:[2,1,3]},ids).valid,false);
  assert.equal(JSON.stringify(project),snapshot);
  console.log('PASS group translation: internal bends, fixed external end, blocked washer, reload and lengths');
}

mount({id:'cws-mixer',kind:'pipe-cws',source:port('manifold','cws-3'),destination:port('mixer','cws'),bends:[[6.5,1.3,7.15]]});
mount({id:'hws-mixer',kind:'pipe-hws',source:port('manifold','hws-2'),destination:port('mixer','hws'),bends:[[6.5,1.38,7.3]]});
const cold = fixtureConnectionOptions(project,'pipe-cws');
assert.equal(cold.destinations.find(ref=>ref.equipmentId === 'washer').routeId,'cws-washer');
assert.equal(fixtureConnectionOptions(project,'pipe-hws').destinations.some(ref=>ref.equipmentId === 'washer'),false);
assert.throws(()=>planFixtureConnection(project,{
  id:'duplicate',kind:'pipe-cws',source:port('manifold','cws-1'),destination:port('washer','cws'),
}),/занят/);

const wastewater = 'pipe-sewer';
const drains = [
  mount({id:'sink-drain',kind:wastewater,source:port('sink','sewer'),destination:port('riser','branch-1'),bends:[[2.3,1.5]]}),
  mount({id:'washer-drain',kind:wastewater,source:port('washer','sewer'),destination:port('riser','branch-2')}),
  mount({id:'shower-drain',kind:wastewater,source:{showerId:'shower'},destination:port('riser','branch-low'),
    installation:'В конструкции пола'}),
];
assert.equal(project.finishes.showerAssemblies[0].routeId,'shower-drain');
assert.throws(()=>planFixtureConnection(project,{
  kind:wastewater,replaceId:'shower-drain',source:{showerId:'shower'},destination:port('high-riser','branch'),
}),/падение/);
assert.throws(()=>planFixtureConnection(project,{
  kind:wastewater,replaceId:'washer-drain',source:port('sink','sewer'),destination:port('riser','branch-1'),
}),/больше не относится/);
assert.throws(()=>planFixtureConnection(project,{
  kind:wastewater,replaceId:'washer-drain',source:port('washer','sewer'),destination:port('riser','branch-1'),
}),/занят/);
const reworked = mount({
  kind:wastewater,replaceId:'sink-drain',source:port('sink','sewer'),
  destination:port('riser','branch-1'),bends:[[4.7,2.0]],
});
assert.equal(reworked.id,'sink-drain');
assert.notEqual(serviceLength(reworked),serviceLength(drains[0]));
assert.deepEqual(checkpoint.routes,[]);

const reloaded = restoreWorkspace(JSON.stringify({
  ...workspace,projects:{...workspace.projects,[id]:project},
})).projects[id];
const sewerRows = drainageNetwork(reloaded).routes;
const quantities = reportQuantities(reloaded).routes;
for (const route of reloaded.routes) {
  if (route.sourcePort) {
    const equipment = reloaded.equipment.find(item=>item.id === route.sourcePort.equipmentId);
    assert.deepEqual(route.points[0],equipmentPort(equipment,route.sourcePort.portId).point);
  }
  const receiver = reloaded.equipment.find(item=>item.id === route.destinationPort.equipmentId);
  assert.deepEqual(route.points.at(-1),equipmentPort(receiver,route.destinationPort.portId).point);
  assert.equal(quantities.find(row=>row.id === route.id).length,serviceLength(route));
  if (route.kind === wastewater) {
    assert.ok(slopeSegments(route).every(segment=>segment.drop > 0));
    const row = sewerRows.find(row=>row.id === route.id);
    assert.equal(row.source.status,'connected');
    assert.equal(row.destination.status,'connected');
  }
}
assert.equal(reloaded.finishes.showerAssemblies[0].routeId,'shower-drain');
assert.throws(()=>moveServicePoint(reloaded,'shower-drain',0,[7.8,.1,6]),/привязано к трапу/);
const removed = removeServiceRoute(reloaded,'shower-drain');
assert.equal(removed.finishes.showerAssemblies[0].routeId,'');
assert.equal(reloaded.finishes.showerAssemblies[0].routeId,'shower-drain');
assert.equal(removed.routes.some(route=>route.id === 'shower-drain'),false);

for (const type of ['cat-kitchen-sink','cat-shower-enclosure','cat-shower-tray','cat-dishwasher']) {
  const withRiser = createEquipment(blank,'sewer-riser-multi',[5,-.25,4],'catalog-riser');
  const withFixture = createEquipment(withRiser,type,[2,.1,3],'catalog-fixture');
  const {project:connected,route} = planFixtureConnection(withFixture,{
    id:'catalog-drain',kind:wastewater,source:port('catalog-fixture','sewer'),
    destination:port('catalog-riser','branch-low'),
  });
  const status = drainageNetwork(connected).routes[0];
  assert.equal(status.source.status,'connected',type);
  assert.equal(status.destination.status,'connected',type);
  assert.throws(()=>editServiceRoute(connected,route.id,{purpose:'condensate-gravity'}),/конденсат/);
}
console.log('PASS blank apartment fixture routes, exclusive ports, shower back-link and detach, elevations, rework, reload and quantities');
