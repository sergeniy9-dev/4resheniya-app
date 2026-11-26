import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import WallFinishQuickEditor from '../src/components/vision/WallFinishQuickEditor.jsx';
import {createWorkspace,createEmptyProject,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {wallFinishFaces} from '../src/components/vision/wallFinishFaces.js';
import {reportQuantities} from '../src/components/vision/projectOutputs.js';
const key='vision-isolated-preparation-qa';
function App(){
 const [workspace,setWorkspace]=useState(()=>localStorage.getItem(key)?restoreWorkspace(localStorage.getItem(key)):createEmptyProject(createWorkspace(),{name:'Form QA',width:6,depth:4,height:3}));
 const project=workspace.projects[workspace.activePlanId],plan={...project.geometry,floorSurfaces:floorSurfaces(project)},wall=plan.walls[0],face=wallFinishFaces(plan,wall)[0];
 const update=patch=>{const next={...workspace,projects:{...workspace.projects,[workspace.activePlanId]:{...project,...patch}}};localStorage.setItem(key,JSON.stringify(next));setWorkspace(next);};
 return <><WallFinishQuickEditor project={project} wall={wall} face={face} onChange={update} onPreview={()=>{}}/><pre data-testid="quantities">{JSON.stringify(reportQuantities(project))}</pre></>;
}
createRoot(document.getElementById('root')).render(<App/>);
