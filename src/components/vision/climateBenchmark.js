import {createVisionShowroom} from './visionShowroom.js';
import {climateDraft,calculateClimate} from './climateModel.js';
import {doorPoseIssues} from './doorCommands.js';
import {floorSurfaces} from './surfaceCommands.js';
import {createEquipment,equipmentPorts} from './equipmentModel.js';
import {newVentilationBranch,ventilationDraft} from './ventilationModel.js';
import {createServiceRoute,editServiceRoute} from './servicesModel.js';
import {ceilingContour} from './ceilingSystem.js';
import {pointInPolygon} from './polygonGeometry.js';

// Separate synthetic QA project. Never applied to a saved showroom on restore.
export function createClimateBenchmark() {
 const p=createVisionShowroom();p.name='VISION Climate Lab · двери, воздух и тепло';
 // New debug copy only: choose a collision-free swing, including intermediate poses.
 for(const o of p.geometry.openings.filter(o=>o.type==='door')){
  const previous={...o};let found=false;
  for(const hingeSide of ['start','end']){for(const swingSide of [1,-1]){Object.assign(o,{hingeSide,swingSide});if(Array.from({length:91},(_,angle)=>doorPoseIssues(p,o.id,angle)).every(issues=>!issues.length)){found=true;break;}}if(found)break;}
  if(!found)Object.assign(o,previous);
 }
 const c=climateDraft(p),source='Тестовый сценарий Climate Lab, 04.10.2026. Синтетические данные для отладки; не проектные нормы.';
 c.air={densityKgM3:1.2,cpJkgK:1005,outsideC:-10,maxPressurePa:50,source};
 // Explicit room loads, prescribed conditioned supply and extraction.
 const values={
  'Кухня-гостиная':[120,40,21,62,1900],
  'Мастер-спальня':[60,0,21,42,1260],
  'Спальня':[40,0,21,30,900],
  'Кабинет':[30,0,21,18,540],
  'Коридор / гардероб':[0,0,null,12,360],
  'Санузел':[0,110,null,20,680],
  'Постирочная / гостевой санузел':[0,100,null,22,700],
 };
 // Use model identities, not room ordinals or geometry-derived normative defaults.
 const names=p.roomRegistry;
 c.rooms=c.rooms.map(r=>{const name=names.find(n=>n.id===r.roomId)?.name;const v=values[name];if(!v)throw new Error('Не найдены тестовые данные комнаты '+name);return {...r,supplyM3h:v[0],exhaustM3h:v[1],supplyC:v[2],heatLossWPerK:v[3],heatGainW:v[4],source};});
 c.doors=c.doors.map(d=>({...d,angleDeg:90,cd:.6,closedAreaM2:.008,source:source+' Cd и эффективная утечка условные; щель не подобрана по изделию.'}));
 p.climate=c;const result=calculateClimate(p);if(result.status!=='calculated')throw new Error(result.errors.join(' '));
 return p;
}
// Independent prescribed terminal-flow examples, not a complete HVAC plant.
export function createVentilationBenchmark(){
 let p=createClimateBenchmark();p.name='VISION Climate Lab · воздуховоды и двери';
 const ventilation=ventilationDraft(),source='Climate Lab: синтетический расход и коэффициенты, 04.10.2026. Короткий локальный воздуховод без установки/шахты; не монтажный проект.';
 ventilation.viscosityPaS=.000018;ventilation.source=source;
 for(const room of floorSurfaces(p)){
  const data=p.climate.rooms.find(r=>r.roomId===room.id);
  if(!data.supplyM3h&&!data.exhaustM3h)continue;
  const xs=room.contour.map(p=>p.x),zs=room.contour.map(p=>p.z),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
  for(const purpose of ['supply','exhaust']){
   const flowM3h=data[purpose==='supply'?'supplyM3h':'exhaustM3h'];if(!flowM3h)continue;
   const equipmentId=`climate-terminal-${purpose}-${room.id}`,routeId=`climate-duct-${purpose}-${room.id}`,x=cx+(data.supplyM3h&&data.exhaustM3h?(purpose==='supply'?-.45:.45):0);
   // New QA copies only: underside sits on this room's actual ceiling datum.
   const ceiling=p.ceilings.find(c=>pointInPolygon({x,z:cz},ceilingContour(c))),y=(ceiling?.bottom??2.7)-.002;
   p=createEquipment(p,'air-terminal-'+purpose,[x,y,cz],equipmentId);
   const item=p.equipment.find(e=>e.id===equipmentId),port=equipmentPorts(item)[0];
   const diameterMm=flowM3h<=40?125:200,ductY=(ceiling?.bottom??2.7)+.05+diameterMm/2000+.025;
   const localPath=[[x-.9,ductY,cz-.35],[x,ductY,cz-.35],[x,ductY,cz],port.point];
   const points=purpose==='supply'?localPath:[...localPath].reverse();
   p=createServiceRoute(p,'vent',points,routeId,{purpose});
   p=editServiceRoute(p,routeId,{name:(purpose==='supply'?'Приток':'Вытяжка')+' · '+room.name,diameterMm,material:'QA: круглый воздуховод',installation:'По потолку'});
   ventilation.branches.push({...newVentilationBranch(p,routeId),diameterIsInternal:true,flowM3h,supplyC:purpose==='supply'?data.supplyC:null,roughnessMm:.09,lossK:1.8,source});
  }
  data.airflowMode='routes';
 }
 p.climate.ventilation=ventilation;const r=calculateClimate(p);if(r.status!=='calculated')throw Error(r.errors.join(' '));return p;
}
export function addClimateBenchmark(workspace,maxProjects=20) {
 if(Object.keys(workspace.projects).length>=maxProjects)throw new Error('В библиотеке нет места для нового климат-бенча.');
 const base='climate-lab-'+Date.now();let id=base,index=1;while(Object.hasOwn(workspace.projects,id))id=base+'-'+index++;
 return {...workspace,activePlanId:id,projects:{...workspace.projects,[id]:createVentilationBenchmark()}};
}
