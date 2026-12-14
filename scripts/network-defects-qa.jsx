import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import PlanEditor from '../src/components/vision/PlanEditor.jsx';
import FloorEditor from '../src/components/vision/FloorEditor.jsx';
import ServicesEditor from '../src/components/vision/ServicesEditor.jsx';
import ElectricalEditor from '../src/components/vision/ElectricalEditor.jsx';
import WorkspaceScene from '../src/components/vision/WorkspaceScene.jsx';
import {waterFixture,openingFixture} from './water-network-fixture.mjs';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {identifyRooms} from '../src/components/vision/roomIdentity.js';
import {setRoomBaseboard} from '../src/components/vision/baseboardModel.js';
import {setWaterShutoff,equipmentValveClosed} from '../src/components/vision/waterNetwork.js';
import {projectHydraulicStates} from '../src/components/vision/hydraulicProject.js';
import {createEquipment,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import '../src/pages/vision/VisionPage.css';
import '../src/index.css';
const mode=new URLSearchParams(location.search).get('mode')||'services',key='vision.qa.network-defects.'+mode;
function initial(){
 if(localStorage.getItem(key))return restoreWorkspace(localStorage.getItem(key));
 const w=['plan','floor'].includes(mode)?openingFixture():waterFixture();let p=w.projects[w.activePlanId];
 if(mode==='floor'){const r=identifyRooms(p.geometry,[]).rooms[0];p={...p,baseboards:setRoomBaseboard(p,r.id,'mdf-overlay')};}
 if(mode==='electric'){
  p=createEquipment(p,'air-conditioner',[4,2.4,6],'ac');const port=equipmentPorts(p.equipment.at(-1)).find(q=>q.id==='drain');
  p=createServiceRoute(p,'pipe-sewer',[port.point,[port.point[0]-.6,port.point[1]-.02,port.point[2]]],'drain');p=editServiceRoute(p,'drain',{purpose:'condensate-gravity'});
 }
 w.projects[w.activePlanId]=p;return w;
}
function sceneReady({scene}){window.networkMeshes=()=>{const rows=[];scene.traverse(n=>{if(n.userData.waterState)rows.push({route:n.userData.selectionTarget.id,state:n.userData.waterState,colors:n.children.filter(c=>c.material?.color).map(c=>c.material.color.getHexString())});if(n.userData.waterValveIndicator)rows.push({valve:n.userData.closed});if(n.userData.serviceBoundaryBody)rows.push({boundary:n.userData.serviceBoundaryBody});});return rows;};}
function App(){
 const [w,setW]=useState(initial),[selected,setSelected]=useState({type:mode==='electric'?'equipment':'route',id:mode==='electric'?'ac':'waste'}),[editor,setEditor]=useState(mode);
 const p=w.projects[w.activePlanId];window.networkProbe=()=>p;
 const update=patch=>{const next={...w,projects:{...w.projects,[w.activePlanId]:{...p,...patch}}};localStorage.setItem(key,JSON.stringify(next));setW(next);};
 const switchEditor=next=>{if(next)setSelected(next);setEditor(editor==='electric'?'services':'electric');};
 const props={plan:p.geometry,project:p,onChange:update,onClose:()=>{},onSwitchEditor:switchEditor,initialSelection:selected};
 return <>{editor==='plan'?<PlanEditor plan={p.geometry} onChange={geometry=>update({geometry})} onClose={()=>{}}/>:editor==='floor'?<FloorEditor {...props}/>:editor==='scene'?<div style={{height:'100vh'}}><WorkspaceScene onSceneReady={sceneReady} plan={p.geometry} routes={p.routes} equipment={p.equipment} devices={[]} visibleSystems={{cws:true,hws:true,sewer:true}} waterValveStates={Object.fromEntries(p.equipment.filter(e=>e.type.startsWith('shutoff')).map(e=>[e.id,equipmentValveClosed(p,e)]))} hydraulicStates={projectHydraulicStates(p)} wallsVisible xray flow view="top" reset={0} isolated selection={null} onSelect={()=>{}}/></div>:editor==='electric'?<ElectricalEditor key={'electric'+selected.id} {...props}/>:<ServicesEditor key={'services'+selected.id} {...props}/>}
 <nav style={{position:'fixed',left:12,bottom:28,zIndex:101,display:'flex',gap:8,background:'#17242b',padding:8}}>{['cv','man','cold','stack','waste'].map(id=><button key={id} data-testid={'qa-'+id} onClick={()=>setSelected({type:id==='waste'?'route':'equipment',id})}>{id}</button>)}{editor==='scene'&&<button data-testid="qa-close" onClick={()=>update(setWaterShutoff(p,'cv',true))}>Close</button>}</nav></>;
}
createRoot(document.getElementById('root')).render(<main className="vision-workspace"><App/></main>);
