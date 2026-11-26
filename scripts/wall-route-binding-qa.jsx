import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import WallRouteBindingPanel from '../src/components/vision/WallRouteBindingPanel.jsx';
import WallPreparationEditor from '../src/components/vision/WallPreparationEditor.jsx';
import ServicesEditor from '../src/components/vision/ServicesEditor.jsx';
import ElectricalEditor from '../src/components/vision/ElectricalEditor.jsx';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {wallRouteBindingFixture} from './wall-route-binding-fixture.mjs';
import {restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {wallRouteBindingReports,invalidateWallRouteBindings,previewWallRouteBinding,applyWallRouteBinding} from '../src/components/vision/wallRouteBinding.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import {setInstallationSection} from '../src/components/vision/routeInstallation.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {wallFinishFaces} from '../src/components/vision/wallFinishFaces.js';
import {reportQuantities} from '../src/components/vision/projectOutputs.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
import '../src/components/vision/FloorRouteBinding.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA profile required');
const mode=new URLSearchParams(location.search).get('mode')||'binding';
if(!localStorage.getItem(STORAGE_KEY)){
  const f=wallRouteBindingFixture();let p=createServiceRoute(f.project,'cable-data',[f.point(4,2,.075),f.point(5,2,.075)],'qa-wall-electric');
  const r=p.routes.find(r=>r.id==='qa-wall-electric');p=editServiceRoute(p,r.id,{diameterMm:6,installationSections:setInstallationSection(r,0,{...f.project.routes[0].installationSections[0],wallBinding:undefined})});
  p=applyWallRouteBinding(p,previewWallRouteBinding(p,r.id,0,f.options));f.workspace.projects[f.workspace.activePlanId]=p;
  localStorage.setItem(STORAGE_KEY,JSON.stringify(restoreWorkspace(JSON.stringify(f.workspace))));
}
const saved=()=>{const w=JSON.parse(localStorage.getItem(STORAGE_KEY));return w.projects[w.activePlanId];};
window.wallSaved=saved;window.wallReports=()=>wallRouteBindingReports(saved());window.wallQuantities=()=>reportQuantities(saved());
function ready({scene,gl,camera}){window.wallScene=()=>{scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);const envelopes=[],layers=[],projection=[];scene.traverse(n=>{if(n.userData.wallMountEnvelope){const b=new THREE.Box3().setFromObject(n);envelopes.push({...n.userData,low:b.min.z,high:b.max.z});}if(n.userData.wallMountLayer)layers.push(n.userData.wallMountLayer);if(n.userData.wallMountInspection){const b=new THREE.Box3().setFromObject(n);for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])projection.push(new THREE.Vector3(x,y,z).project(camera).toArray());}});return {envelopes,layers,projection,frames:gl.info.render.frame};};}
function QA(){
  const [project,setProject]=useState(saved);
  const save=next=>{const w=JSON.parse(localStorage.getItem(STORAGE_KEY));w.projects[w.activePlanId]=invalidateWallRouteBindings(next);const restored=restoreWorkspace(JSON.stringify(w));localStorage.setItem(STORAGE_KEY,JSON.stringify(restored));setProject(restored.projects[restored.activePlanId]);};
  const change=patch=>save({...project,...patch}),route=project.routes.find(r=>r.id==='qa-wall');
  const plan={...project.geometry,floorSurfaces:floorSurfaces(project)},face=wallFinishFaces(plan,project.geometry.walls[0])[0];
  const prepare=preparation=>({...project,finishes:{...project.finishes,wallAssignments:project.finishes.wallAssignments.map(a=>a.faceId===face.id?{...a,preparation}:a)}});
  const props={project,plan,onChange:change,onClose:()=>{},initialSelection:{type:'route',id:mode==='electrical'?'qa-wall-electric':route.id,segmentIndex:0}};
  if(mode==='services')return <ServicesEditor {...props}/>;
  if(mode==='electrical')return <ElectricalEditor {...props}/>;
  return <main className="vw-inspector" style={{position:'relative',width:'min(100%,480px)',maxHeight:'none',margin:0}}>{mode==='preparation'?<WallPreparationEditor project={project} face={face} value={project.finishes.wallAssignments[0].preparation} projectForPreparation={prepare} onCommit={p=>save(prepare(p))} onSceneReady={ready}/>:<WallRouteBindingPanel project={project} route={route} index={0} onApply={save} onSceneReady={ready}/>}</main>;
}
createRoot(document.getElementById('root')).render(mode==='workspace'?<VisionWorkspace/>:<div className="vision-workspace" style={{height:'auto',minHeight:'100dvh',overflow:'visible'}}><QA/></div>);
