import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import DeviceBoxEditor from '../src/components/vision/DeviceBoxEditor.jsx';
import {createWorkspace,createEmptyProject,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {wallFinishFaces} from '../src/components/vision/wallFinishFaces.js';
import {editDevice} from '../src/components/vision/electricalModel.js';
import {installationWorkReport} from '../src/components/vision/installationWorkReport.js';
const key='device-box-isolated-qa';
function initial(){
 const ws=createEmptyProject(createWorkspace(),{name:'Box QA',width:6,depth:4,height:3}),p=ws.projects[ws.activePlanId];
 const plan={...p.geometry,floorSurfaces:floorSurfaces(p)},w=plan.walls[0],f=wallFinishFaces(plan,w)[0];
 const dx=w.x2-w.x1,dz=w.z2-w.z1,l=Math.hypot(dx,dz),u=(f.from+f.to)/2,nx=-dz/l*f.side,nz=dx/l*f.side;
 p.devices=[{id:'qa',type:'socket',name:'QA socket',point:[w.x1+dx*u/l+nx*(w.thickness/2+.021),1,w.z1+dz*u/l+nz*(w.thickness/2+.021)],rotation:Math.atan2(nx,nz)}];
 return ws;
}
function App(){
 const [ws,setWs]=useState(()=>localStorage.getItem(key)?restoreWorkspace(localStorage.getItem(key)):initial());
 const p=ws.projects[ws.activePlanId],d=p.devices[0];
 const update=patch=>{const next={...ws,projects:{...ws.projects,[ws.activePlanId]:editDevice(p,d.id,patch)}};localStorage.setItem(key,JSON.stringify(next));setWs(next);};
 return <><DeviceBoxEditor project={p} device={d} onCommit={mountingBox=>update({mountingBox})}/><button id="move" onClick={()=>update({point:[3,1,2]})}>Переместить в центр</button><pre id="report">{JSON.stringify(installationWorkReport(p))}</pre></>;
}
createRoot(document.getElementById('root')).render(<App/>);
