import {createWorkspace,createEmptyProject} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {wallFinishFaces} from '../src/components/vision/wallFinishFaces.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import {setInstallationSection} from '../src/components/vision/routeInstallation.js';
import {defaultFinishes} from '../src/components/vision/projectWorkflow.js';
import {previewWallRouteBinding,applyWallRouteBinding} from '../src/components/vision/wallRouteBinding.js';
export function wallRouteBindingFixture({bound=true}={}) {
  const workspace=createEmptyProject(createWorkspace(),{name:'Wall mounting QA · sketch',width:6,depth:6,height:3});
  let project=workspace.projects[workspace.activePlanId];
  const wall=project.geometry.walls.find(w=>w.z1===0&&w.z2===0);
  wall.material='concrete';
  const plan={...project.geometry,floorSurfaces:floorSurfaces(project)},face=wallFinishFaces(plan,wall)[0];
  const point=(u,y,n)=>{const dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,len=Math.hypot(dx,dz);return [wall.x1+dx/len*u-dz/len*n*face.side,y,wall.z1+dz/len*u+dx/len*n*face.side];};
  const preparation={material:'QA plaster',source:'QA эскиз, не норма',layers:1,thicknessMm:30,kgM2At10Mm:8,bagKg:30,wastePct:0,chaseFillLitres:0,fillMode:'routes'};
  const finishes=defaultFinishes();
  project.finishes={...finishes,wallAssignments:[{faceId:face.id,wallId:wall.id,roomId:face.roomId,side:face.side,from:face.from,to:face.to,inheritFinish:true,finishType:'paint',material:finishes.wall.material,color:finishes.wall.color,heightM:3,fullHeight:true,tileWidthMm:600,tileHeightMm:300,jointMm:2,rollWidthM:.53,rollLengthM:10.05,repeatMm:0,matchType:'free',batch:'',preparation}]};
  project=createServiceRoute(project,'pipe-heating',[point(1,1,wall.thickness/2+.015),point(3,1,wall.thickness/2+.015)],'qa-wall');
  project=editServiceRoute(project,'qa-wall',{name:'Учебная подводка в штукатурке',diameterMm:6,hiddenWorkAct:'Историческая запись QA'});
  const r=project.routes.find(r=>r.id==='qa-wall');
  project=editServiceRoute(project,r.id,{installationSections:setInstallationSection(r,0,{method:'chase',faceId:face.id,hostLayer:'plaster',widthMm:30,chaseDepthMm:30,occupiedAreaMm2:80,depthMm:15,note:'QA existing explicit chase'})});
  project=createServiceRoute(project,'cable-data',[[1,2,1],[3,2,1]],'qa-unrelated');
  const options={outerDiameterMm:10,clearanceMm:2,source:'QA эскиз'};
  if(bound)project=applyWallRouteBinding(project,previewWallRouteBinding(project,r.id,0,options));
  project=editServiceRoute(project,r.id,{hiddenWorkStatus:'accepted'});
  workspace.projects[workspace.activePlanId]=project;
  return {workspace,project,face,wall,options,point,preparation};
}
