import React from 'react';
import {createRoot} from 'react-dom/client';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {projectContextFixture} from './project-context-fixture.mjs';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA browser required');
if(!localStorage.getItem(STORAGE_KEY))localStorage.setItem(STORAGE_KEY,JSON.stringify(projectContextFixture()));
window.contextSaved=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
function ready({scene,gl}){
 window.contextProbe=()=>{
  const routes=[],walls=[];scene.traverse(n=>{
   if(n.userData.wallGeometryId&&n.material)walls.push({id:n.userData.wallGeometryId,opacity:n.material.opacity,transparent:n.material.transparent});
   if(n.userData.selectionTarget?.type==='route'&&n.visible){let visible=true;for(let p=n.parent;p;p=p.parent)if(!p.visible)visible=false;if(visible)routes.push(n.userData.selectionTarget.id);}
  });return {routes:[...new Set(routes)],walls,frames:gl.info.render.frame};
 };
}
createRoot(document.getElementById('root')).render(<VisionWorkspace onSceneReady={ready}/>);
