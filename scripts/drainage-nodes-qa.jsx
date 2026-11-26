import React from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {STORAGE_KEY,WORKSPACE_VERSION} from '../src/components/vision/workspaceModel.js';
import {createDrainageBenchmark} from '../src/components/vision/drainageBenchmark.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA browser required');
if(!localStorage.getItem(STORAGE_KEY))localStorage.setItem(STORAGE_KEY,JSON.stringify({version:WORKSPACE_VERSION,activePlanId:'qa',projects:{qa:createDrainageBenchmark()}}));
window.drainSaved=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
window.drainMakeStale=()=>{
  const w=window.drainSaved();w.projects.qa.routes[0].points[0][0]+=.01;localStorage.setItem(STORAGE_KEY,JSON.stringify(w));
};
const scenes=[];
window.drainProbe=()=>{
  for(const {scene,camera,gl} of [...scenes].reverse()){
    let root;scene.traverse(n=>{if(n.userData.drainageNode)root=n;});if(!root)continue;
    const segments=[],ports=[],bodies=[];root.traverse(n=>{
      if(n.userData.drainageSegment)segments.push(n.userData);
      if(n.userData.drainagePort)ports.push({...n.userData,world:n.getWorldPosition(new THREE.Vector3()).toArray()});
      if(n.userData.drainageEquipment)bodies.push(n.userData.drainageEquipment);
    });
    const b=new THREE.Box3().setFromObject(root),projection=[];
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])projection.push(new THREE.Vector3(x,y,z).project(camera).toArray());
    return {root:root.userData,segments,ports,bodies,projection,frames:gl.info.render.frame,camera:camera.position.toArray()};
  }return null;
};
createRoot(document.getElementById('root')).render(<VisionWorkspace onSceneReady={state=>scenes.push(state)}/>);
