import React from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {createWorkspace,restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {createFloorPourBenchmark} from '../src/components/vision/floorPourBenchmark.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA profile required');
if(!localStorage.getItem(STORAGE_KEY)){
  const w=createWorkspace(),p=createFloorPourBenchmark(),wall=p.geometry.walls.find(w=>w.id==='b86-wet-split');
  wall.thickness=.1;
  wall.frameAssembly={system:'c111-layout-v1',profileMm:75,sheetHeightMm:3000,
    anchorage:{stockLengthMm:3000,stepMm:600,endMm:50,floorBase:'Concrete QA',ceilingBase:'Concrete QA',fastener:'QA anchor',source:'Explicit QA layout'},
    openingNodes:[{openingId:'b86-door-wet-split',jamb:'ua',massKg:30,returnMm:150,source:'Explicit QA node'}]};
  w.projects.qa=p;w.activePlanId='qa';localStorage.setItem(STORAGE_KEY,JSON.stringify(restoreWorkspace(JSON.stringify(w))));
}
window.planSaved=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
window.planRooms=()=>{const w=window.planSaved();return floorSurfaces(w.projects[w.activePlanId]);};
function ready({scene,gl,camera,get}){
  window.planProbe=(includeWallPoints=false)=>{
    scene.updateMatrixWorld(true);const frames=[],profiles=[],sheets=[],walls=[],wallPoints=[];
    const viewport=gl.domElement.getBoundingClientRect();
    camera.updateMatrixWorld();
    const ray=new THREE.Raycaster();
    scene.traverse(n=>{
      if(n.userData.partitionFrameWallId){frames.push(n.userData.partitionFrameWallId);const inverse=n.matrixWorld.clone().invert();n.traverse(child=>{
        if(child.userData.partitionProfile){child.geometry.computeBoundingBox();const b=child.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,child.matrixWorld));profiles.push({min:b.min.toArray(),max:b.max.toArray()});}
        else if(child.isMesh&&child.geometry.type==='BoxGeometry'&&child.material.color?.getHexString()==='dad7c9')sheets.push({transparent:child.material.transparent,opacity:child.material.opacity,depthWrite:child.material.depthWrite});
      });}
      if(n.userData.wallGeometryId){
        walls.push({id:n.userData.wallGeometryId,opacity:n.material.opacity,depthWrite:n.material.depthWrite});
        const {width,height,depth}=n.geometry.parameters;
        if(includeWallPoints&&wallPoints.length<12)for(const side of [-1,1])for(const offset of [-.3,0,.3]){
          const aim=n.localToWorld(new THREE.Vector3(side*width/2,height*.15,offset*depth)).project(camera);
          if(Math.abs(aim.x)<.45&&Math.abs(aim.y)<.65){
            ray.setFromCamera(aim,camera);
            const hit=ray.intersectObjects(get().internal.interaction,true)[0];
            if(hit?.object.userData.wallGeometryId||hit?.object.userData.wallFinishFaceId)
              wallPoints.push({x:viewport.left+(aim.x+1)*viewport.width/2,y:viewport.top+(1-aim.y)*viewport.height/2});
          }
        }
      }
    });
    return {frames,profiles,sheets,walls,wallPoints,inspection:!!gl.domElement.closest('.pe-partition-dialog'),planning:!!gl.domElement.closest('.pe-preview'),
      camera:camera.position.toArray(), target:get().controls?.target?.toArray()};
  };
}
createRoot(document.getElementById('root')).render(<VisionWorkspace onSceneReady={ready}/>);
