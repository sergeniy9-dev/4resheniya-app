import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import RoomFloorSurfaces from '../src/components/vision/RoomFloorSurfaces.jsx';
import WorkspaceScene from '../src/components/vision/WorkspaceScene.jsx';
import ShowerAssemblyScene from '../src/components/vision/ShowerAssemblyScene.jsx';
import FloorInspector from '../src/components/vision/FloorInspector.jsx';
import FloorJointInspector from '../src/components/vision/FloorJointInspector.jsx';
import {FirstPerson} from '../src/components/vision/FirstPerson.jsx';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {floorDoorways} from '../src/components/vision/floorDoorways.js';
import {floorElevationFixture} from './floor-elevation-fixture.mjs';
import '../src/pages/vision/VisionPage.css';
const key='vision.qa.floor-elevation';
const mainScene=new URLSearchParams(location.search).get('scene')==='main';
const initial=()=>localStorage.getItem(key)?restoreWorkspace(localStorage.getItem(key)):floorElevationFixture().workspace;
function Probe(){const {scene,camera}=useThree();
 window.floorElevationSceneProbe=()=>{scene.updateMatrixWorld(true);const floors=[],layers=[],steps=[],showers=[],profiles=[];
  scene.traverse(node=>{
   const target=node.userData.selectionTarget;
   if(node.isMesh&&node.userData.floorSurfaceId&&node.geometry.type==='ShapeGeometry')floors.push({id:node.userData.floorSurfaceId,y:node.getWorldPosition(new THREE.Vector3()).y});
   if(node.userData.constructionLayerId){const box=new THREE.Box3().setFromObject(node);layers.push({id:node.userData.constructionLayerId,low:box.min.y,high:box.max.y});}
   if(node.userData.floorLevelStep){const box=new THREE.Box3().setFromObject(node);steps.push({low:box.min.y,high:box.max.y});}
   if(node.userData.showerAssemblyId){const tops=node.children.filter(child=>child.isMesh&&child.geometry.type==='BufferGeometry').map(child=>new THREE.Box3().setFromObject(child).max.y);showers.push({id:node.userData.showerAssemblyId,y:node.getWorldPosition(new THREE.Vector3()).y,top:Math.max(...tops)});}
   if(node.isMesh&&target?.type==='floor-joint'&&node.geometry.type==='BoxGeometry'&&!node.userData.floorLevelStep)profiles.push(target.id);
  });return {floors,layers,steps,showers,profiles,camera:camera.position.toArray()};
 };
 window.floorElevationWalkPlace=(x,z)=>camera.position.set(x-3,1.65,z-2);
 return null;
}
function App(){const [w,setW]=useState(initial),p=w.projects[w.activePlanId],rooms=floorSurfaces(p).sort((a,b)=>Math.min(...a.contour.map(t=>t.x))-Math.min(...b.contour.map(t=>t.x))),[selected,setSelected]=useState(0),[mode,setMode]=useState('finished');
 const plan={...p.geometry,floorSurfaces:rooms,surfaceFinishes:p.surfaceFinishes},joint=floorDoorways(plan)[0];
 window.floorElevationProbe=()=>({project:p,rooms});
 const update=patch=>{const next={...w,projects:{...w.projects,[w.activePlanId]:{...p,...patch}}};localStorage.setItem(key,JSON.stringify(next));setW(next);};
 return <div className="qa-elevation"><main><nav>{rooms.map((room,i)=><button key={room.id} className="vw-button" data-testid={`qa-room-${i}`} onClick={()=>{setSelected(i);setMode('finished');}}>Комната {i+1}</button>)}<button className="vw-button" data-testid="qa-joint" onClick={()=>setSelected(-1)}>Стык</button><button className="vw-button" data-testid="qa-layers" onClick={()=>setMode('layers')}>Слои</button><button className="vw-button" data-testid="qa-walk" onClick={()=>setMode('walk')}>Прогулка</button></nav>
  {mainScene?<WorkspaceScene plan={{...plan,id:p.id,roomRegistry:p.roomRegistry}} routes={p.routes} devices={p.devices} finishes={p.finishes} equipment={p.equipment} visibleSystems={{}} wallsVisible xray={false} view={mode==='walk'?'walk':'3d'} reset={0} environmentVisible={false} selection={{type:'floor',id:rooms[Math.max(0,selected)].surfaceId}} onSelect={()=>{}} onEditFloor={()=>{}}/>:<Canvas camera={{position:[5,6,7],fov:45,near:.01}}><color attach="background" args={['#cfc6b5']}/><ambientLight intensity={1.7}/><directionalLight position={[3,7,2]} intensity={2}/><Probe/><group position={[-3,0,-2]}>
   <RoomFloorSurfaces rooms={rooms} finishes={p.surfaceFinishes} walls={p.geometry.walls} openings={p.geometry.openings} joints={p.finishes.floorJoints} selection={null} onSelect={()=>{}} inspectionSurfaceId={mode==='layers'?rooms[Math.max(0,selected)].surfaceId:''} inspectionMode="assembled"/>
   <ShowerAssemblyScene items={p.finishes.showerAssemblies} surfaceFinishes={p.surfaceFinishes} onSelect={()=>{}}/>
  </group>{mode==='walk'?<FirstPerson plan={plan} showers={p.finishes.showerAssemblies}/>:<OrbitControls target={[0,0,0]}/>}</Canvas>}</main>
  <aside>{selected<0?<FloorJointInspector joint={joint} project={p} onChange={update}/>:<FloorInspector key={rooms[selected].surfaceId} project={p} surfaceId={rooms[selected].surfaceId} openConstruction onChange={update} showHeating={false} onShowHeating={()=>{}}/>}</aside>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
