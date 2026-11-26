import {projectContextFixture} from './project-context-fixture.mjs';
import {addDevice,createElectricalRoute} from '../src/components/vision/electricalModel.js';
import {setInstallationSection} from '../src/components/vision/routeInstallation.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';

export function mountingNodesFixture(){
  const w=projectContextFixture(); let p=w.projects.qa;
  p=addDevice(p,{id:'qa-mount-panel',type:'panel',name:'QA щит',point:[2,.8,2],rotation:0});
  p=addDevice(p,{id:'qa-mount-socket',type:'socket',name:'QA розетка',point:[3,.8,3],rotation:0});
  p=createElectricalRoute(p,'qa-mount-panel','qa-mount-socket',[{x:3,z:2}],.8,'qa-mount-power');
  const route=p.routes.find(r=>r.id==='qa-mount-power');
  route.name='QA питание · участок кабеля';
  route.installationSections=setInstallationSection(route,1,{method:'open',depthMm:null,widthMm:20,note:'Эскиз QA'});
  w.projects.qa=p; return restoreWorkspace(JSON.stringify(w));
}
