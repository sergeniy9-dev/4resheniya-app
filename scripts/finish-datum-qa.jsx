import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import WorkspaceScene from '../src/components/vision/WorkspaceScene.jsx';
import FloorInspector from '../src/components/vision/FloorInspector.jsx';
import WallFinishQuickEditor from '../src/components/vision/WallFinishQuickEditor.jsx';
import {floorElevationFixture} from './floor-elevation-fixture.mjs';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {setRoomBaseboard} from '../src/components/vision/baseboardModel.js';
import {wallFinishFaces} from '../src/components/vision/wallFinishFaces.js';
import {wallFinishQuantities} from '../src/components/vision/wallFinishQuantities.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import '../src/pages/vision/VisionPage.css';
const key='vision.qa.finish-datum';
function initial(){
 const saved=localStorage.getItem(key);if(saved)return restoreWorkspace(saved);
 const {workspace:w,project:p,rooms}=floorElevationFixture();
 let boards=setRoomBaseboard(p,rooms[0].id,'led-aluminum');boards=setRoomBaseboard({...p,baseboards:boards},rooms[1].id,'mdf-overlay');
 const wall=p.geometry.walls.find(w=>w.id==='qa-split');
 const face=wallFinishFaces({...p.geometry,floorSurfaces:rooms},wall).find(f=>f.roomId===rooms[0].id);
 const assignment={faceId:face.id,wallId:face.wallId,roomId:face.roomId,side:face.side,from:face.from,to:face.to,finishType:'paint',material:'QA only',color:'#ded8cd',heightM:3,fullHeight:true,splitFinish:{enabled:true,heightM:1.5,finishType:'tile',material:'QA upper',color:'#ba8873',tileWidthMm:600,tileHeightMm:300,jointMm:2}};
 w.projects[w.activePlanId]={...p,baseboards:boards,finishes:{...p.finishes,wallAssignments:[assignment]}};return w;
}
function App(){
 const [w,setW]=useState(initial),[mode,setMode]=useState('floor');const p=w.projects[w.activePlanId];
 const rooms=floorSurfaces(p).sort((a,b)=>a.label[0]-b.label[0]);
 const wall=p.geometry.walls.find(w=>w.id==='qa-split'),face=wallFinishFaces({...p.geometry,floorSurfaces:rooms},wall).find(f=>f.roomId===rooms[0].id);
 window.finishDatumQA=()=>({project:p,rooms,face,quantities:wallFinishQuantities(p)});
 const update=patch=>{const next={...w,projects:{...w.projects,[w.activePlanId]:{...p,...patch}}};localStorage.setItem(key,JSON.stringify(next));setW(next);};
 const ready=({scene})=>{window.finishDatumScene=()=>{scene.updateMatrixWorld(true);const boards=[],finishes=[];scene.traverse(n=>{if(n.userData.baseboardBottomM!==undefined)boards.push({id:n.userData.selectionTarget.id,y:n.getWorldPosition(new THREE.Vector3()).y});if(n.userData.wallFinishFaceId){const box=new THREE.Box3().setFromObject(n);finishes.push({...n.userData,low:box.min.y,high:box.max.y});}});return {boards,finishes};};};
 return <div className="qa"><main><nav><button className="vw-button" data-testid="qa-floor" onClick={()=>setMode('floor')}>Пол</button><button className="vw-button" data-testid="qa-wall" onClick={()=>setMode('wall')}>Стена</button></nav><WorkspaceScene onSceneReady={ready} plan={{...p.geometry,id:p.id,roomRegistry:p.roomRegistry,floorSurfaces:rooms,surfaceFinishes:p.surfaceFinishes}} baseboards={p.baseboards} routes={p.routes} devices={[]} equipment={[]} finishes={p.finishes} finishPreview visibleSystems={{}} wallsVisible xray={false} view="3d" reset={0} environmentVisible={false} selection={null} onSelect={()=>{}}/></main><aside>{mode==='floor'?<FloorInspector project={p} surfaceId={rooms[0].surfaceId} openConstruction onChange={update} showHeating={false} onShowHeating={()=>{}}/>:<WallFinishQuickEditor project={p} wall={wall} face={face} onChange={update} onPreview={()=>{}}/>}</aside></div>;
}
createRoot(document.getElementById('root')).render(<App/>);
