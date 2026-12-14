import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import WorkspaceScene from '../src/components/vision/WorkspaceScene.jsx';
import ClimatePanel,{DoorControls} from '../src/components/vision/ClimatePanel.jsx';
import {setDoorAngle} from '../src/components/vision/doorCommands.js';
import {createClimateBenchmark,createVentilationBenchmark} from '../src/components/vision/climateBenchmark.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {createWorkspace,restoreWorkspace,STORAGE_KEY,SYSTEMS} from '../src/components/vision/workspaceModel.js';
import {calculateClimate} from '../src/components/vision/climateModel.js';
import '../src/pages/vision/VisionPage.css';
import '../src/index.css';
const mode=new URLSearchParams(location.search).get('mode')||'workspace',qaKey=mode==='ventscene'?'vision.qa.ventilation.scene':'vision.qa.climate.scene';
// Only visited by the ephemeral Puppeteer profile. No user-profile storage access.
if(mode==='workspace'&&!localStorage.getItem(STORAGE_KEY)){const w=createWorkspace();w.activePlanId='qa-climate';w.projects[w.activePlanId]=createVentilationBenchmark();localStorage.setItem(STORAGE_KEY,JSON.stringify(restoreWorkspace(JSON.stringify(w))));}
if(mode==='workspace')window.climateWorkspace=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
function SceneQA(){
 const [p,setP]=useState(()=>{const raw=localStorage.getItem(qaKey);if(raw)return restoreWorkspace(raw).projects.lab;return mode==='ventscene'?createVentilationBenchmark():createClimateBenchmark();}),[selection,setSelection]=useState(null),[panel,setPanel]=useState(false),[view,setView]=useState('top');
 window.climateProbe=()=>({project:p,result:calculateClimate(p),selection});
 const commit=patch=>{const next={...p,...patch},w=createWorkspace();w.projects.lab=next;setP(next);localStorage.setItem(qaKey,JSON.stringify(w));};
 const plan={...p.geometry,climate:p.climate,floorSurfaces:floorSurfaces(p),surfaceFinishes:p.surfaceFinishes,equipment:p.equipment};
 const ready=({scene,camera,gl})=>{
  window.climateDirection=()=>camera.getWorldDirection(new THREE.Vector3()).toArray();window.climateCamera=()=>camera.position.toArray();
  window.climateSetWalkStart=()=>camera.position.set(13.415-Math.max(...p.geometry.walls.flatMap(w=>[w.x1,w.x2]))/2,1.65,2.5-Math.max(...p.geometry.walls.flatMap(w=>[w.z1,w.z2]))/2);
  window.climateMeshes=()=>{const leaves=[],air=[],terminals=[],terminalFlows=[];scene.traverse(n=>{
   if(n.userData.doorLeaf){n.updateWorldMatrix(true,true);const leaf=n.children.find(n=>n.geometry),pos=leaf.getWorldPosition(new THREE.Vector3()),projected=pos.clone().project(camera),rect=gl.domElement.getBoundingClientRect();leaves.push({id:n.userData.doorLeaf.openingId,position:pos.toArray(),rotation:n.rotation.y,dimensions:leaf.geometry.parameters,screen:{x:rect.x+(projected.x+1)/2*rect.width,y:rect.y+(1-projected.y)/2*rect.height}});}
   if(n.userData.airTransfer)air.push({...n.userData});
   if(n.userData.airTerminal)terminals.push({...n.userData});
   if(n.userData.terminalAir){const cone=n.children.find(c=>c.geometry?.type==='ConeGeometry'),direction=new THREE.Vector3(0,1,0).applyQuaternion(cone.getWorldQuaternion(new THREE.Quaternion()));terminalFlows.push({...n.userData,direction:direction.toArray()});}
  });return {leaves,air,terminals,terminalFlows};};
 };
 return <main className="vision-workspace" style={{height:'100vh',display:'flex',flexDirection:'column'}}><div style={{padding:10,display:'flex',gap:10}}><button data-testid="qa-climate-panel" className="vw-button" onClick={()=>setPanel(true)}>Воздух и тепло</button><button data-testid="qa-walk" className="vw-button" onClick={()=>setView('walk')}>Прогулка</button><button data-testid="qa-top" className="vw-button" onClick={()=>setView('top')}>План</button>{selection&&<span data-testid="qa-selection">{selection.type}:{selection.id}</span>}</div><div style={{position:'relative',flex:1,minHeight:0}}><WorkspaceScene plan={plan} routes={p.routes} devices={p.devices} equipment={p.equipment} editProject={p} climateVisible visibleSystems={Object.fromEntries(SYSTEMS.map(s=>[s.id,false]))} wallsVisible xray={false} flow={false} selection={selection} onSelect={setSelection} view={view} location="apartment" environmentVisible={false} onSceneReady={ready}/></div><DoorControls project={p} openingId="b86-door-bath" onDoorAngle={(id,angle)=>commit({climate:setDoorAngle(p,id,angle)})}/>{panel&&<ClimatePanel project={p} onChange={commit} onDoorAngle={(id,angle)=>commit({climate:setDoorAngle(p,id,angle)})} onSelectDoor={id=>setSelection({type:'door',id})} onClose={()=>setPanel(false)} visual onVisual={()=>{}}/>}</main>;
}
function workspaceReady({scene,camera,gl}) {
 window.airViewProbe=()=>{
  const terminals=[],holes=[],ceilings=[],transfers=[];
  scene.traverse(n=>{
   if(n.userData.terminalAir){const projected=n.getWorldPosition(new THREE.Vector3());n.children.find(c=>c.geometry?.type==='SphereGeometry')?.getWorldPosition(projected);projected.project(camera);const rect=gl.domElement.getBoundingClientRect();terminals.push({...n.userData,screen:{x:rect.x+(projected.x+1)/2*rect.width,y:rect.y+(1-projected.y)/2*rect.height}});}
   if(n.userData.airCeilingInspection)holes.push(n.userData);
   if(n.userData.airTransfer)transfers.push(n.userData);
   if(n.userData.airCeilingSurface){let area=0;n.traverse(m=>{if(!m.geometry||!m.geometry.attributes.position)return;const p=m.geometry.attributes.position,index=m.geometry.index,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<(index?.count??p.count);i+=3){a.fromBufferAttribute(p,index?index.getX(i):i);b.fromBufferAttribute(p,index?index.getX(i+1):i+1);c.fromBufferAttribute(p,index?index.getX(i+2):i+2);area+=b.sub(a).cross(c.sub(a)).length()/2;}});ceilings.push({id:n.userData.airCeilingSurface,area});}
  });return {terminals,holes,ceilings,transfers,camera:camera.position.toArray(),direction:camera.getWorldDirection(new THREE.Vector3()).toArray()};
 };
}
createRoot(document.getElementById('root')).render(mode==='workspace'?<VisionWorkspace onSceneReady={workspaceReady}/>:<SceneQA/>);
