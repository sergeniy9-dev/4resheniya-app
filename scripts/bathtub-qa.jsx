import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import ServicesEditor from '../src/components/vision/ServicesEditor.jsx';
import {createVisionShowroom} from '../src/components/vision/visionShowroom.js';
import '../src/pages/vision/VisionPage.css';
function App(){const [p,setP]=useState(createVisionShowroom());window.bathtubProbe=()=>p;return <ServicesEditor plan={p.geometry} project={p} onChange={patch=>setP(prev=>({...prev,...patch}))} onClose={()=>{}} onSwitchEditor={()=>{}}/>;}
createRoot(document.getElementById('root')).render(<App/>);
