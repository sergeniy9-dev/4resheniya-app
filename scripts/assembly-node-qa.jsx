import React from 'react';
import {createRoot} from 'react-dom/client';
import AssemblyNodePreview from '../src/components/vision/AssemblyNodePreview.jsx';
const wall={id:'qa',x1:0,z1:0,x2:0,z2:3,thickness:.1,type:'partition',material:'gkl',frameAssembly:{system:'c111-layout-v1',profileMm:75,sheetHeightMm:3000,insulation:{material:'QA wool',source:'QA',thicknessMm:50,densityKgM3:40}}};
const plan={height:3,walls:[wall],openings:[],floorSurfaces:[{id:'room',surfaceId:'floor',name:'Помещение QA'}],surfaceFinishes:[{surfaceId:'floor',construction:{reference:'finished-floor',note:'QA',layers:[{id:'screed',role:'screed',material:'QA screed',thicknessMm:60,densityKgM3:2000},{id:'finish',role:'finish',material:'QA finish',thicknessMm:10}]}}]};
const devices=[{id:'socket',type:'socket',name:'QA socket',point:[.06,.3,1.5],rotation:Math.PI/2,mountingBox:{boxDiameterMm:68,boxDepthMm:45}}];
createRoot(document.getElementById('root')).render(<AssemblyNodePreview plan={plan} wall={wall} devices={devices} routes={[{id:'cable',sourceId:'panel',destinationId:'socket',points:[[.04,2.5,1.5],[.04,.3,1.5],[.06,.3,1.5]]}]} roomId="room"/>);
