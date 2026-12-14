import React from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {mountingNodesFixture} from './mounting-nodes-fixture.mjs';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA browser required');
if(!localStorage.getItem(STORAGE_KEY))localStorage.setItem(STORAGE_KEY,JSON.stringify(mountingNodesFixture()));
window.mountSaved = () => JSON.parse(localStorage.getItem(STORAGE_KEY));
window.mountMakeStale = () => {
  const w = window.mountSaved(), p = w.projects.qa;
  const binding = p.routes.find(r => r.id === 'pour-bench-heating-embedded').installationSections[0].floorBinding;
  p.surfaceFinishes.find(f => f.surfaceId === binding.surfaceId).construction.note += ' QA изменение основания';
  localStorage.setItem(STORAGE_KEY,JSON.stringify(w));
};
const scenes = [];
function ready(state){scenes.push(state);}
window.mountProbe = () => {
  for(const {scene,camera,gl} of [...scenes].reverse()) {
    let root; scene.traverse(n => {if(n.userData.mountingNodeId)root = n;});
    if(!root)continue;
    const envelopes = [], layers = []; root.traverse(n => {
      if(n.userData.mountingEnvelope || n.userData.wallMountEnvelope)envelopes.push(n.userData);
      if(n.userData.mountInspectionLayer || n.userData.wallMountLayer)layers.push(n.userData);
    });
    const b = new THREE.Box3().setFromObject(root), projection = [];
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])projection.push(new THREE.Vector3(x,y,z).project(camera).toArray());
    return {root:root.userData,envelopes,layers,projection,frames:gl.info.render.frame};
  }
  return null;
};
createRoot(document.getElementById('root')).render(<VisionWorkspace onSceneReady={ready}/>);
