import React from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {createWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {createVentilationBenchmark} from '../src/components/vision/climateBenchmark.js';
import {createExhibitionWorkspace} from '../src/components/vision/visionExhibition.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA browser required');
const exhibition=new URLSearchParams(location.search).has('exhibition');
if(!localStorage.getItem(STORAGE_KEY)){
 const w=exhibition?createExhibitionWorkspace():createWorkspace();
 if(!exhibition){w.projects.qa=createVentilationBenchmark();w.activePlanId='qa';}
 localStorage.setItem(STORAGE_KEY,JSON.stringify(w));
}
window.planningSaved=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
function ready({scene,camera,gl,get}){
 if(exhibition) window.fixtureProbe=()=>{
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const revealed=[],motion=[],turns=[],cabinetLines=[],model=scene.getObjectByProperty('name','sink-bowl');
  scene.traverse(node=>{
   if(node.userData.fixtureRoutePreview)revealed.push({id:node.userData.fixtureRoutePreview,state:node.userData.waterState});
   if(node.userData.waterValveTurn)turns.push({id:(node.parent.userData.selectionTarget||node.parent.parent.userData.selectionTarget)?.id,port:node.userData.portId,closed:node.userData.closed,angle:node.rotation.z});
   if(node.userData.cabinetRoutePreview)cabinetLines.push({id:node.userData.cabinetRoutePreview,state:node.userData.lineState});
   if(node.userData.fixtureFlowMarkers){
    const matrix=new THREE.Matrix4();node.getMatrixAt(0,matrix);
    motion.push({id:node.userData.fixtureFlowMarkers,playing:node.userData.playing,position:matrix.elements.slice(12,15),direction:matrix.elements.slice(4,7)});
   }
  });
  const rect=gl.domElement.getBoundingClientRect();
  const position=model?.localToWorld(new THREE.Vector3(.1,.80,.19)).project(camera);
  return {revealed,motion,turns,cabinetLines,position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),
    click:position&&{x:rect.x+(position.x+1)*rect.width/2,y:rect.y+(1-position.y)*rect.height/2}};
 };
 if(exhibition)window.cabinetProbe=id=>{
  const model=scene.getObjectByName(id);
  if(!model)return null;
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const rect=gl.domElement.getBoundingClientRect();
  const p=model.localToWorld(new THREE.Vector3(0,0,.05)).project(camera);
  return {x:rect.x+(p.x+1)*rect.width/2,y:rect.y+(1-p.y)*rect.height/2};
 };
 if(exhibition)window.inspectionProbe=()=>{
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const rectangle=gl.domElement.getBoundingClientRect();
  const project=point=>({x:rectangle.x+(point.x+1)*rectangle.width/2,y:rectangle.y+(1-point.y)*rectangle.height/2});
  const values={};
  scene.traverse(node=>{
   const target=node.userData.selectionTarget;
   if(target?.type==='inspection-meter')values.meter=project(node.getWorldPosition(new THREE.Vector3()).project(camera));
   if(node.userData.inspectionFridgeDoor)values.doorAngle=-node.rotation.y;
   if(target?.type==='inspection-fridge'&&!node.userData.inspectionFridgeDoor){
    const handle=node.children[0];
    values.handle=handle&&project(handle.getWorldPosition(new THREE.Vector3()).project(camera));
    values.door=project(node.parent.localToWorld(new THREE.Vector3(.42,1.05,0)).project(camera));
   }
   if(node.userData.inspectionHands)values.handVisible=node.visible;
   if(node.userData.inspectionHeldMeter)values.meterHeld=true;
  });
  return values;
 };
 window.planningControls=()=>{const c=get().controls;return c?{enabled:c.enabled,touches:c.touches,rotate:c.enableRotate,connected:c.domElement?.tagName}:null;};
 window.planningProbe=()=>{
  const walls=[],windows=[],floors=[],ceilings=[],wallClicks=[],finishSamples=[];scene.updateMatrixWorld(true);
  const rect=gl.domElement.getBoundingClientRect(),screen=v=>{const p=v.project(camera);return {x:rect.x+(p.x+1)/2*rect.width,y:rect.y+(1-p.y)/2*rect.height,ndc:p.toArray()};};
  scene.traverse(n=>{
   if(n.userData.planningWall){walls.push({id:n.userData.planningWall,height:n.userData.modelHeight,display:n.userData.displayHeight,mapped:!!n.material.map});}
   if(n.userData.wallGeometryId){
    const {width,height,depth}=n.geometry.parameters;
    for(const side of [-1,1])for(const offset of [-.3,0,.3]){
     wallClicks.push(screen(n.localToWorld(new THREE.Vector3(side*width/2,height*.15,offset*depth))));
    }
   }
   if(n.userData.wallFinishFaceId&&n.material.map?.image){
    const pixel=n.material.map.image.getContext('2d').getImageData(40,40,1,1).data;
    finishSamples.push({id:n.userData.wallFinishFaceId,rgb:Array.from(pixel.slice(0,3))});
   }
   if(n.userData.planningWindow)windows.push(n.userData.planningWindow);
   if(n.userData.airCeilingSurface)ceilings.push(n.userData.airCeilingSurface);
   if(n.userData.floorSurfaceId&&!floors.some(f=>f.id===n.userData.floorSurfaceId)){const box=new THREE.Box3().setFromObject(n),centre=box.getCenter(new THREE.Vector3());floors.push({id:n.userData.floorSurfaceId,screen:screen(centre)});}
  });return {walls,windows,floors,ceilings,wallClicks,finishSamples,frames:gl.info.render.frame,camera:camera.position.toArray(),quaternion:camera.quaternion.toArray(),canvas:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}};
 };
}
createRoot(document.getElementById('root')).render(<VisionWorkspace onSceneReady={ready}/>);
