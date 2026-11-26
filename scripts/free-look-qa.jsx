import React,{useState} from 'react';import {createRoot} from 'react-dom/client';import {Canvas,useThree} from '@react-three/fiber';
import {FirstPerson} from '../src/components/vision/FirstPerson.jsx';
import FirstPersonInteraction from '../src/components/vision/FirstPersonInteraction.jsx';
const plan={walls:[{id:'a',x1:0,z1:0,x2:6,z2:0,thickness:.2},{id:'b',x1:6,z1:0,x2:6,z2:6,thickness:.2},{id:'c',x1:6,z1:6,x2:0,z2:6,thickness:.2},{id:'d',x1:0,z1:6,x2:0,z2:0,thickness:.2}],openings:[]};
function Probe(){const camera=useThree(s=>s.camera);window.lookProbe=()=>camera.quaternion.toArray();window.walkPosition=()=>camera.position.toArray();return null;}
function App(){const [count,setCount]=useState(0);return <><button data-testid="mini-map" onClick={()=>setCount(v=>v+1)}>Мини-карта {count}</button><div style={{width:800,height:500}}><Canvas frameloop="demand" onPointerMissed={()=>{window.lookPicked='missed';}}><Probe/><FirstPerson plan={plan}/><FirstPersonInteraction onTarget={()=>{}} onSelect={target=>{window.lookPicked=target.id;}}/><mesh position={[-2.35,1.65,0]} userData={{selectionTarget:{type:'equipment',id:'centre-target'}}}><boxGeometry args={[.5,.5,.5]}/><meshBasicMaterial color="orange"/></mesh></Canvas></div></>;}
createRoot(document.getElementById('root')).render(<App/>);
