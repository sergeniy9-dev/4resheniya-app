import {createWorkspace, restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {createFloorPourBenchmark} from '../src/components/vision/floorPourBenchmark.js';
import {editEquipment} from '../src/components/vision/equipmentModel.js';
import {waterFixture} from './water-network-fixture.mjs';
import {setInstallationSection} from '../src/components/vision/routeInstallation.js';

// Separate QA copy of the real floor showroom. Never modifies a saved benchmark.
export function projectContextFixture(){
 const w=createWorkspace(),base=createFloorPourBenchmark(),water=waterFixture();
 let network={...water.projects[water.activePlanId],geometry:base.geometry,roomRegistry:base.roomRegistry};
 network.equipment=network.equipment.map(e=>({...e,roomId:base.roomRegistry[0].id}));
 for(const [id,position] of [['cold',[18,0,.7]],['hot',[18,0,1]],['cv',[17,.2,.7]],['hv',[17,.2,1]],['man',[17.7,.3,2.5]],['sink',[2,0,3]],['basin',[13.5,0,2.5]],['stack',[18.5,0,2.7]],['ctl',[19,1.2,.5]],['sensor',[17,0,2.5]]])network=editEquipment(network,id,{position});
 const route=network.routes.find(r=>r.id==='cs');
 route.installationSections=setInstallationSection(route,1,{method:'open',depthMm:null,widthMm:25,note:'QA: способ записи, не подобранный монтаж'});
 // Keep a stale record visible: it must not transfer to segment zero.
 route.installationSections.push({start:[1,.2,1],end:[2,.2,1],method:'chase',depthMm:20,widthMm:30,note:'Старая геометрия QA'});
 w.projects.qa={...base,name:'VISION Showroom · связи проекта / QA',equipment:[...base.equipment,...network.equipment],routes:[...base.routes,...network.routes],hydraulics:network.hydraulics,waterProtection:network.waterProtection};
 w.activePlanId='qa';return restoreWorkspace(JSON.stringify(w));
}
