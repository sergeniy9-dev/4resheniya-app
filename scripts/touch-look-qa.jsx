import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useThree} from '@react-three/fiber';
import {FirstPerson} from '../src/components/vision/FirstPerson.jsx';
import FirstPersonInteraction from '../src/components/vision/FirstPersonInteraction.jsx';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA browser required');
const plan={walls:[{id:'a',x1:0,z1:0,x2:6,z2:0,thickness:.2},{id:'b',x1:6,z1:0,x2:6,z2:6,thickness:.2},{id:'c',x1:6,z1:6,x2:0,z2:6,thickness:.2},{id:'d',x1:0,z1:6,x2:0,z2:0,thickness:.2}],openings:[]};
function Probe(){const camera=useThree(s=>s.camera);window.touchProbe=()=>({position:camera.position.toArray(),quaternion:camera.quaternion.toArray()});return null;}
function App(){
 const [paused,setPaused]=useState(false);
 return <><button style={{height:44}} data-testid="pause-touch" onClick={()=>setPaused(v=>!v)} aria-pressed={paused}>Пауза / меню</button><div style={{height:'calc(100dvh - 44px)',touchAction:'none'}}><Canvas>
  <Probe/><FirstPerson plan={plan} navigationPaused={paused}/><FirstPersonInteraction navigationPaused={paused} onSelect={target=>{window.touchPicked=target;window.touchPickCount=(window.touchPickCount||0)+1;}}/>
  <mesh position={[-2.35,1.65,0]} userData={{selectionTarget:{type:'equipment',id:'touch-target'}}}><boxGeometry args={[1,.7,.5]}/><meshBasicMaterial color="orange"/></mesh>
 </Canvas></div></>;
}
createRoot(document.getElementById('root')).render(<App/>);
