import { createFloorPourBenchmark } from './floorPourBenchmark.js';
import { checkedGeometry, openingWallObstructions } from './planGeometry.js';
import { identifyRooms, renameRoom } from './roomIdentity.js';
import { pointInPolygon } from './polygonGeometry.js';
import { applySurfaceCommand, floorSurfaces } from './surfaceCommands.js';
import { setFloorConstruction } from './floorConstruction.js';
import { validateWallConstruction } from './wallConstruction.js';
import { addDevice, configureSwitch, createElectricalRoute, editElectricalRoute, toggleSwitch } from './electricalModel.js';
import { createElectricalCircuit } from './electricalCircuitModel.js';
import { mountDeviceOnWall } from './deviceWallMount.js';
import { createEquipment, editEquipment, equipmentDimensions, equipmentPorts } from './equipmentModel.js';
import { cabinetEnvelope } from './cabinetGeometry.js';
import { createServiceRoute, editServiceRoute } from './servicesModel.js';
import { newCeiling, replaceCeilingContour, validateCeilings } from './ceilingSystem.js';
import { setWaterInlet } from './waterNetwork.js';
import { wallFinishFaces } from './wallFinishFaces.js';
import { applyWallMaterial } from './wallMaterialApplication.js';
import { WALL_MATERIAL_SAMPLES } from './wallMaterialLibrary.js';
import { MAX_PROJECTS, WORKSPACE_VERSION } from './workspaceModel.js';
import { INSPECTION_FRIDGE_ID } from './walkInspection.js';
import {EXHIBITION_WATER_BACK, EXHIBITION_WATER_MANIFOLD, installExhibitionWaterStand} from './visionWaterStand.js';
import {addExhibitionBathroomDrain,upgradeExhibitionBathroom} from './exhibitionBathroom.js';

export const EXHIBITION_ID = 'vision-exhibition';
export const EXHIBITION_STOPS = [
  { id: 'hall', label: 'Инженерный зал', anchor: { x: 9.5, z: 14 }, from: { x:9.4,z:9.9 }, aim: [9.65,1.2,16.65] },
  { id: 'apartment', label: 'Готовая квартира', anchor: { x: 5, z: 3.5 }, from: { x:1.15,z:3.73 }, aim: [7.95,1.3,1.6] },
];
const source = 'Исходные данные выставочного стенда';
const installation = 'Открыто на выставочном стенде';
const roomAt = (rooms, anchor) => rooms.find(room => pointInPolygon(anchor, room.contour, { includeBoundary: false }));

const frameSample={
  id:'exhibit-gkl-sample',x1:3,z1:14.75,x2:5.85,z2:14.75,
  thickness:.10,material:'gkl',type:'partition',
  frameAssembly:{
    system:'c111-layout-v1',profileMm:75,sheetHeightMm:3000,
    insulation:{material:'Минеральная вата',thicknessMm:50,densityKgM3:35,source},
  },
};

function withFrameSample(project){
  const {walls,openings}=project.geometry;
  const existing=walls.find(wall=>wall.id===frameSample.id);
  if(existing&&(existing.x1!==frameSample.x1||existing.x2!==frameSample.x2||existing.z1!==12.25||existing.z2!==12.25))return project;
  const west=walls.find(wall=>wall.id==='exhibit-wall-2');
  if(west?.x1!==3||west.x2!==3||west.z1!==10||west.z2!==17)return project;
  const candidate=existing?{...existing,z1:frameSample.z1,z2:frameSample.z2}:frameSample;
  if(openings.some(opening=>opening.wallId===existing?.id))return project;
  const wallFacePrefix=frameSample.id+':';
  if(existing&&(project.finishes?.wallAssignments?.some(item=>item.faceId.startsWith(wallFacePrefix))||
    project.routes.some(route=>route.installationSections?.some(section=>section.faceId?.startsWith(wallFacePrefix)))))return project;

  const samples=existing?[existing,candidate]:[candidate];
  const overlapsSample=([x1,z1],[x2,z2],margin=0)=>samples.some(sample=>{
    const clearance=margin+sample.thickness/2;
    return Math.min(x1,x2)<=sample.x2+clearance&&Math.max(x1,x2)>=sample.x1-clearance&&
      Math.min(z1,z2)<=sample.z1+clearance&&Math.max(z1,z2)>=sample.z1-clearance;
  });
  if(walls.some(wall=>wall!==west&&wall!==existing&&overlapsSample([wall.x1,wall.z1],[wall.x2,wall.z2],wall.thickness/2)))return project;
  if(project.routes.some(route=>route.points.slice(1).some(([x,,z],index)=>{
    const [startX,,startZ]=route.points[index];
    return overlapsSample([startX,startZ],[x,z],(route.diameterMm||0)/2000);
  })))return project;
  if(project.devices.some(({point:[x,,z]})=>overlapsSample([x,z],[x,z],.06)))return project;
  const bodies=[...project.equipment,...project.devices.map(cabinetEnvelope).filter(Boolean)];
  if(bodies.some(item=>{
    const [width,,depth]=equipmentDimensions(item);
    const [x,,z]=item.position;
    const angle=item.rotation*Math.PI/180;
    const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const halfX=(width*c+depth*s)/2,halfZ=(width*s+depth*c)/2;
    return overlapsSample([x-halfX,z-halfZ],[x+halfX,z+halfZ]);
  }))return project;
  try{
    const nextWalls=existing?walls.map(wall=>wall===existing?candidate:wall):[...walls,candidate];
    const geometry=checkedGeometry({...project.geometry,walls:nextWalls},{baseline:project.geometry});
    if(openingWallObstructions(geometry).some(issue=>issue.wallId===candidate.id))return project;
    return {...project,geometry,roomRegistry:identifyRooms(geometry,project.roomRegistry).registry};
  }catch{return project;}
}

export function exhibitionStops(rooms) {
  return EXHIBITION_STOPS.flatMap(stop => {
    const room = roomAt(rooms, stop.anchor);
    return room ? [{ ...stop, roomId: room.id }] : [];
  });
}

function shell(project) {
  const perimeter = [[6.08,8],[6.08,10],[3,10],[3,17],[16,17],[16,10],[12.16,10],[12.16,8]];
  const walls = perimeter.slice(1).map(([x2,z2], index) => ({
    id: 'exhibit-wall-' + index, x1: perimeter[index][0], z1: perimeter[index][1], x2, z2,
    thickness: .2, material: 'block', type: 'partition',
  }));
  const wallLayers = [
    ['outer','preparation','Штукатурка',15],
    ['masonry','other','Блок',170],
    ['inner','preparation','Штукатурка',15],
  ].map(([id,role,material,thicknessMm])=>({ id:'exhibit-'+id, role,material,thicknessMm,source,densityKgM3:null }));
  walls[3].construction = validateWallConstruction({ reference: 'wall-axis', layers: wallLayers }, .2);
  const geometry = checkedGeometry({
    ...project.geometry,
    walls: [...project.geometry.walls, ...walls, frameSample],
    openings: [
      ...project.geometry.openings,
      { id:'exhibit-apartment-door', wallId:'b86-out-north', type:'door', position:8.71, width:1.4, height:2.2, sillHeight:0 },
      { id:'exhibit-west-window', wallId:walls[2].id, type:'window', position:1.15, width:2.3, height:1.4, sillHeight:.85 },
      { id:'exhibit-east-window', wallId:walls[4].id, type:'window', position:2.7, width:2.3, height:1.4, sillHeight:.85 },
    ],
  });
  const identified = identifyRooms(geometry, project.roomRegistry);
  const hall = roomAt(identified.rooms, EXHIBITION_STOPS[0].anchor);
  if (!hall) throw Error('Не замкнулся контур инженерного зала.');
  const next = { ...project, geometry, roomRegistry: renameRoom(geometry, identified.registry, hall.id, EXHIBITION_STOPS[0].label) };
  const hallSurface = floorSurfaces(next).find(room => room.id === hall.id);
  const {surfaceId}=hallSurface;
  const withFloor = setFloorConstruction(next, surfaceId, {
    reference: 'finished-floor', note:source, datum: { mode: 'base-fixed', baseMm: -75, source },
    layers: [
      ['screed','Стяжка',60], ['adhesive','Плиточный клей',5], ['finish','Керамогранит · бетон',10],
    ].map(([role,material,thicknessMm])=>({id:'exhibit-floor-'+role,role,material,thicknessMm,source,densityKgM3:null})),
  });
  const ceiling = replaceCeilingContour({ ...newCeiling('exhibit-ceiling'), name: 'Потолок инженерного зала', bottom:2.95 },
    hallSurface.contour.map((point,index)=>({...point,id:'exhibit-ceiling-'+index})));
  return applySurfaceCommand({ ...withFloor, ceilings:validateCeilings([...withFloor.ceilings,ceiling]) },
    { type:'set-floor-covering', surfaceId, covering:'tile' });
}

function electricalStands(project) {
  let next = project;
  for (const [id, type, name, point] of [
    ['panel', 'panel', 'Стенд ЭОМ · щит', [4.2,1.48,16.72]],
    ['socket', 'socket', 'Стенд ЭОМ · розетка', [5.32,.66,16.72]],
    ['switch', 'switch', 'Стенд ЭОМ · выключатель', [5.94,1.06,16.72]],
    ['light', 'light', 'Стенд ЭОМ · светильник', [6.1,2.87,15.7]],
    ['data-panel', 'data-panel', 'Стенд СКС · шкаф', [4.5,.85,16.78]],
    ['data-socket', 'data-socket', 'Стенд СКС · RJ-45', [6.1,.58,16.78]],
  ]) next = addDevice(next, mountDeviceOnWall({ id:'exhibit-'+id,type,name,point,rotation:Math.PI }, next.geometry));

  for (const [id,name,from,to,height,waypoints] of [
    ['socket','Стенд ЭОМ · розеточная группа','panel','socket',2.32,[]],
    ['switch','Стенд ЭОМ · питание выключателя','panel','switch',2.54,[]],
    ['light','Стенд ЭОМ · от выключателя к светильнику','switch','light',2.74,[{x:6.1,z:16.72}]],
    ['data','Стенд СКС · линия от шкафа до RJ-45','data-panel','data-socket',.44,[]],
  ]) {
    const routeId = 'exhibit-el-' + id;
    next = createElectricalRoute(next, 'exhibit-'+from, 'exhibit-'+to, waypoints, height, routeId);
    next = editElectricalRoute(next, routeId, { name, installation, material:id==='data'?'Витая пара':'Медный кабель', protection:'Кабельный канал' });
  }
  next = createElectricalCircuit(next, {id:'exhibit-circuit-sockets',rootRouteId:'exhibit-el-socket',name:'Стенд · розетки'});
  next = createElectricalCircuit(next, {id:'exhibit-circuit-light',rootRouteId:'exhibit-el-switch',name:'Стенд · освещение'});
  return toggleSwitch(configureSwitch(next, 'exhibit-switch', ['exhibit-light']), 'exhibit-switch');
}

function gravityPath(start, turns, outlet) {
  const path = [[start[0],start[2]], ...turns, [outlet[0],outlet[2]]];
  const points = [outlet];
  // The displayed sample uses a deliberately selected 2% fall and an initial vertical leg.
  for (let index=path.length-2;index>=0;index--) {
    const [x,z] = path[index], [nextX,nextY,nextZ] = points[0];
    points.unshift([x,nextY+.02*Math.hypot(nextX-x,nextZ-z),z]);
  }
  return [start,...points];
}

function serviceStands(project, legacyWater=false) {
  let next = project;
  for (const [id,type,position,name] of [
    ...(legacyWater?[
    ['cws-in','water-inlet-cws',[7.05,.5,16.52],'Стенд ВК · ввод ХВС'],
    ['hws-in','water-inlet-hws',[7.05,1.25,16.52],'Стенд ВК · ввод ГВС'],
    ['cws-valve','shutoff-cws',[7.62,.7,16.52],'Стенд ВК · кран ХВС'],
    ['hws-valve','shutoff-hws',[7.62,1.44,16.52],'Стенд ВК · кран ГВС'],
    ['manifold','water-manifold',[8.6,.84,16.52],'Стенд ВК · коллекторы ХВС и ГВС'],
    ]:[]),
    ['basin','basin',[9.83,0,16.19],'Стенд ВК · умывальник'],
    ['riser','sewer-riser',[10.8,0,16.55],'Стенд ВК · стояк с отводом'],
    ['radiator','radiator-wall',[11.97,.25,16.63],'Стенд ОВ · радиатор'],
    ['supply','air-terminal-supply',[13.45,2.678,14.94],'Стенд ОВ · приточная решётка'],
    ['exhaust','air-terminal-exhaust',[15.13,2.678,14.94],'Стенд ОВ · вытяжная решётка'],
    ['ac','air-conditioner',[14.36,2.29,16.58],'Стенд ОВ · внутренний блок сплита'],
    ['receiver','condensate-receiver',[14.02,.5,16.45],'Стенд ОВ · приём конденсата'],
    ['ac-riser','sewer-riser',[15.5,0,16.55],'Стенд ВК · стояк после узла приёма'],
  ]) {
    next = createEquipment(next,type,position,'exhibit-'+id);
    next = editEquipment(next,'exhibit-'+id,{name});
  }
  const port = (id, key) => equipmentPorts(next.equipment.find(item => item.id === 'exhibit-'+id))
    .find(item=>item.id===key).point;
  const add = (id,kind,name,diameterMm,points,{purpose,orthogonal=true,material,from='',to=''}={}) => {
    const routeId = 'exhibit-' + id;
    next = createServiceRoute(next,kind,points,routeId,{purpose,orthogonal});
    next = editServiceRoute(next,routeId,{name,diameterMm,installation,material,source:from,destination:to});
  };
  if(legacyWater)for (const [key,label] of [['cws','ХВС'],['hws','ГВС']]) {
    const kind = 'pipe-' + key;
    const options = {material:'Труба полимерная · стенд'};
    add(key+'-inlet',kind,label+' · от ввода к крану',20,[port(key+'-in','out'),port(key+'-valve','in')],options);
    add(key+'-valve-line',kind,label+' · кран → коллектор',20,[port(key+'-valve','out'),port('manifold',key+'-in')],options);
    const start = port('manifold',key+'-2'), end = port('basin',key), axis = key==='cws'?.34:.57;
    add(key+'-fixture',kind,label+' · коллектор → умывальник',16,[start,[start[0],axis,start[2]],[end[0],axis,start[2]],end],options);
    next = setWaterInlet(next,'exhibit-'+key+'-in',{pressureBar:3,source:'Условное давление на вводе выставочного стенда'});
  }
  const waste={purpose:'wastewater',orthogonal:false,material:'Полипропилен · стенд'};
  const basin=port('basin','sewer'), riser=port('riser','branch');
  add('wastewater','pipe-sewer','Канализация · умывальник → стояк',50,gravityPath(basin,[[basin[0],16.4],[riser[0],16.4]],riser),waste);
  const drain=port('ac','drain'), receiver=port('receiver','in');
  add('condensate','pipe-sewer','Конденсат · сплит → приёмный узел',20,
    gravityPath(drain,[[drain[0],16.34],[receiver[0],16.34]],receiver),{purpose:'condensate-gravity',orthogonal:false,material:'Дренажная трубка · стенд'});
  const receptorOut=port('receiver','out'),acRiser=port('ac-riser','branch');
  add('condensate-waste','pipe-sewer','Канализация · от приёмного узла к стояку',40,gravityPath(receptorOut,[[acRiser[0],receptorOut[2]]],acRiser),waste);

  const heat = {material:'Металлополимерная труба · стенд'};
  add('heating-supply','pipe-heating','Отопление · подача радиатора',20,[[11.44,2.52,16.44],[11.44,.48,16.44],port('radiator','heating-supply')],{...heat,from:'Граница стенда · подача'});
  add('heating-return','pipe-heating','Отопление · обратка радиатора',20,[port('radiator','heating-return'),[12.54,.21,16.54],[12.64,.21,16.44],[12.64,2.52,16.44]],{...heat,to:'Граница стенда · обратка'});

  const supply=port('supply','duct'),exhaust=port('exhaust','duct');
  add('vent-supply','vent','Воздух · приток к решётке',160,[[13.45,2.86,16.72],[13.45,2.86,14.94],supply],{purpose:'supply',material:'Круглый воздуховод · стенд',from:'Граница стенда · приток'});
  add('vent-exhaust','vent','Воздух · вытяжка от решётки',160,[exhaust,[15.13,2.86,14.94],[15.13,2.86,16.72]],{purpose:'exhaust',material:'Круглый воздуховод · стенд',to:'Граница стенда · вытяжка'});
  return legacyWater?next:installExhibitionWaterStand(next);
}

function upgradeExhibitionWaterStand(project) {
  if(project.equipment.some(item=>item.id===EXHIBITION_WATER_BACK))return project;
  const manifold=project.equipment.find(item=>item.id===EXHIBITION_WATER_MANIFOLD);
  if(manifold?.type!=='water-manifold')return project;
  const equipmentIds = new Set([EXHIBITION_WATER_MANIFOLD,'exhibit-cws-in','exhibit-hws-in','exhibit-cws-valve','exhibit-hws-valve']);
  const routeIds = new Set(['cws','hws'].flatMap(system=>['inlet','valve-line','fixture'].map(branch=>`exhibit-${system}-${branch}`)));
  if(project.routes.some(route=>!routeIds.has(route.id)&&
    [route.sourcePort,route.destinationPort].some(endpoint=>equipmentIds.has(endpoint?.equipmentId)))||
    project.devices.some(device=>equipmentIds.has(device.equipmentId)))return project;
  const allowedPorts = new Set(['cws-1','cws-2','cws-3','hws-1','hws-2']);
  if(Object.keys(project.hydraulics?.shutoffs||{}).some(key=>{
    if(!key.startsWith('['))return false;
    const [item,port]=JSON.parse(key);
    return item===EXHIBITION_WATER_MANIFOLD&&!allowedPorts.has(port);
  }))return project;
  try {
    const baseline = serviceStands(electricalStands(shell(createFloorPourBenchmark())),true);
    const same = (a,b) => {
      if(!a||!b)return false;
      const keys=new Set([...Object.keys(a),...Object.keys(b)]);
      return [...keys].every(key=>key==='roomId'||JSON.stringify(a[key])===JSON.stringify(b[key]));
    };
    if(![...equipmentIds].every(id=>same(baseline.equipment.find(item=>item.id===id),project.equipment.find(item=>item.id===id)))||
       ![...routeIds].every(id=>same(baseline.routes.find(item=>item.id===id),project.routes.find(item=>item.id===id))))return project;
    return installExhibitionWaterStand({...project,
      equipment:project.equipment.filter(item=>!equipmentIds.has(item.id)),
      routes:project.routes.filter(route=>!routeIds.has(route.id)),
    });
  } catch { return project; }
}

const kitchenSinkId = 'b86-eq-kitchen-sink';
const kitchenRiserId = 'exhibit-kitchen-riser';
const kitchenInletId = system => `exhibit-apartment-inlet-${system}`;

function connectExhibitionKitchen(project) {
  let next = project;
  const port = (id,key) => equipmentPorts(next.equipment.find(item=>item.id===id)).find(item=>item.id===key);
  const reference = port => ({equipmentId:port.equipmentId,portId:port.id});
  for (const [system,label,position,axis,lane,offset] of [
    ['cws','ХВС',[19.65,.10,2.19],-.059,.50,.075],
    ['hws','ГВС',[19.62,.12,2.78],-.030,.67,-.075],
  ]) {
    const inletId = kitchenInletId(system);
    next = createEquipment(next,`water-inlet-${system}`,position,inletId);
    next = editEquipment(next,inletId,{name:`Ввод ${label} · квартира`});
    next = setWaterInlet(next,inletId,{pressureBar:3,source:'Условное давление на вводе выставочной квартиры'});
    const inlet = port(inletId,'out');
    const valve = port(`b86-eq-valve-${system}`,'in');
    next = editServiceRoute(next,`b86-${system}-inlet-valve`,{
      points:[inlet.point,[inlet.point[0],valve.point[1],inlet.point[2]],[valve.point[0],valve.point[1],inlet.point[2]],valve.point]
        .filter((point,i,all)=>i===0||point.some((value,k)=>value!==all[i-1][k])),
      sourcePort:reference(inlet), destinationPort:reference(valve), source:`Квартирный ввод ${label}`,
    });
    const from = port('b86-eq-water-manifold',`${system}-1`);
    const sink = port(kitchenSinkId,system);
    const [x,,z] = from.point, [sinkX,,sinkZ] = sink.point;
    const laneX = x+offset;
    const points = [from.point,[x,axis,z],[laneX,axis,z],[laneX,axis,lane],[sinkX,axis,lane],[sinkX,axis,sinkZ],sink.point];
    next = editServiceRoute(next,`b86-${system}-kitchen`,{
      points,
      installation:'В конструкции пола · подъёмы в тумбе и шкафу',
      installationSections:points.slice(1).map((end,index)=>({start:points[index],end,
        method:index===0||index===points.length-2?'open':'floor',note:'Учебная трасса выставочной квартиры'})),
    });
  }

  next = createEquipment(next,'sewer-riser',[11.64,0,.38],kitchenRiserId);
  next = editEquipment(next,kitchenRiserId,{rotation:180,name:'Канализационный стояк · кухня'});
  const drain = port(kitchenSinkId,'sewer'), branch = port(kitchenRiserId,'branch');
  const [x] = drain.point, endZ = branch.point[2];
  next = editServiceRoute(next,'b86-sewer-kitchen',{
    name:'Мойка → стояк канализации',purpose:'wastewater',
    points:gravityPath(drain.point,[[x,endZ]],branch.point),
    sourcePort:reference(drain),destinationPort:reference(branch),
    source:'Выпуск кухонной мойки',destination:'Отвод кухонного стояка',
    installation:'За кухонными тумбами',
  });
  return next;
}

function upgradeExhibitionKitchen(project) {
  const newIds = [kitchenRiserId,kitchenInletId('cws'),kitchenInletId('hws')];
  if (project.equipment.some(item=>newIds.includes(item.id)) ||
    project.routes.some(route=>[route.sourcePort,route.destinationPort].some(port=>newIds.includes(port?.equipmentId)))) return project;

  // Only replace the original demo geometry. Keep any user changes to the routes and the rest of the project.
  const base = createFloorPourBenchmark();
  const ids = ['b86-cws-inlet-valve','b86-hws-inlet-valve','b86-cws-kitchen','b86-hws-kitchen','b86-sewer-kitchen'];
  const sameRoute = (before, after) => before && after &&
    ['name','kind','material','diameterMm','installation','purpose','source','destination','hiddenWorkStatus'].every(key=>
      (before[key]??'')===(after[key]??'')) &&
    ['points','sourcePort','destinationPort'].every(key=>JSON.stringify(before[key])===JSON.stringify(after[key])) &&
    !after.installationSections?.length && !after.hiddenWorkAct;
  if (!ids.every(id=>sameRoute(base.routes.find(route=>route.id===id),project.routes.find(route=>route.id===id)))) return project;
  if (![kitchenSinkId,'b86-eq-water-manifold','b86-eq-valve-cws','b86-eq-valve-hws'].every(id=>{
    const before=base.equipment.find(item=>item.id===id), after=project.equipment.find(item=>item.id===id);
    return after && JSON.stringify(equipmentPorts(before))===JSON.stringify(equipmentPorts(after));
  })) return project;
  try {return connectExhibitionKitchen(project);}
  catch {return project;}
}

function dressExhibition(project) {
  const rooms=floorSurfaces(project), stops=exhibitionStops(rooms);
  let next=project;
  for (const [wallId,stop,sampleId,color] of [
    ['exhibit-wall-3','hall','plaster-concrete','#657174'],
    ['b86-out-south','apartment','wallpaper-sand','#c4ae90'],
    ['b86-main','apartment','paint-sage','#98a088'],
  ]) {
    const wall=project.geometry.walls.find(item=>item.id===wallId);
    const roomId=stops.find(item=>item.id===stop)?.roomId;
    const faces=wallFinishFaces({...project.geometry,floorSurfaces:rooms},wall).filter(face=>face.roomId===roomId);
    const sample=WALL_MATERIAL_SAMPLES.find(item=>item.id===sampleId);
    next={...next,finishes:applyWallMaterial(next,next.finishes,faces,sample,color)};
  }
  next=createEquipment(next,'cat-floor-plant',[1.05,0,.62],'exhibit-apartment-plant');
  return createEquipment(next,'cat-floor-lamp',[2.34,0,2.07],'exhibit-apartment-lamp');
}

export function createExhibitionProject({legacyWater=false}={}) {
  const apartment = createFloorPourBenchmark();
  const project = dressExhibition(serviceStands(electricalStands(shell(apartment)),legacyWater));
  return { ...addInspectionFridge(addExhibitionBathroomDrain(connectExhibitionKitchen(project))), name: 'VISION · Выставочный зал и квартира' };
}

export function addInspectionFridge(project){
  if(project.equipment.some(item=>item.id===INSPECTION_FRIDGE_ID))return project;
  const placed=createEquipment(project,'cat-fridge',[6.52,0,.47],INSPECTION_FRIDGE_ID);
  return editEquipment(placed,INSPECTION_FRIDGE_ID,{name:'Холодильник · кухня'});
}

export function openExhibition(workspace) {
  if (Object.hasOwn(workspace.projects, EXHIBITION_ID)) {
    const before=workspace.projects[EXHIBITION_ID], after=upgradeExhibitionBathroom(upgradeExhibitionWaterStand(withFrameSample(upgradeExhibitionKitchen(before))));
    return { ...workspace, activePlanId: EXHIBITION_ID,
      projects:before===after?workspace.projects:{...workspace.projects,[EXHIBITION_ID]:after} };
  }
  if (Object.keys(workspace.projects).length >= MAX_PROJECTS) throw Error('Библиотека заполнена. Скачайте резервную копию, чтобы перенести проекты.');
  return { ...workspace, activePlanId: EXHIBITION_ID, projects: { ...workspace.projects, [EXHIBITION_ID]: createExhibitionProject() } };
}

export function createExhibitionWorkspace() {
  return openExhibition({ version:WORKSPACE_VERSION, projects:{} });
}
