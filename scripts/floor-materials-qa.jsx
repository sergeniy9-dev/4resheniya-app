import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import RoomFloorSurfaces from '../src/components/vision/RoomFloorSurfaces.jsx';
import {createFloorMaterialMaps,floorMapScale} from '../src/components/vision/floorMaterialMaps.js';
window.materialProbe=()=>{const m=createFloorMaterialMaps('tile',{widthMm:600,heightMm:1200});const result={scale:floorMapScale('tile',{widthMm:600,heightMm:1200}),maps:[m.map,m.bumpMap,m.roughnessMap].map(t=>({width:t.image.width,colorSpace:t.colorSpace}))};m.dispose();return result;};
const room={id:'qa',surfaceId:'floor',name:'QA',contour:[{x:0,z:0},{x:4,z:0},{x:4,z:3},{x:0,z:3}]};
function App(){const [covering,setCovering]=useState('board');return <><select aria-label="Материал QA" value={covering} onChange={e=>setCovering(e.target.value)}><option value="board">Доска</option><option value="tile">Плитка</option></select><div style={{height:600}}><Canvas camera={{position:[5,3.5,5],near:.01}}><ambientLight intensity={1.2}/><directionalLight position={[1,5,2]} intensity={2}/><RoomFloorSurfaces rooms={[room]} finishes={[{surfaceId:'floor',covering,tile:{widthMm:600,heightMm:1200,jointMm:2}}]} onSelect={()=>{}}/><OrbitControls target={[2,0,1.5]}/></Canvas></div></>;}
createRoot(document.getElementById('root')).render(<App/>);
