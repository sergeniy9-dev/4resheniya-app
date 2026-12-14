import { checkedGeometry } from './planGeometry.js';
import { createRoomRegistry, renameRoom } from './roomIdentity.js';
import { floorSurfaces } from './surfaceCommands.js';
import { validateWallConstruction } from './wallConstruction.js';
import { wallFinishFaces } from './wallFinishFaces.js';
import { createEmptyProject } from './workspaceModel.js';
import { pointInPolygon } from './polygonGeometry.js';
import { setFloorConstruction } from './floorConstruction.js';
import { defaultFinishes } from './projectWorkflow.js';
import { showerSection, validateShowerAssemblies } from './showerAssembly.js';
import { newCeiling, newCeilingMount, replaceCeilingContour, validateCeilings } from './ceilingSystem.js';
import { createServiceRoute, editServiceRoute } from './servicesModel.js';

export const WALL_LAYERS_BENCHMARK_ID = 'vision-wall-layers';
export const WALL_LAYERS_EXAMPLES = [
  {id:'w1',label:'Стена из блока'},
  {id:'layer-bench-partition',label:'Каркасная перегородка'},
];
export const CEILING_EXAMPLE_ID = 'layers-ceiling';
const source = 'Учебный состав общего бенча';

export function layerBenchmarkRoom(project, wet = false) {
  return floorSurfaces(project).find(room=>pointInPolygon({x:wet?5:1,z:1},room.contour));
}

function completeExamples(saved) {
  const dry = layerBenchmarkRoom(saved), wet = layerBenchmarkRoom(saved,true);
  if (!dry || !wet || dry.id===wet.id) return saved;
  let project = saved;
  for (const room of [dry,wet]) {
    if(project.surfaceFinishes?.some(item=>item.surfaceId===room.surfaceId)) continue;
    const isWet = room===wet;
    const layers = (isWet ? [
      ['screed','Стяжка',60],['waterproofing','Гидроизоляция',2],['adhesive','Клей',3],['finish','Керамогранит',10],
    ] : [
      ['screed','Стяжка',60],['underlay','Подложка',3],['finish','Инженерная доска',12],
    ]).map(([role,material,thicknessMm])=>({id:`layers-${role}`,role,material,thicknessMm,source}));
    project=setFloorConstruction(project,room.surfaceId,{reference:'finished-floor',note:source,layers,
      datum:{mode:'base-fixed',baseMm:-75,source}});
    project={...project,surfaceFinishes:project.surfaceFinishes.map(item=>item.surfaceId===room.surfaceId?
      {...item,covering:isWet?'tile':'board',wet:isWet}:item)};
    const showerFits = [{x:4.05,z:.55},{x:5.25,z:.55},{x:4.05,z:1.75},{x:5.25,z:1.75}]
      .every(point=>pointInPolygon(point,room.contour));
    if(isWet && showerFits && !(project.finishes?.showerAssemblies||[]).some(item=>item.surfaceId===room.surfaceId)){
      const shower={id:'layers-shower',surfaceId:room.surfaceId,name:'Душевая · участок общего пола',
        floorPlacement:'replace-room-floor',x:4.05,z:.55,widthM:1.2,depthM:1.2,slopePercent:2,
        baseMm:0,screedMm:36,waterproofMm:2,adhesiveMm:3,tileMm:10,drainDepthMm:40,routeId:'layers-sewer',source};
      const [start]=validateShowerAssemblies([shower]);
      const outlet=showerSection(start,-75).outlet;
      if(!project.routes.some(route=>route.id===shower.routeId)) {
        project=createServiceRoute(project,'pipe-sewer',[outlet,[outlet[0]+1,outlet[1]-.02,outlet[2]]],shower.routeId);
        project=editServiceRoute(project,shower.routeId,{name:'Подводка трапа · учебный участок',diameterMm:50,
          source:'Трап душевой',destination:'Свободный контрольный конец'});
      }
      const finishes=project.finishes||defaultFinishes();
      project={...project,finishes:{...finishes,showerAssemblies:[...(finishes.showerAssemblies||[]),start]}};
    }
  }
  if(!project.ceilings.length) {
    const center={x:1.7,z:2.5};
    const ceiling=replaceCeilingContour({...newCeiling(CEILING_EXAMPLE_ID),name:'Потолок ГКЛ · над сухой комнатой',
      bottom:project.geometry.height-.18,mainStepMm:500,crossStepMm:500,hangerStepMm:900,edgeMm:120,
      profile:'Профиль 27 мм',hanger:'Подвес',base:'Перекрытие',source,
      mounts:pointInPolygon(center,dry.contour)?[{...newCeilingMount('layers-light'),...center,name:'Место светильника',openingMm:68,source}]:[],
    },dry.contour.map((point,index)=>({...point,id:`layers-ceiling-v${index}`})));
    project={...project,ceilings:validateCeilings([ceiling])};
  }
  return project;
}

export function wallLayersExampleSelection(project, wallId) {
  const wall = project.geometry.walls.find(item=>item.id===wallId);
  if (!wall?.construction && !wall?.frameAssembly) return null;
  const plan = {...project.geometry,floorSurfaces:floorSurfaces(project)};
  const face = wallFinishFaces(plan,wall)[0];
  return {type:'wall',id:wall.id,faceId:face?.id,roomId:face?.roomId,inspectLayers:true};
}

export function addWallLayersBenchmark(workspace) {
  if (workspace.projects[WALL_LAYERS_BENCHMARK_ID]) {
    const saved = workspace.projects[WALL_LAYERS_BENCHMARK_ID];
    const incomplete = !saved.surfaceFinishes?.length && !saved.ceilings.length;
    return {...workspace,activePlanId:WALL_LAYERS_BENCHMARK_ID,projects:incomplete?
      {...workspace.projects,[WALL_LAYERS_BENCHMARK_ID]:completeExamples(saved)}:workspace.projects};
  }
  const seed = createEmptyProject(workspace,{name:'VISION · Конструкции по слоям',width:8,depth:5,height:2.75});
  const project = seed.projects[seed.activePlanId];
  const [block, partition] = WALL_LAYERS_EXAMPLES;
  const layers = [
    ['plaster-out','preparation','Штукатурка · наружная сторона',15],
    ['blocks','other','Кладка из блока',100],
    ['plaster-in','preparation','Штукатурка · со стороны комнаты',10],
  ].map(([id,role,material,thicknessMm])=>({
    id,role,material,thicknessMm,densityKgM3:null,source:'Учебный состав для осмотра слоёв',
  }));
  const thickness = .125;
  project.geometry = checkedGeometry({
    ...project.geometry,
    walls:[
      ...project.geometry.walls.map(wall=>wall.id===block.id?{
        ...wall,material:'block',thickness,construction:validateWallConstruction({reference:'wall-axis',layers},thickness),
      }:wall),
      {id:partition.id,x1:3.4,z1:0,x2:3.4,z2:5,thickness:.1,material:'gkl',type:'partition',
        frameAssembly:{system:'c111-layout-v1',profileMm:75,sheetHeightMm:3000,
          insulation:{material:'Минеральная вата',thicknessMm:50,densityKgM3:35,source:'Учебное заполнение для осмотра слоёв'}}},
    ],
    openings:[
      {id:'layers-window',wallId:block.id,type:'window',position:1.2,width:1.25,height:1.2,sillHeight:.85},
    ],
  });
  project.roomRegistry = createRoomRegistry(project.geometry);
  for(const [wet,name] of [[false,'Жилая комната'],[true,'Санузел']]) {
    const room = layerBenchmarkRoom(project,wet);
    if(room) project.roomRegistry = renameRoom(project.geometry,project.roomRegistry,room.id,name);
  }
  return {...workspace,version:seed.version,activePlanId:WALL_LAYERS_BENCHMARK_ID,
    projects:{...workspace.projects,[WALL_LAYERS_BENCHMARK_ID]:completeExamples(project)}};
}
