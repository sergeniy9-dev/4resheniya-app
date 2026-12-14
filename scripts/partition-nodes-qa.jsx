import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import PartitionFrameEditor from '../src/components/vision/PartitionFrameEditor.jsx';
import {WallWithOpenings} from '../src/components/vision/WallWithOpenings.jsx';
import {checkedGeometry} from '../src/components/vision/planGeometry.js';
import '../src/pages/vision/VisionPage.css';
const key='vision-isolated-partition-nodes-qa';
function App(){
 const [geometry,setGeometry]=useState(()=>localStorage.getItem(key)?checkedGeometry(JSON.parse(localStorage.getItem(key))):{height:3,openings:[{id:'door',wallId:'qa',type:'door',position:2,width:1,height:2.1,sillHeight:0}],walls:[{id:'qa',x1:0,z1:-3,x2:0,z2:3,thickness:.1,material:'gkl',type:'partition',frameAssembly:{system:'c111-layout-v1',profileMm:75,sheetHeightMm:3000}}]});
 return <main style={{background:'#18242b',color:'#e2e6ea',padding:16}}><div style={{height:420}}><Canvas camera={{position:[7,3,4],fov:45}}><ambientLight intensity={1.5}/><directionalLight position={[5,5,5]} intensity={2}/><WallWithOpenings wall={geometry.walls[0]} openings={geometry.openings} height={3} ghost selected/><OrbitControls target={[0,1.5,0]}/></Canvas></div><div style={{maxWidth:400}}><PartitionFrameEditor key={JSON.stringify(geometry)} wall={geometry.walls[0]} geometry={geometry} apply={fn=>{const next=fn();localStorage.setItem(key,JSON.stringify(next));setGeometry(next);}}/></div><output id="result">{JSON.stringify(geometry.walls[0].frameAssembly)}</output></main>;
}createRoot(document.getElementById('root')).render(<App/>);
