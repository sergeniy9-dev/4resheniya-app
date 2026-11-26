import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import WallFinishQuickEditor from '../src/components/vision/WallFinishQuickEditor.jsx';
import {createWorkspace,createEmptyProject,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {defaultFinishes} from '../src/components/vision/projectWorkflow.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {wallFinishFaces} from '../src/components/vision/wallFinishFaces.js';
import '../src/components/vision/WorkspaceShell.css';
import '../src/pages/vision/VisionPage.css';
import {Canvas,useThree} from '@react-three/fiber';
import WallFinishMaterial from '../src/components/vision/WallFinishMaterial.jsx';
const workspace=createEmptyProject(createWorkspace(),{name:'Wall zones QA',width:6,depth:4,height:3});
const initial=workspace.projects[workspace.activePlanId];initial.finishes=defaultFinishes();
const face=wallFinishFaces({...initial.geometry,floorSurfaces:floorSurfaces(initial)},initial.geometry.walls[0])[0];
function MaterialProbe(){const {scene}=useThree();window.wallTextureProbe=()=>{const material=scene.getObjectByName('upper')?.material;return material?.map?Array.from(material.map.image.getContext('2d').getImageData(128,128,1,1).data):null;};return null;}
function App(){const [project,setProject]=useState(initial);window.zoneProbe=()=>project;window.zoneReload=()=>{workspace.projects[workspace.activePlanId]=project;setProject(restoreWorkspace(JSON.stringify(workspace)).projects[workspace.activePlanId]);};const a=project.finishes.wallAssignments?.[0],upper=a?.splitFinish||{finishType:'paint',color:'#ded8cd'};return <div className="vw-studio" style={{width:380,padding:20,background:'#17242a',color:'white'}}><div style={{height:250}}><Canvas camera={{position:[0,0,4],fov:45}}><ambientLight intensity={1.5}/><directionalLight position={[3,2,4]} intensity={2}/><mesh name="upper" position={[0,.75,0]}><planeGeometry args={[2.5,1.5]}/><WallFinishMaterial face={{...upper,from:0}} width={2.5} height={1.5} from={0} bottom={1.5}/></mesh><mesh position={[0,-.75,0]}><planeGeometry args={[2.5,1.5]}/><WallFinishMaterial face={{...(a||{finishType:'paint',color:'#ded8cd'}),from:0}} width={2.5} height={1.5} from={0} bottom={0}/></mesh><MaterialProbe/></Canvas></div><WallFinishQuickEditor project={project} wall={project.geometry.walls[0]} face={face} onChange={patch=>setProject(p=>({...p,...patch}))} onPreview={()=>{}}/></div>;}
createRoot(document.getElementById('root')).render(<App/>);
