import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import FloorInspector from '../src/components/vision/FloorInspector.jsx';
import {createWorkspace,createEmptyProject,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {reportQuantities} from '../src/components/vision/projectOutputs.js';
import '../src/components/vision/FloorEditor.css';
import '../src/pages/vision/VisionPage.css';
const key='vision-isolated-floor-construction-qa';
function App(){
 const [w,setW]=useState(()=>localStorage.getItem(key)?restoreWorkspace(localStorage.getItem(key)):createEmptyProject(createWorkspace(),{name:'Floor QA',width:6,depth:4,height:3}));
 const project=w.projects[w.activePlanId],room=floorSurfaces(project)[0];
 const update=patch=>{const next={...w,projects:{...w.projects,[w.activePlanId]:{...project,...patch}}};localStorage.setItem(key,JSON.stringify(next));setW(next);};
 return <main style={{maxWidth:450,margin:'auto',padding:20,background:'#17232b',color:'#e1e7e9'}}><FloorInspector project={project} surfaceId={room.surfaceId} onChange={update} showHeating={false} onShowHeating={()=>{}}/><pre id="report">{JSON.stringify(reportQuantities(project).floorConstructions)}</pre></main>;
}
createRoot(document.getElementById('root')).render(<App/>);
