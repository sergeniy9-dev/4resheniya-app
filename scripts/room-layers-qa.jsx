import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import RoomFloorSurfaces from '../src/components/vision/RoomFloorSurfaces.jsx';
function Probe(){const {scene}=useThree();window.layerGeometry=()=>{const rows=[];scene.traverse(o=>{if(o.isMesh&&o.geometry.type==='ExtrudeGeometry'){o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;rows.push({depth:b.max.z-b.min.z,bottom:o.position.y});}});return rows;};return null;}
const room={id:'room',surfaceId:'floor',name:'QA Г-образное помещение',area:5,contour:[{x:0,z:0},{x:3,z:0},{x:3,z:1},{x:1,z:1},{x:1,z:3},{x:0,z:3}]};
const finish={surfaceId:'floor',covering:'tile',construction:{reference:'finished-floor',note:'QA',layers:[{id:'a',role:'screed',material:'Стяжка QA',thicknessMm:60},{id:'b',role:'finish',material:'Покрытие QA',thicknessMm:10}]}};
function App(){const [mode,setMode]=useState('assembled');return <><button onClick={()=>setMode(mode==='assembled'?'exploded':'assembled')}>Разнести / собрать</button><div style={{height:600}}><Canvas camera={{position:[5,3,5],near:.005}}><ambientLight intensity={2}/><directionalLight position={[2,5,3]} intensity={3}/><RoomFloorSurfaces rooms={[room]} finishes={[finish]} inspectionSurfaceId="floor" inspectionMode={mode} onSelect={()=>{}}/><OrbitControls target={[1,.05,1]}/><Probe/></Canvas></div></>;}
createRoot(document.getElementById('root')).render(<App/>);
