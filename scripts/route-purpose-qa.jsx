import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import ServicesEditor from '../src/components/vision/ServicesEditor.jsx';
import {createWorkspace,createEmptyProject,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import '../src/pages/vision/VisionPage.css';
const key='vision.qa.route-purpose';
function initial(){const saved=localStorage.getItem(key);if(saved)return restoreWorkspace(saved);const w=createEmptyProject(createWorkspace(),{name:'Purpose QA',width:6,depth:6,height:3});let p=w.projects[w.activePlanId];p=createServiceRoute(p,'pipe-sewer',[[1,.2,1],[2,.4,1]],'qa-sewer');p=editServiceRoute(p,'qa-sewer',{points:[[1,.2,1],[2,.4,1]]});p=createServiceRoute(p,'vent',[[1,2.5,2],[4,2.5,2]],'qa-vent');w.projects[w.activePlanId]=p;return w;}
function App(){const [w,setW]=useState(initial),[selected,setSelected]=useState('qa-sewer'),p=w.projects[w.activePlanId];window.purposeProbe=()=>p;return <><div style={{position:'fixed',bottom:20,left:20,zIndex:101,background:'#17242b',padding:8}}><button data-testid="qa-sewer" onClick={()=>setSelected('qa-sewer')}>Дренаж</button><button data-testid="qa-vent" onClick={()=>setSelected('qa-vent')}>Вентиляция</button></div><ServicesEditor key={selected} plan={p.geometry} project={p} initialSelection={{type:'route',id:selected}} onChange={patch=>{const next={...w,projects:{...w.projects,[w.activePlanId]:{...p,...patch}}};localStorage.setItem(key,JSON.stringify(next));setW(next);}} onClose={()=>{}} onSwitchEditor={()=>{}}/></>;}
createRoot(document.getElementById('root')).render(<App/>);
