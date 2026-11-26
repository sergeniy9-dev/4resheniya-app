import React from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useThree} from '@react-three/fiber';
import {FirstPerson} from '../src/components/vision/FirstPerson.jsx';
import ShowerAssemblyScene from '../src/components/vision/ShowerAssemblyScene.jsx';
const plan={walls:[{id:'a',x1:0,z1:0,x2:6,z2:0,thickness:.12},{id:'b',x1:6,z1:0,x2:6,z2:6,thickness:.12},{id:'c',x1:6,z1:6,x2:0,z2:6,thickness:.12},{id:'d',x1:0,z1:6,x2:0,z2:0,thickness:.12}],openings:[]};
const shower={id:'qa',surfaceId:'qa-floor',x:2,z:2,widthM:1.5,depthM:1.2,slopePercent:2,baseMm:20,screedMm:40,waterproofMm:2,adhesiveMm:5,tileMm:10};
function Probe(){const camera=useThree(s=>s.camera);window.walkProbe=()=>camera.position.toArray();window.walkPlace=(x,z)=>camera.position.set(x-3,1.65,z-3);return null;}
createRoot(document.getElementById('root')).render(<div style={{width:800,height:600}}><Canvas><ambientLight intensity={2}/><Probe/><FirstPerson plan={plan} showers={[shower]}/><group position={[-3,0,-3]}><ShowerAssemblyScene items={[shower]} onSelect={()=>{}}/></group></Canvas></div>);
