import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import ServicesEditor from '../src/components/vision/ServicesEditor.jsx';
import ElectricalEditor from '../src/components/vision/ElectricalEditor.jsx';
import {restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {saveWorkspaceSafely} from '../src/components/vision/projectStorage.js';
import {objectElevationFixture} from './object-elevation-fixture.mjs';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA profile required');
if(!localStorage.getItem(STORAGE_KEY))saveWorkspaceSafely(localStorage,objectElevationFixture({electrical:true}).workspace);
const saved=()=>{const w=restoreWorkspace(localStorage.getItem(STORAGE_KEY));return w.projects[w.activePlanId];};
window.elevationSaved=saved;
function ready({scene,gl}){
 window.elevationScene=()=>{
  scene.updateMatrixWorld(true);const items=[],previews=[];
  scene.traverse(n=>{
   if(n.userData.selectionTarget?.type==='equipment')items.push({id:n.userData.selectionTarget.id,position:n.getWorldPosition(new THREE.Vector3()).toArray()});
   if(n.userData.equipmentPlacementPreview){const b=new THREE.Box3().setFromObject(n);previews.push({...n.userData,low:b.min.y,high:b.max.y});}
  });return {items,previews,frames:gl.info.render.frame};
 };
}
function QA(){
 const [project,setProject]=useState(saved),[mode,setMode]=useState(new URLSearchParams(location.search).get('mode')||'services');
 const change=patch=>{const w=restoreWorkspace(localStorage.getItem(STORAGE_KEY));w.projects[w.activePlanId]={...project,...patch};const stored=saveWorkspaceSafely(localStorage,w);setProject(stored.projects[stored.activePlanId]);};
 const props={project,plan:{...project.geometry,floorSurfaces:floorSurfaces(project),surfaceFinishes:project.surfaceFinishes},onChange:change,onClose:()=>{},onSwitchEditor:()=>setMode(mode==='services'?'electrical':'services'),initialSelection:{type:'equipment',id:'qa-washer'},onSceneReady:ready};
 return mode==='services'?<ServicesEditor {...props}/>:<ElectricalEditor {...props}/>;
}
createRoot(document.getElementById('root')).render(<QA/>);
