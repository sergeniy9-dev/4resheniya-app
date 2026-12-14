import {createWorkspace,createEmptyProject} from '../src/components/vision/workspaceModel.js';
import {createEquipment,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {createServiceRoute,editServiceRoute} from '../src/components/vision/servicesModel.js';
import {setWaterInlet} from '../src/components/vision/waterNetwork.js';
import {assembleWaterProtection} from '../src/components/vision/waterProtectionModel.js';
import {orthogonalRoutePoints} from '../src/components/vision/orthogonalRoutes.js';
export function waterFixture(){
 const w=createEmptyProject(createWorkspace(),{name:'QA связей · не монтажный проект',width:10,depth:8,height:3});let p=w.projects[w.activePlanId];
 for(const [id,type,position] of [['cold','water-inlet-cws',[1,0,1]],['hot','water-inlet-hws',[1,0,2]],['cv','shutoff-cws',[3,.2,1]],['hv','shutoff-hws',[3,.2,2]],['man','water-manifold',[5,.3,1.5]],['sink','sink',[7,0,2.5]],['basin','basin',[7,0,4.5]],['stack','sewer-riser',[8.5,0,6]],['ctl','leak-controller',[4,1,4]],['sensor','leak-sensor',[2,0,4]]])p=createEquipment(p,type,position,id);
 const port=(id,portId)=>equipmentPorts(p.equipment.find(e=>e.id===id)).find(q=>q.id===portId);
 const link=(id,kind,a,b)=>{const src=port(...a),dst=port(...b);p=createServiceRoute(p,kind,orthogonalRoutePoints([src.point,[dst.point[0],src.point[1],src.point[2]],[dst.point[0],dst.point[1],src.point[2]],dst.point]),id);};
 link('ci','pipe-cws',['cold','out'],['cv','in']);link('cm','pipe-cws',['cv','out'],['man','cws-in']);
 link('hi','pipe-hws',['hot','out'],['hv','in']);link('hm','pipe-hws',['hv','out'],['man','hws-in']);
 link('cs','pipe-cws',['man','cws-1'],['sink','cws']);link('cb','pipe-cws',['man','cws-2'],['basin','cws']);link('hs','pipe-hws',['man','hws-1'],['sink','hws']);
 link('waste','pipe-sewer',['sink','sewer'],['stack','branch']);p=editServiceRoute(p,'waste',{purpose:'wastewater'});
 p=createServiceRoute(p,'pipe-cws',[[1,.5,6],[2,.5,6]],'lab');
 p=setWaterInlet(p,'cold',{pressureBar:3,source:'Условное значение QA, не инструкция'});p=setWaterInlet(p,'hot',{pressureBar:2,source:'Условное значение QA, не инструкция'});
 p=assembleWaterProtection(p);w.projects[w.activePlanId]=p;return w;
}
export function openingFixture(){
 const w=createEmptyProject(createWorkspace(),{name:'QA проёмов',width:10,depth:8,height:3}),p=w.projects[w.activePlanId],g=p.geometry;
 const old=g.walls[0];
 g.walls=[{...old,id:'a',x1:0,z1:0,x2:5,z2:0},{...old,id:'b',x1:10,z1:0,x2:5,z2:0},...g.walls.slice(1)];
 g.openings=[{id:'da',wallId:'a',type:'door',position:2,width:1,height:2.1,sillHeight:0},{id:'db',wallId:'b',type:'door',position:3,width:1,height:2.1,sillHeight:0}];
 p.roomRegistry=[];return w;
}
