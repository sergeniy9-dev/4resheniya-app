import {createWorkspace,createEmptyProject} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
export function floorRouteBindingFixture() {
  const w=createEmptyProject(createWorkspace(),{name:'Floor binding QA · explicit sketch',width:6,depth:6,height:3});
  let p=w.projects[w.activePlanId];const room=floorSurfaces(p)[0];
  p=setFloorConstruction(p,room.surfaceId,{reference:'finished-floor',note:'Synthetic positive datum; not a mounting design',datum:{mode:'base-fixed',baseMm:300,source:'QA sketch'},layers:[{id:'qa-screed',role:'screed',material:'QA screed',thicknessMm:120,densityKgM3:null,source:'QA sketch'},{id:'qa-finish',role:'finish',material:'QA finish',thicknessMm:20,densityKgM3:null,source:'QA sketch'}]});
  p=createServiceRoute(p,'pipe-sewer',[[1,.37,1],[3,.35,1]],'qa-gravity',{purpose:'wastewater'});
  p=editServiceRoute(p,'qa-gravity',{name:'Скрытая подводка QA',hiddenWorkStatus:'accepted',hiddenWorkAct:'Old QA record'});
  p=createServiceRoute(p,'cable-data',[[1,.36,2],[3,.36,2]],'qa-data');
  p=editServiceRoute(p,'qa-data',{name:'Скрытая линия QA',diameterMm:10});
  w.projects[w.activePlanId]=p;
  return {workspace:w,project:p,room,options:{surfaceId:room.surfaceId,layerId:'qa-screed',outerDiameterMm:40,clearanceMm:5,source:'QA эскиз'}};
}
