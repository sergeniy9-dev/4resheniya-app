import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import WorkspaceScene from '../src/components/vision/WorkspaceScene.jsx';
import PlanEditor from '../src/components/vision/PlanEditor.jsx';
import {createEmptyProject,createWorkspace,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA browser required');
const key='qa-window-workspace';
function initial(){if(localStorage.getItem(key))return restoreWorkspace(localStorage.getItem(key));const w=createEmptyProject(createWorkspace(),{name:'Окна · QA',width:10,depth:8,height:3}),p=w.projects[w.activePlanId];p.geometry.openings=[{id:'qa-window',type:'window',wallId:p.geometry.walls[0].id,position:1,width:1.2,height:1.4,sillHeight:.8}];localStorage.setItem(key,JSON.stringify(w));return w;}
function ready({scene}){window.windowProbe=()=>{scene.updateMatrixWorld(true);const frames=[],glazing=[];scene.traverse(n=>{if(n.userData.windowOpeningId){const b=new THREE.Box3().setFromObject(n);frames.push({...n.userData.windowFrame,world:b.getCenter(new THREE.Vector3()).toArray()});}if(n.userData.windowGlazingId)glazing.push(n.userData.windowGlazingId);});return {frames,glazing};};}
function App(){
 const [w,setW]=useState(initial),[mode,setMode]=useState('orbit');const p=w.projects[w.activePlanId],plan={...p.geometry,id:w.activePlanId,floorSurfaces:floorSurfaces(p),surfaceFinishes:p.surfaceFinishes};
 const apply=geometry=>{const next=restoreWorkspace(JSON.stringify({...w,projects:{...w.projects,[w.activePlanId]:{...p,geometry}}}));localStorage.setItem(key,JSON.stringify(next));setW(next);};window.windowSaved=()=>JSON.parse(localStorage.getItem(key));
 return <main data-selected-mode={mode} style={{height:'100dvh',display:'flex',flexDirection:'column',background:'#17242b',color:'white'}}><nav style={{display:'flex',gap:8,padding:12}}>{['orbit','walk','environment','isolated','top','cut','plan'].map(id=><button key={id} data-mode={id} onClick={()=>setMode(id)}>{id}</button>)}<button data-testid="window-add" onClick={()=>apply({...p.geometry,openings:[...p.geometry.openings,{id:'qa-window-two',type:'window',wallId:p.geometry.walls[1].id,position:2,width:1.4,height:1.5,sillHeight:.9}]})}>Вставить окно</button><button data-testid="window-resize" onClick={()=>apply({...p.geometry,openings:p.geometry.openings.map(o=>o.id==='qa-window'?{...o,position:2,width:1.6,height:1.2,sillHeight:1}:o)})}>Изменить окно</button></nav>
 {mode==='plan'?<PlanEditor plan={plan} finishes={p.finishes} roomRegistry={p.roomRegistry} onRoomRegistryChange={()=>{}} onFinishesChange={()=>{}} onChange={apply} onClose={()=>setMode('orbit')} onUndo={()=>{}} onRedo={()=>{}} onSceneReady={ready}/>:<div style={{position:'relative',flex:1}}><WorkspaceScene plan={plan} routes={[]} devices={[]} visibleSystems={{}} wallsVisible xray={mode==='isolated'} flow={false} equipmentVisible={false} finishes={p.finishes} finishPreview={mode!=='isolated'} environmentVisible={mode==='environment'} isolated={mode==='isolated'} openOverview={mode==='cut'} ceilingVisible={false} selection={null} onSelect={()=>{}} view={mode==='walk'?'walk':mode==='top'?'top':'orbit'} reset={mode} hour={16} onSceneReady={ready}/></div>}
 </main>;
}
createRoot(document.getElementById('root')).render(<App/>);
