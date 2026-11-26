import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import ProjectLibrary from '../src/components/vision/ProjectLibrary.jsx';
import {createWorkspace,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
function App(){const [workspace,setWorkspace]=useState(createWorkspace());window.showroomProbe=()=>workspace;return <ProjectLibrary workspace={workspace} onChange={w=>setWorkspace(restoreWorkspace(JSON.stringify(w)))} onClose={()=>{}}/>;}
createRoot(document.getElementById('root')).render(<App/>);
