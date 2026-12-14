import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import ServicesEditor from '../src/components/vision/ServicesEditor.jsx';
import ElectricalEditor from '../src/components/vision/ElectricalEditor.jsx';
import {floorRouteBindingFixture} from './floor-route-binding-fixture.mjs';
import {STORAGE_KEY,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
// Only the launched temporary Puppeteer profile supplies this flag. Opening the
// fixture in a person's normal browser cannot seed or overwrite their library.
if(!window.__VISION_ISOLATED_QA__)throw Error('This fixture requires an isolated QA profile.');
if(!localStorage.getItem(STORAGE_KEY))localStorage.setItem(STORAGE_KEY,JSON.stringify(floorRouteBindingFixture().workspace));
window.floorBindingQA=()=>{const w=restoreWorkspace(localStorage.getItem(STORAGE_KEY));return w.projects[w.activePlanId];};
const mode=new URLSearchParams(location.search).get('mode');
function ready({scene}) {window.floorBindingScene=()=>{scene.updateMatrixWorld(true);const previews=[],overlays=[];scene.traverse(n=>{if(n.userData.floorBindingPreview){const box=new THREE.Box3().setFromObject(n);previews.push({...n.userData,min:box.min.toArray(),max:box.max.toArray()});}if(n.userData.routeEmbeddingRouteId)overlays.push(n.userData);});return {previews,overlays};};}
function Editors(){
  const [w,setW]=useState(()=>restoreWorkspace(localStorage.getItem(STORAGE_KEY))),p=w.projects[w.activePlanId];
  const change=patch=>{const next={...w,projects:{...w.projects,[w.activePlanId]:{...p,...patch}}};localStorage.setItem(STORAGE_KEY,JSON.stringify(next));setW(next);};
  const plan={...p.geometry,id:p.id,floorSurfaces:floorSurfaces(p),surfaceFinishes:p.surfaceFinishes};
  const props={project:p,plan,onChange:change,onClose:()=>{},onSwitchEditor:()=>{},initialSelection:{type:'route',id:mode==='electrical'?'qa-data':'qa-gravity',segmentIndex:0}};
  window.qaChangeFloor=()=>{const f=p.surfaceFinishes[0];change(setFloorConstruction(p,f.surfaceId,{...f.construction,layers:f.construction.layers.map((l,i)=>i?l:{...l,thicknessMm:100})}));};
  return mode==='electrical'?<ElectricalEditor {...props}/>:<ServicesEditor {...props}/>;
}
createRoot(document.getElementById('root')).render(mode?<Editors/>:<VisionWorkspace onSceneReady={ready}/>);
