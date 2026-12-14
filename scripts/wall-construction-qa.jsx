import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import WallConstructionEditor from '../src/components/vision/WallConstructionEditor.jsx';
import '../src/pages/vision/VisionPage.css';
function App(){const [geometry,setGeometry]=useState({height:3,openings:[],walls:[{id:'qa',x1:0,z1:0,x2:4,z2:0,thickness:.12,material:'gkl',type:'partition'}]});return <div style={{maxWidth:380,background:'#18242b',color:'white',padding:16}}><WallConstructionEditor key={JSON.stringify(geometry)} wall={geometry.walls[0]} geometry={geometry} apply={fn=>setGeometry(fn())}/><pre id="result">{JSON.stringify(geometry)}</pre></div>;}createRoot(document.getElementById('root')).render(<App/>);
