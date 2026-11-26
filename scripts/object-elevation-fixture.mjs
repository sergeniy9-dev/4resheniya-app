import {createWorkspace,createEmptyProject} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import {createEquipment,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import {addDevice,createElectricalRoute} from '../src/components/vision/electricalModel.js';

// A deliberately lowered flat floor and a floating appliance. Synthetic QA only.
export function objectElevationFixture({electrical=false}={}){
 const workspace=createEmptyProject(createWorkspace(),{name:'QA высот · не проект монтажа',width:6,depth:6,height:3});
 let project=workspace.projects[workspace.activePlanId];
 const room=floorSurfaces(project)[0];
 project=setFloorConstruction(project,room.surfaceId,{reference:'finished-floor',note:'QA только',datum:{mode:'base-fixed',baseMm:-160,source:'Синтетический QA · не обмер'},layers:[{id:'qa-screed',role:'screed',material:'QA стяжка',thicknessMm:60},{id:'qa-finish',role:'finish',material:'QA покрытие',thicknessMm:10}]});
 project=createEquipment(project,'washing-machine',[3,.2,3],'qa-washer');
 const port=equipmentPorts(project.equipment[0]).find(p=>p.id==='cws');
 project=createServiceRoute(project,'pipe-cws',[[1,.3,1],[port.point[0],.3,1],[port.point[0],.3,port.point[2]],port.point],'qa-feed');
 project=editServiceRoute(project,'qa-feed',{hiddenWorkStatus:'accepted',hiddenWorkAct:'QA act only'});
 if(electrical){
  const electric=equipmentPorts(project.equipment[0]).find(p=>p.system==='electric');
  project=addDevice(project,{id:'qa-panel',type:'panel',name:'QA щит',point:[1,1.5,1],rotation:0});
  project=addDevice(project,{id:'equipment-port:qa-washer:electric',type:'socket',name:'QA питание стиральной машины',point:electric.point,rotation:0,equipmentId:'qa-washer',portId:electric.id});
  project=createElectricalRoute(project,'qa-panel','equipment-port:qa-washer:electric',[],.3,'qa-electric');
 }
 workspace.projects[workspace.activePlanId]=project;
 return {workspace,project,room};
}
