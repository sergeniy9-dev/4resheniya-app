import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import FloorLayerRibbon from '../src/components/vision/FloorLayerRibbon.jsx';
import '../src/pages/vision/VisionPage.css';
import {constructionSection} from '../src/components/vision/constructionLayers.js';
const section=constructionSection([{id:'a',role:'screed',material:'Стяжка',thicknessMm:50,densityKgM3:2000,source:'QA'},{id:'b',role:'waterproofing',material:'Гидроизоляция',thicknessMm:2},{id:'c',role:'finish',material:'Плитка',thicknessMm:10}],6);
function App(){const [mode,setMode]=useState('finish'),[layerId,setLayer]=useState('');window.ribbonProbe=()=>({mode,layerId});return <div style={{position:'relative',height:'100vh',width:'100%',background:'#ddd5c8'}}><FloorLayerRibbon roomName="Санузел" section={section} mode={mode} layerId={layerId} onMode={m=>{setMode(m);setLayer(m==='stages'?'a':'');}} onLayer={setLayer}/></div>;}createRoot(document.getElementById('root')).render(<App/>);
