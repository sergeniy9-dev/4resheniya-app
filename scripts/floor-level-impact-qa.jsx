import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import ServicesEditor from '../src/components/vision/ServicesEditor.jsx';
import ElectricalEditor from '../src/components/vision/ElectricalEditor.jsx';
import FloorConstructionEditor from '../src/components/vision/FloorConstructionEditor.jsx';
import CeilingEditor from '../src/components/vision/CeilingEditor.jsx';
import {restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {floorLevelImpactFixture} from './floor-level-impact-fixture.mjs';
import {floorElevationFixture} from './floor-elevation-fixture.mjs';
import {floorRouteBindingReports} from '../src/components/vision/floorRouteBinding.js';
import {floorDatumContract} from '../src/components/vision/floorLevelImpact.js';
import {addDevice,createElectricalRoute} from '../src/components/vision/electricalModel.js';
import {newCeiling,newCeilingMount,validateCeilings} from '../src/components/vision/ceilingSystem.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {createEquipment,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import {applyShowerDrain,previewShowerDrain} from '../src/components/vision/showerDrain.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA profile required');
const query=new URLSearchParams(location.search);
if(!localStorage.getItem(STORAGE_KEY)&&query.has('wet')){
  const f=floorElevationFixture();
  let p=applyShowerDrain(f.project,previewShowerDrain(f.project,f.shower));
  for(const room of f.rooms){
    const construction=p.surfaceFinishes.find(item=>item.surfaceId===room.surfaceId).construction;
    p=setFloorConstruction(p,room.surfaceId,{...construction,datum:{mode:'base-fixed',baseMm:-70,source:'QA'}});
  }
  p=editServiceRoute(p,f.shower.routeId,{hiddenWorkStatus:'accepted'});
  f.workspace.projects[f.workspace.activePlanId]=p;
  localStorage.setItem(STORAGE_KEY,JSON.stringify(restoreWorkspace(JSON.stringify(f.workspace))));
}
if(!localStorage.getItem(STORAGE_KEY)){
  const f=floorLevelImpactFixture();let p=f.project;
  p=addDevice(p,{id:'panel-qa',type:'panel',name:'QA panel',point:[1,1.5,4],rotation:0});
  p=addDevice(p,{id:'socket-qa',type:'socket',name:'QA socket',point:[3,.3,4],rotation:0});
  p=createElectricalRoute(p,'panel-qa','socket-qa',[],.2,'qa-electric');
  p=addDevice(p,{id:'light-qa',type:'light',name:'Светильник QA',point:[1.7,2.68,1.7],rotation:0});
  p=createElectricalRoute(p,'panel-qa','light-qa',[],2.85,'qa-light-line');
  p=createServiceRoute(p,'vent',[[.8,2.55,1.2],[2.1,2.55,1.2]],'qa-duct',{purpose:'supply'});
  p=editServiceRoute(p,'qa-duct',{name:'Воздуховод QA',diameterMm:125});
  p=createEquipment(p,'air-terminal-supply',[2.45,2.698,2.4],'qa-grille');
  const port=equipmentPorts(p.equipment.find(item=>item.id==='qa-grille'))[0];
  p=createServiceRoute(p,'vent',[[2.9,2.87,2.4],[2.45,2.87,2.4],port.point],'qa-grille-duct',{purpose:'supply'});
  p=editServiceRoute(p,'qa-grille-duct',{name:'Подводка к решётке QA',diameterMm:125});
  const ceiling={...newCeiling('qa-ceiling'),bottom:2.7,mounts:[
    {...newCeilingMount('qa-mount'),name:'Закладная QA',deviceId:'light-qa',x:1.7,z:1.7,openingMm:60},
    {...newCeilingMount('qa-vent-mount','vent'),name:'Решётка QA',routeId:'qa-grille-duct',x:2.45,z:2.4,openingMm:160},
  ]};
  p.ceilings=validateCeilings([ceiling]);
  f.workspace.projects[f.workspace.activePlanId]=p;
  localStorage.setItem(STORAGE_KEY,JSON.stringify(restoreWorkspace(JSON.stringify(f.workspace))));
}
const library=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
window.levelSaved=()=>{const w=library();return w.projects[w.activePlanId];};
window.levelReport=()=>{const p=window.levelSaved();return {bindings:floorRouteBindingReports(p),levels:floorDatumContract(p,floorSurfaces(p)[0].surfaceId)};};
function ready({scene,gl,camera}){
  window.levelScene=()=>{
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);const previews=[],layers=[],projection=[];
    scene.traverse(n=>{
      if(n.userData.floorBindingPreview){const b=new THREE.Box3().setFromObject(n);previews.push({...n.userData,low:b.min.y,high:b.max.y});}
      if(n.userData.floorLayerSurfaceId){const b=new THREE.Box3().setFromObject(n);layers.push({...n.userData,low:b.min.y,high:b.max.y});}
      if(n.userData.floorMountSection){const b=new THREE.Box3().setFromObject(n);for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])projection.push(new THREE.Vector3(x,y,z).project(camera).toArray());}
    });return {previews,layers,projection,frames:gl.info.render.frame,inPour:!!gl.domElement.closest('.fp-dialog')};
  };
}
function EditorQA({mode}){
  const [project,setProject]=useState(window.levelSaved);
  const change=patch=>{const w=library(),p={...project,...patch};w.projects[w.activePlanId]=p;const next=restoreWorkspace(JSON.stringify(w));localStorage.setItem(STORAGE_KEY,JSON.stringify(next));setProject(next.projects[next.activePlanId]);};
  const props={project,plan:{...project.geometry,floorSurfaces:floorSurfaces(project),surfaceFinishes:project.surfaceFinishes},onChange:change,onClose:()=>{},initialSelection:{type:'route',id:mode==='services'?'qa-gravity':'qa-electric',segmentIndex:0},onSceneReady:ready};
  if(mode==='floor'){
    const rooms=floorSurfaces(project);
    const room=query.has('wet')?rooms.find(item=>item.surfaceId===project.finishes.showerAssemblies[0].surfaceId):rooms[0];
    return <div className="vw-inspector" style={{position:'relative',width:'min(100%,480px)',maxHeight:'none'}}><FloorConstructionEditor project={project} room={room} onChange={change}/></div>;
  }
  if(mode==='ceiling')return <CeilingEditor {...props}/>;
  return mode==='services'?<ServicesEditor {...props}/>:<ElectricalEditor {...props}/>;
}
const mode=query.get('mode');
createRoot(document.getElementById('root')).render(mode?<EditorQA mode={mode}/>:<VisionWorkspace onSceneReady={ready}/>);
