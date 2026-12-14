import {createVisionShowroom} from './visionShowroom.js';
import {floorSurfaces} from './surfaceCommands.js';
import {FLOOR_PRODUCTS} from './floorProducts.js';
import {previewFloorPour,applyFloorPour} from './floorPour.js';
import {setFloorConstruction} from './floorConstruction.js';
import {validateShowerAssemblies} from './showerAssembly.js';
import {createServiceRoute,editServiceRoute} from './servicesModel.js';
import {previewFloorRouteBinding,applyFloorRouteBinding} from './floorRouteBinding.js';
import {wallFinishFaces} from './wallFinishFaces.js';
import {setInstallationSection} from './routeInstallation.js';
import {previewWallRouteBinding,applyWallRouteBinding} from './wallRouteBinding.js';

// New independent copy only. Geometry of existing saved showrooms is untouched.
export function createFloorPourBenchmark(){
  let p=createVisionShowroom();p.name='VISION Showroom · полы и общая заливка';
  const rooms=floorSurfaces(p),wet=r=>/санузел/i.test(r.name);
  p.finishes={...p.finishes,showerAssemblies:[]};
  const proposal=previewFloorPour(p,{surfaceIds:rooms.map(r=>r.surfaceId),baseMm:-75,baseSource:'Учебная отметка бенча −75 мм; не натурный обмер и не толщина перекрытия.',roughTopMm:-15,product:FLOOR_PRODUCTS[0],reservePercent:5,exceptions:{}});
  p=applyFloorPour(p,proposal);
  for(const room of rooms){
    const f=p.surfaceFinishes.find(f=>f.surfaceId===room.surfaceId),layer=(role,t,material)=>({id:`bench:${room.id}:${role}`,role,thicknessMm:t,material,densityKgM3:null,source:'Учебный состав бенча: изделие и технология финишных слоёв не подобраны.'});
    const upper=wet(room)?[layer('waterproofing',2,'Гидроизоляция · проектный слой'),layer('adhesive',3,'Клей · проектный слой'),layer('finish',10,'Керамогранит · проектный слой')]:[layer('underlay',3,'Подложка · проектный слой'),layer('finish',12,'Инженерная доска · проектный слой')];
    p=setFloorConstruction(p,room.surfaceId,{...f.construction,layers:[...f.construction.layers,...upper],note:'Учебный проект: общий горизонт −15 мм, чистый пол 0 мм. Расход выбранной смеси из документации производителя; остальные материалы и нагрузка требуют подбора. Это не монтажный эталон.'});
    p.surfaceFinishes=p.surfaceFinishes.map(f=>f.surfaceId===room.surfaceId?{...f,covering:wet(room)?'tile':'board',wet:wet(room)}:f);
  }
  const room=rooms.find(r=>r.name==='Постирочная / гостевой санузел');
  if(room)p.finishes.showerAssemblies=validateShowerAssemblies([{id:'pour-bench-shower',surfaceId:room.surfaceId,name:'Душевая · локальное исключение общей заливки',floorPlacement:'replace-room-floor',x:16.3,z:.2,widthM:1.2,depthM:1.2,slopePercent:2,baseMm:0,screedMm:36,waterproofMm:2,adhesiveMm:3,tileMm:10,drainDepthMm:40,routeId:'',source:'Учебная геометрия: высокий край 0 мм, трап −24 мм. Локальный раствор, узел гидроизоляции и подключение к стояку не подобраны. Самонивелирующаяся смесь общей заливки не назначена наклонной зоне.'}]);
  // One explicitly labelled local teaching segment, not a connected heating
  // design. It demonstrates a real negative-Y axis and the saved layer host.
  const kitchen=rooms.find(r=>r.name==='Кухня-гостиная');
  if(kitchen){
    const id='pour-bench-heating-embedded';
    p=createServiceRoute(p,'pipe-heating',[[1,-.045,3],[3,-.045,3]],id);
    p=editServiceRoute(p,id,{name:'Учебный участок отопления · в стяжке',diameterMm:16,installation:'В конструкции пола',source:'Учебный свободный конец',destination:'Учебный свободный конец',material:'Условная труба 16 мм; изделие не подобрано'});
    const construction=p.surfaceFinishes.find(f=>f.surfaceId===kitchen.surfaceId).construction;
    const binding=previewFloorRouteBinding(p,id,0,{surfaceId:kitchen.surfaceId,layerId:construction.layers.find(l=>l.role==='screed').id,outerDiameterMm:20,clearanceMm:5,source:'Учебный габарит 20 мм с резервом 5 мм, не норматив. Свободный участок, не подключён к приборам.'});
    if(!binding.canApply)throw Error(`Учебный участок пола не прошёл геометрию: ${[...binding.errors,...binding.unknown].join(' ')}`);
    p=applyFloorRouteBinding(p,binding);
    // This independent teaching copy explicitly assumes a solid block wall.
    // It is not a retrofit of any already saved showroom or a certified design.
    const wall=p.geometry.walls.find(w=>w.id==='b86-out-south');
    wall.material='block';
    const face=wallFinishFaces({...p.geometry,floorSurfaces:rooms},wall).find(f=>f.roomId===kitchen.id);
    if(face){
      const preparation={material:'Учебная штукатурка · изделие не подобрано',source:'Эскиз бенча: 30 мм и условный расход 8 кг/м² при 10 мм, не данные производителя.',layers:1,thicknessMm:30,kgM2At10Mm:8,bagKg:30,wastePct:0,chaseFillLitres:0,fillMode:'routes'};
      p.finishes={...p.finishes,wallAssignments:[...p.finishes.wallAssignments,{faceId:face.id,wallId:wall.id,roomId:face.roomId,side:face.side,from:face.from,to:face.to,inheritFinish:true,finishType:'paint',material:p.finishes.wall.material,color:p.finishes.wall.color,heightM:3,fullHeight:true,tileWidthMm:600,tileHeightMm:300,jointMm:2,rollWidthM:.53,rollLengthM:10.05,repeatMm:0,matchType:'free',batch:'',preparation}]};
      const wallId='pour-bench-wall-embedded',normal=face.side*(wall.thickness/2+.015);
      p=createServiceRoute(p,'pipe-heating',[[1,.3,normal],[3,.3,normal]],wallId);
      p=editServiceRoute(p,wallId,{name:'Учебный участок · в штукатурке стены',diameterMm:6,source:'Учебный свободный конец',destination:'Учебный свободный конец',material:'Условная труба: изделие не подобрано'});
      const route=p.routes.find(r=>r.id===wallId);
      p=editServiceRoute(p,wallId,{installationSections:setInstallationSection(route,0,{method:'chase',faceId:face.id,hostLayer:'plaster',widthMm:30,chaseDepthMm:30,occupiedAreaMm2:80,depthMm:15,note:'Учебное размещение: не подключено к приборам, не монтажное решение.'})});
      const result=previewWallRouteBinding(p,wallId,0,{outerDiameterMm:10,clearanceMm:2,source:'Учебный габарит 10 мм и резерв 2 мм, не норматив. Проверяется только прямой участок.'});
      if(!result.canApply)throw Error(`Учебный участок стены не прошёл геометрию: ${[...result.errors,...result.unknown].join(' ')}`);
      p=applyWallRouteBinding(p,result);
    }
  }
  return p;
}
export function addFloorPourBenchmark(workspace,max=20){
  if(Object.keys(workspace.projects).length>=max)throw Error('Библиотека заполнена. Для нового бенча нужно свободное место.');
  let id='floor-pour-'+Date.now();while(workspace.projects[id])id+='-copy';
  return {...workspace,activePlanId:id,projects:{...workspace.projects,[id]:createFloorPourBenchmark()}};
}
