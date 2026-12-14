import assert from 'node:assert/strict';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import {EQUIPMENT_TYPES,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {projectHydraulicStates,waterRouteFlowVisible} from '../src/components/vision/hydraulicProject.js';
import {setWaterShutoff} from '../src/components/vision/waterNetwork.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
const base=createExhibitionWorkspace(),id=base.activePlanId;
for(const system of ['cws','hws'])for(const family of ['check-valve','pressure-reducer','pressure-gauge','water-meter','flush-filter']) {
  const w=structuredClone(base),p=w.projects[id],filter=p.equipment.find(e=>e.id===`exhibit-${system}-filter`);
  filter.type=`water-${family}-${system}`;filter.size=[...EQUIPMENT_TYPES[filter.type].size];
  const ports=equipmentPorts(filter);
  for(const route of p.routes)for(const [field,index] of [['sourcePort',0],['destinationPort',route.points.length-1]]) {
    if(route[field]?.equipmentId===filter.id)route.points[index]=[...ports.find(pin=>pin.id===route[field].portId).point];
  }
  const states=projectHydraulicStates(p),out=`exhibit-${system}-fixture`,other=`exhibit-${system==='cws'?'hws':'cws'}-fixture`;
  assert.equal(states[out].status,'available');assert.equal(waterRouteFlowVisible(states[out]),true);
  const closed=projectHydraulicStates(setWaterShutoff(p,`exhibit-${system}-valve`,true));
  assert.equal(waterRouteFlowVisible(closed[out]),false);assert.equal(waterRouteFlowVisible(closed[other]),true);
  const loaded=restoreWorkspace(JSON.stringify(w));
  assert.equal(loaded.projects[id].equipment.find(e=>e.id===filter.id).type,filter.type);
  assert.equal(projectHydraulicStates(loaded.projects[id])[out].status,'available');
}
for(const status of ['isolated','no-supply','unverified'])assert.equal(waterRouteFlowVisible({mode:'network-topology',status}),false);
assert.equal(waterRouteFlowVisible({mode:'branch-demo',flowLMin:0}),false);
assert.equal(waterRouteFlowVisible({mode:'branch-demo',flowLMin:5}),true);
console.log('PASS 10 water components: directed ports, independent CWS/HWS markers, shutoff, unknown states and JSON restoration');
