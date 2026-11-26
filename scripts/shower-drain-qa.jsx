import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import FloorInspector from '../src/components/vision/FloorInspector.jsx';
import WorkspaceScene from '../src/components/vision/WorkspaceScene.jsx';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import ProjectOutputs from '../src/components/vision/ProjectOutputs.jsx';
import * as THREE from 'three';
import {showerEnvelopeFixture} from './shower-envelope-fixture.mjs';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorElevationFixture} from './floor-elevation-fixture.mjs';
import '../src/pages/vision/VisionPage.css';
const envelope=new URLSearchParams(location.search).has('envelope'),key=envelope?'vision.qa.shower-envelope':'vision.qa.shower-drain';
function sceneReady({scene}){window.showerEnvelopeMeshes=()=>{scene.updateMatrixWorld(true);const result=[];scene.traverse(n=>{if(n.userData.drainEnvelopePart){const box=new THREE.Box3().setFromObject(n);result.push({kind:n.userData.drainEnvelopePart,radius:n.geometry.parameters.radiusTop,low:box.min.y,high:box.max.y});}});return result;};}
function App(){
 const [w,setW]=useState(()=>localStorage.getItem(key)?restoreWorkspace(localStorage.getItem(key)):(envelope?showerEnvelopeFixture():floorElevationFixture()).workspace),[preview,setPreview]=useState(null),[outputs,setOutputs]=useState(false);
 const p=w.projects[w.activePlanId],rooms=floorSurfaces(p),room=rooms.find(r=>r.surfaceId===p.finishes.showerAssemblies[0]?.surfaceId)||rooms[0];
 const update=patch=>{const next=restoreWorkspace(JSON.stringify({...w,projects:{...w.projects,[w.activePlanId]:{...p,...patch}}}));localStorage.setItem(key,JSON.stringify(next));setW(next);};
 window.showerDrainQA=()=>({project:p,preview});
 window.showerDrainQASeedWorkspace=()=>localStorage.setItem('4solutions.vision.workspace.v1',JSON.stringify(w));
 return <div className="qa-shower-drain"><main><WorkspaceScene onSceneReady={envelope?sceneReady:undefined} plan={{...p.geometry,id:w.activePlanId,roomRegistry:p.roomRegistry,floorSurfaces:rooms,surfaceFinishes:p.surfaceFinishes}} routes={p.routes} devices={p.devices} equipment={p.equipment} finishes={p.finishes} showerDrainPreview={preview} visibleSystems={{sewer:true}} wallsVisible xray view="top" reset={0} environmentVisible={false} selection={{type:'floor',id:room.surfaceId}} onSelect={()=>{}}/>{envelope&&<button style={{position:'absolute',top:12,left:12,zIndex:30}} className="vw-button" data-testid="qa-envelope-outputs" onClick={()=>setOutputs(true)}>Ведомость</button>}</main><aside><FloorInspector project={p} surfaceId={room.surfaceId} onChange={update} onDrainPreview={setPreview} showHeating={false} onShowHeating={()=>{}}/></aside>{outputs&&<ProjectOutputs project={p} onClose={()=>setOutputs(false)}/>}</div>;
}
createRoot(document.getElementById('root')).render(new URLSearchParams(location.search).has('workspace')?<VisionWorkspace/>:<App/>);
