import React from 'react';
import {createRoot} from 'react-dom/client';
import VisionWorkspace from '../src/components/vision/VisionWorkspace.jsx';
import {createWorkspace,restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {createFloorPourBenchmark} from '../src/components/vision/floorPourBenchmark.js';
import {calculateTileLayout,calculateShowerTray} from '../src/components/vision/tileSystem.js';
import {projectSurfaceOverview} from '../src/components/vision/projectSurfaceOverview.js';
import '../src/index.css';
import '../src/pages/vision/VisionPage.css';
if(!window.__VISION_ISOLATED_QA__)throw Error('Ephemeral QA profile required');
if(!localStorage.getItem(STORAGE_KEY)){
 const w=createWorkspace(),p=createFloorPourBenchmark();
 p.finishes.tileLayouts=[calculateTileLayout({id:'legacy-tile',name:'Старая прикидка',tileWidthMm:600,tileHeightMm:600,areaWidthM:2,areaHeightM:2,mode:'jointed',jointMm:2,svpPerJoint:4,wastePercent:10})];
 p.finishes.showerZones=[calculateShowerTray({id:'legacy-shower',widthM:.9,depthM:1.2,drainWidthMm:700,drainDepthMm:70,stepHeightMm:80,slopePercent:2})];
 w.projects.qa=p;w.activePlanId='qa';localStorage.setItem(STORAGE_KEY,JSON.stringify(restoreWorkspace(JSON.stringify(w))));
}
window.guidanceSaved=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
window.guidanceSummary=()=>{const w=window.guidanceSaved();return projectSurfaceOverview(w.projects[w.activePlanId]);};
createRoot(document.getElementById('root')).render(<VisionWorkspace/>);
