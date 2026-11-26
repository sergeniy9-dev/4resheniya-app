import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import FloorInspector from '../src/components/vision/FloorInspector.jsx';
import RoomFloorSurfaces from '../src/components/vision/RoomFloorSurfaces.jsx';
import ShowerAssemblyScene from '../src/components/vision/ShowerAssemblyScene.jsx';
import WorkspaceScene from '../src/components/vision/WorkspaceScene.jsx';
import {FirstPerson} from '../src/components/vision/FirstPerson.jsx';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {floorConstructionReport,setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorElevationFixture} from './floor-elevation-fixture.mjs';
import {showerWetNodeReport} from '../src/components/vision/showerWetNode.js';
import ProjectOutputs from '../src/components/vision/ProjectOutputs.jsx';
import '../src/pages/vision/VisionPage.css';
import './shower-floor-qa.css';
const wet=new URLSearchParams(location.search).has('wet'),key=wet?'vision.qa.shower-wet-node':'vision.qa.shower-floor',main=new URLSearchParams(location.search).has('main');
function initial(){
 if(localStorage.getItem(key))return restoreWorkspace(localStorage.getItem(key));
 const {workspace,project:p,rooms}=floorElevationFixture(),construction=p.surfaceFinishes.find(f=>f.surfaceId===rooms[0].surfaceId).construction;
 const next=setFloorConstruction(p,rooms[0].surfaceId,{...construction,datum:{mode:'base-fixed',baseMm:0,source:'Only synthetic QA'},layers:construction.layers.map((l,i)=>i===0?{...l,thicknessMm:110}:l)});
 // The old above-floor pipe is elevated with its source in this synthetic seed.
 next.routes=next.routes.map(r=>({...r,points:r.points.map(([x,y,z])=>[x,y+.12,z])}));
 if(wet)next.finishes={...next.finishes,showerAssemblies:next.finishes.showerAssemblies.map(s=>({...s,x:.06,z:.06,floorPlacement:'replace-room-floor'}))};
 return {...workspace,projects:{...workspace.projects,[workspace.activePlanId]:next}};
}
function Probe(){
 const {scene,camera}=useThree();
 window.showerFloorProbe=(x=1,z=1)=>{
  scene.updateMatrixWorld(true);const floors=[],shower=[],upstands=[],bands=[],bodies=[];
  scene.traverse(n=>{if(n.isMesh&&(n.userData.floorSurfaceId||n.userData.constructionLayerId))floors.push(n);if(n.userData.showerAssemblyId)shower.push(n);if(n.userData.wetUpstand)upstands.push(n.userData.wetUpstand);if(n.userData.wetBand)bands.push(n.userData.wetBand);if(n.userData.wetDrainBody){const box=new THREE.Box3().setFromObject(n);bodies.push({low:box.min.y,high:box.max.y,size:box.getSize(new THREE.Vector3()).toArray()});}});
  const ray=new THREE.Raycaster(new THREE.Vector3(x-3,5,z-2),new THREE.Vector3(0,-1,0));
  return {upstands,bands,bodies,floorHits:ray.intersectObjects(floors,false).map(i=>i.point.y),showerHits:ray.intersectObjects(shower,true).map(i=>i.point.y),layers:floors.filter(n=>n.userData.constructionLayerId).map(n=>({id:n.userData.constructionLayerId,low:new THREE.Box3().setFromObject(n).min.y,high:new THREE.Box3().setFromObject(n).max.y})),camera:camera.position.toArray()};
 };
 window.showerFloorWalkPlace=(x,z)=>camera.position.set(x-3,1.65,z-2);
 return null;
}
function App(){
 const [w,setW]=useState(initial),[mode,setMode]=useState('finish'),[showOutputs,setShowOutputs]=useState(false),p=w.projects[w.activePlanId],rooms=floorSurfaces(p),room=rooms.find(r=>r.surfaceId===p.finishes.showerAssemblies[0].surfaceId),plan={...p.geometry,id:p.id,roomRegistry:p.roomRegistry,floorSurfaces:rooms,surfaceFinishes:p.surfaceFinishes};
 const update=patch=>{const next=restoreWorkspace(JSON.stringify({...w,projects:{...w.projects,[w.activePlanId]:{...p,...patch}}}));localStorage.setItem(key,JSON.stringify(next));setW(next);};
 window.showerFloorQA=()=>({project:p,report:floorConstructionReport(p),wetReport:showerWetNodeReport(p.finishes.showerAssemblies[0],plan)});
 return <div className="qa-shower-floor"><main><nav><button data-testid="qa-finish" onClick={()=>setMode('finish')}>Покрытие</button><button data-testid="qa-layers" onClick={()=>setMode('layers')}>Слои</button><button data-testid="qa-walk" onClick={()=>setMode('walk')}>Прогулка</button>{wet&&<><button data-testid="qa-wet-inspect" onClick={()=>setMode(mode==='wet'?'finish':'wet')}>Узел</button><button data-testid="qa-outputs" onClick={()=>setShowOutputs(true)}>Ведомость</button></>}</nav>
  {main?<WorkspaceScene plan={plan} routes={p.routes} devices={p.devices} finishes={p.finishes} equipment={p.equipment} visibleSystems={{}} wallsVisible xray view={mode==='walk'?'walk':'top'} reset={0} environmentVisible={false} selection={{type:'floor',id:room.surfaceId}} onSelect={()=>{}}/>:<Canvas camera={{position:[4,6,5],fov:45,near:.01}}><color attach="background" args={['#d7cbbb']}/><ambientLight intensity={1.7}/><directionalLight position={[3,7,2]} intensity={2}/><Probe/><group position={[-3,0,-2]}>
   <RoomFloorSurfaces rooms={rooms} finishes={p.surfaceFinishes} showers={p.finishes.showerAssemblies} walls={p.geometry.walls} openings={p.geometry.openings} selection={null} onSelect={()=>{}} inspectionSurfaceId={mode==='layers'?room.surfaceId:''} inspectionMode="assembled"/>
   <ShowerAssemblyScene items={p.finishes.showerAssemblies} surfaceFinishes={p.surfaceFinishes} rooms={rooms} walls={p.geometry.walls} openings={p.geometry.openings} height={p.geometry.height} inspectionId={mode==='wet'?p.finishes.showerAssemblies[0].id:''} onSelect={()=>{}}/>
  </group>{mode==='walk'?<FirstPerson plan={plan} showers={p.finishes.showerAssemblies}/>:<OrbitControls target={[0,0,0]}/>}</Canvas>}
 </main><aside><FloorInspector project={p} surfaceId={room.surfaceId} onChange={update} showHeating={false} onShowHeating={()=>{}} openConstruction/></aside>{showOutputs&&<ProjectOutputs project={p} onClose={()=>setShowOutputs(false)}/>}</div>;
}
createRoot(document.getElementById('root')).render(<App/>);
