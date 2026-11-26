// Synthetic, isolated model. These values are test data, not a design system.
import {createWorkspace,createEmptyProject} from '../src/components/vision/workspaceModel.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {reconcileRoomRegistry} from '../src/components/vision/roomIdentity.js';
import {setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import {createEquipment} from '../src/components/vision/equipmentModel.js';
import {createServiceRoute} from '../src/components/vision/servicesModel.js';
import {showerSection} from '../src/components/vision/showerAssembly.js';
import {floorDoorways,jointSignature} from '../src/components/vision/floorDoorways.js';
import {floorJointLevelSignature} from '../src/components/vision/floorElevation.js';
import {defaultFinishes} from '../src/components/vision/projectWorkflow.js';

export function floorElevationFixture(){
 const workspace=createEmptyProject(createWorkspace(),{name:'QA отметок · не строительный проект',width:6,depth:4,height:3});
 let project=workspace.projects[workspace.activePlanId];
 project.geometry.walls.push({id:'qa-split',x1:3,z1:0,x2:3,z2:4,thickness:.2,material:'gkl',type:'partition'});
 project.geometry.openings.push({id:'qa-door',wallId:'qa-split',type:'door',position:1,width:1,height:2.1,sillHeight:0});
 project.roomRegistry=reconcileRoomRegistry(project.geometry,project.roomRegistry).registry;
 const rooms=floorSurfaces(project).sort((a,b)=>Math.min(...a.contour.map(p=>p.x))-Math.min(...b.contour.map(p=>p.x)));
 for(const [i,room] of rooms.entries())project=setFloorConstruction(project,room.surfaceId,{reference:'finished-floor',note:'Только QA',layers:[{id:`screed-${i}`,role:'screed',material:'Стяжка QA',thicknessMm:60},{id:`finish-${i}`,role:'finish',material:'Покрытие QA',thicknessMm:10}]});
 project=createEquipment(project,'sofa',[1.5,0,3],'qa-sofa');
 project.devices=[{id:'qa-socket',type:'socket',name:'Розетка QA',point:[.15,.3,1],rotation:0}];
 const shower={id:'qa-shower',surfaceId:rooms[0].surfaceId,name:'Душевая QA',x:.5,z:.5,widthM:1,depthM:1,slopePercent:2,baseMm:20,screedMm:40,waterproofMm:2,adhesiveMm:5,tileMm:10,drainDepthMm:50,routeId:'qa-drain',source:'Только тест'};
 const outlet=showerSection(shower).outlet;
 // Sloped segment authored explicitly; the sketch router must not flatten it.
 project=createServiceRoute(project,'pipe-sewer',[outlet,[outlet[0]+.5,outlet[1]-.03,outlet[2]]],'qa-drain');
 project.routes=project.routes.map(r=>r.id==='qa-drain'?{...r,points:[outlet,[outlet[0]+.5,outlet[1]-.03,outlet[2]]]}:r);
 const joint=floorDoorways({...project.geometry,floorSurfaces:rooms})[0];
 project.finishes={...defaultFinishes(),showerAssemblies:[shower],floorJoints:[{openingId:joint.openingId,solution:'profile',signature:jointSignature(joint),levelSignature:floorJointLevelSignature(joint,project.surfaceFinishes),widthMm:20,heightMm:2,color:'#aa9988',product:'QA только геометрия',source:'Не инструкция монтажа'}]};
 workspace.projects[workspace.activePlanId]=project;
 return {workspace,project,rooms,joint,shower};
}
