import React from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {createWorkspace,restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {createVisionShowroom} from '../src/components/vision/visionShowroom.js';
import {addFloorPourBenchmark} from '../src/components/vision/floorPourBenchmark.js';
import {floorConstructionReport} from '../src/components/vision/floorConstruction.js';
import {reportQuantities} from '../src/components/vision/projectOutputs.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA profile required');
if(!localStorage.getItem(STORAGE_KEY)){const w=createWorkspace();w.projects.qa=createVisionShowroom();w.activePlanId='qa';localStorage.setItem(STORAGE_KEY,JSON.stringify(restoreWorkspace(JSON.stringify(addFloorPourBenchmark(w)))));}
window.pourSaved=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
window.pourReport=()=>{const w=window.pourSaved(),p=w.projects[w.activePlanId];return {floors:floorConstructionReport(p),mix:reportQuantities(p).floorMixPurchase};};
function ready({scene,camera,gl}){
 window.pourProbe=()=>{
  scene.updateMatrixWorld(true);const layers=[],walls=[];
  const rect=gl.domElement.getBoundingClientRect(),screen=v=>{const p=v.clone().project(camera);return {x:rect.x+(p.x+1)/2*rect.width,y:rect.y+(1-p.y)/2*rect.height,ndc:p.toArray()};};
  scene.traverse(n=>{
    if(n.userData.floorLayerSurfaceId){const b=new THREE.Box3().setFromObject(n),centre=b.getCenter(new THREE.Vector3());layers.push({surfaceId:n.userData.floorLayerSurfaceId,id:n.userData.constructionLayerId,role:n.userData.layerRole,thicknessMm:n.userData.thicknessMm,low:b.min.y,high:b.max.y,screen:screen(centre)});}
    if(n.userData.planningWall)walls.push({id:n.userData.planningWall,height:n.userData.modelHeight,display:n.userData.displayHeight});
  });
  return {layers,walls,camera:camera.position.toArray(),frames:gl.info.render.frame,canvas:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},inEditor:!!gl.domElement.closest('.fp-dialog')};
 };
}
createRoot(document.getElementById('root')).render(<VisionWorkspace onSceneReady={ready}/>);
