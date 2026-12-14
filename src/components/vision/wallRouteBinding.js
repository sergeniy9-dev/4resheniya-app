import {floorSurfaces} from './surfaceCommands.js';
import {wallFinishFaces} from './wallFinishFaces.js';
import {wallFaceLevels} from './wallFinishElevation.js';
import {wallConstructionSection} from './wallConstruction.js';
import {installationSectionIndex,validateInstallationSections} from './routeInstallation.js';
import {validateWallRouteBinding} from './wallRouteBindingData.js';

const EPS=1e-7;
export const WALL_BINDING_LIMITS='Проверен прямой круглый габарит с резервом в описанной борозде, не разрешение штробления. Штукатурка представлена равномерным средним слоем. Крепления, коробки, фитинги, соседние трассы, несущая способность и нормы не проверены. Объёмы и занятое сечение не меняются автоматически.';
export function wallBindingContext(project,route,section) {
  const plan={...project.geometry,floorSurfaces:floorSurfaces(project)};
  const wall=plan.walls.find(w=>wallFinishFaces(plan,w).some(f=>f.id===section?.faceId));
  const face=wall&&wallFinishFaces(plan,wall).find(f=>f.id===section?.faceId);
  if(!face)return {rows:[],message:'Нужна актуальная грань комнаты в описании штробы.'};
  const levels=wallFaceLevels(project,face),preparation=project.finishes?.wallAssignments?.find(a=>a.faceId===face.id)?.preparation;
  const thicknessMm=preparation?.thicknessMm*(preparation?.layers??1),half=wall.thickness*500;
  const rows=wall.construction?wallConstructionSection(wall,wall.height??plan.height,plan.openings).rows.map(r=>({...r,bottomMm:Math.min(-face.side*r.bottomMm,-face.side*r.topMm),topMm:Math.max(-face.side*r.bottomMm,-face.side*r.topMm)})).sort((a,b)=>a.bottomMm-b.bottomMm):[{id:'substrate',role:'other',material:'Основание стены · состав не описан',bottomMm:-half,topMm:half,thicknessMm:half*2}];
  if(thicknessMm>0)rows.push({id:'plaster',role:'plaster',material:preparation.material,thicknessMm,bottomMm:half,topMm:half+thicknessMm});
  const plaster=section.hostLayer==='plaster';
  const host={bottomMm:plaster?half:0,topMm:plaster?half+thicknessMm:half};
  const openings=plan.openings.filter(o=>o.wallId===wall.id);
  const hostSignature=JSON.stringify({wall,face:{id:face.id,side:face.side,from:face.from,to:face.to},levels,openings,preparation:preparation?{material:preparation.material,thicknessMm:preparation.thicknessMm,layers:preparation.layers??1,source:preparation.source}:null,diameterMm:route.diameterMm??null,kind:route.kind,purpose:route.purpose??null,mount:{method:section.method,faceId:section.faceId,hostLayer:section.hostLayer??'substrate',widthMm:section.widthMm,chaseDepthMm:section.chaseDepthMm}});
  return {wall,face,levels,rows,host,openings,hostSignature,plaster,preparation};
}
export function wallLocalPoint(wall,side,p) {
  const dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,len=Math.hypot(dx,dz);
  return {u:((p[0]-wall.x1)*dx+(p[2]-wall.z1)*dz)/len,y:p[1],normalMm:(dx*(p[2]-wall.z1)-dz*(p[0]-wall.x1))/len*side*1000};
}
export function previewWallRouteBinding(project,routeId,index,options={}) {
  const route=project.routes.find(r=>r.id===routeId),errors=[],unknown=[];
  const section=route?.installationSections?.find(s=>installationSectionIndex(route,s)===index);
  if(!route||!Number.isInteger(index)||!route.points[index+1]||section?.method!=='chase')return {routeId,index,status:'incomplete',canApply:false,errors,unknown:['Сначала сохраните описание выбранного участка: «Штроба», грань, ширину и глубину борозды.']};
  const start=[...route.points[index]],end=[...route.points[index+1]],context=wallBindingContext(project,route,section);
  const {wall,face,levels,host,hostSignature}=context;
  if(context.message)unknown.push(context.message);
  const known=Number.isFinite(options.outerDiameterMm)&&options.outerDiameterMm>0&&options.outerDiameterMm<=2000&&Number.isFinite(options.clearanceMm)&&options.clearanceMm>=0&&options.clearanceMm<=1000;
  if(!known)unknown.push('Укажите наружный габарит с защитой и резерв на сторону. Диаметр трассы не подставляется как наружный.');
  if(typeof options.source!=='string'||!options.source.trim()||options.source.length>500)unknown.push('Укажите изделие/документ либо явно эскизное допущение.');
  if(!(section.widthMm>0&&section.chaseDepthMm>0))unknown.push('Нужны сохранённые ширина и глубина борозды.');
  if(context.plaster&&!Number.isFinite(host?.topMm))unknown.push('Для этой грани не задан штукатурный слой.');
  // Solid rectangular layers do not describe hollow partitions, studs or voids.
  if(wall?.frameAssembly||wall?.material==='gkl')unknown.push('Полость и стойки каркасной перегородки этим способом не проверяются. Нужен отдельный монтажный узел.');
  let coords,radiusM,innerMm,outerMm,innerGapMm,outerGapMm,widthGapMm,groove;
  if(wall&&face){
    coords=[start,end].map(p=>wallLocalPoint(wall,face.side,p));
    if(Math.hypot(...end.map((v,i)=>v-start[i]))<EPS)errors.push('Нулевой участок нельзя привязать.');
    if(Math.abs(coords[0].normalMm-coords[1].normalMm)>.001)errors.push('Ось меняет глубину в стене: нужна отдельная проходка или несколько участков.');
    const vertical=Math.abs(coords[0].u-coords[1].u)<=.001;
    const pitched=!vertical&&Math.abs(coords[0].y-coords[1].y)>.001;
    const gravity=route.kind==='pipe-sewer'&&route.purpose!=='condensate-pumped';
    if(pitched&&!gravity)errors.push('Диагональная борозда этим способом не проверяется.');
    const halfWidth=section.widthMm/2000;
    // Use a conservative rectangular cut around the pitched corridor.
    const angle=pitched?Math.atan2(coords[1].y-coords[0].y,coords[1].u-coords[0].u):0;
    const uPad=vertical?halfWidth:halfWidth*Math.abs(Math.sin(angle));
    const yPad=vertical?0:halfWidth*Math.abs(Math.cos(angle));
    groove={from:Math.min(...coords.map(p=>p.u))-uPad,to:Math.max(...coords.map(p=>p.u))+uPad,bottom:Math.min(...coords.map(p=>p.y))-yPad,top:Math.max(...coords.map(p=>p.y))+yPad,innerMm:host.topMm-section.chaseDepthMm,outerMm:host.topMm};
    if(groove.from<face.from-EPS||groove.to>face.to+EPS||groove.bottom<levels.bottomM-EPS||groove.top>levels.topM+EPS)errors.push('Борозда выходит за грань или под чистый пол комнаты.');
    const maxDepth=context.plaster?host.topMm-host.bottomMm:wall.thickness*1000;
    if(section.chaseDepthMm>maxDepth+EPS)errors.push('Глубина борозды больше толщины выбранного основания/штукатурки.');
    for(const o of context.openings){
      const sill=o.sillHeight??(o.type==='door'?0:NaN);
      if(![o.position,o.width,o.height,sill].every(Number.isFinite)){unknown.push('Размеры одного из проёмов не определены.');continue;}
      if(groove.to>o.position+EPS&&groove.from<o.position+o.width-EPS&&groove.top>sill+EPS&&groove.bottom<sill+o.height-EPS)errors.push('Борозда пересекает дверной или оконный проём.');
    }
    if(known){
      const radiusMm=options.outerDiameterMm/2+options.clearanceMm;radiusM=radiusMm/1000;
      innerMm=Math.min(...coords.map(p=>p.normalMm))-radiusMm;outerMm=Math.max(...coords.map(p=>p.normalMm))+radiusMm;
      innerGapMm=innerMm-groove.innerMm;outerGapMm=groove.outerMm-outerMm;widthGapMm=section.widthMm/2-radiusMm;
      if(Number.isFinite(route.diameterMm)&&options.outerDiameterMm+EPS<route.diameterMm)errors.push('Наружный габарит меньше диаметра трассы.');
      if(innerGapMm<-EPS||outerGapMm<-EPS||widthGapMm<-EPS)errors.push('Габарит с резервом не помещается в ширину/глубину борозды. Координаты не перемещены.');
      if(context.plaster&&innerMm<host.bottomMm-EPS)errors.push('Габарит выходит из штукатурки в основание стены.');
      if(Math.min(...coords.map(p=>p.u))-radiusM<face.from-EPS||Math.max(...coords.map(p=>p.u))+radiusM>face.to+EPS||Math.min(...coords.map(p=>p.y))-radiusM<levels.bottomM-EPS||Math.max(...coords.map(p=>p.y))+radiusM>levels.topM+EPS)errors.push('Концы габарита с резервом выходят за грань или под чистый пол.');
      for(const o of context.openings){const sill=o.sillHeight??(o.type==='door'?0:NaN);if(Math.max(...coords.map(p=>p.u))+radiusM>o.position+EPS&&Math.min(...coords.map(p=>p.u))-radiusM<o.position+o.width-EPS&&Math.max(...coords.map(p=>p.y))+radiusM>sill+EPS&&Math.min(...coords.map(p=>p.y))-radiusM<sill+o.height-EPS)errors.push('Габарит с резервом касается проёма.');}
    }
  }
  const status=errors.length?'conflict':unknown.length?'incomplete':'geometry-fit';
  const binding=status==='geometry-fit'?validateWallRouteBinding({...options,hostSignature}):null;
  return {...context,routeId,index,start,end,section,coords,radiusM,innerMm,outerMm,innerGapMm,outerGapMm,widthGapMm,groove,binding,errors:[...new Set(errors)],unknown:[...new Set(unknown)],status,canApply:status==='geometry-fit',limits:WALL_BINDING_LIMITS};
}
export function applyWallRouteBinding(project,proposal) {
  if(!proposal?.canApply||!proposal.binding)throw Error('Нужен проверенный предпросмотр участка стены.');
  const current=previewWallRouteBinding(project,proposal.routeId,proposal.index,proposal.binding);
  if(!current.canApply||current.hostSignature!==proposal.hostSignature||JSON.stringify([current.start,current.end])!==JSON.stringify([proposal.start,proposal.end]))throw Error('Предпросмотр стены устарел. Проверьте заново.');
  return {...project,routes:project.routes.map(r=>r.id!==proposal.routeId?r:{...r,hiddenWorkStatus:['accepted','ready'].includes(r.hiddenWorkStatus)?'planned':r.hiddenWorkStatus,installationSections:validateInstallationSections(r.installationSections.map(s=>installationSectionIndex(r,s)===proposal.index?{...s,wallBinding:current.binding}:s))})};
}
export function wallRouteBindingReports(project,routeId=null) {
  return (project.routes||[]).filter(r=>!routeId||r.id===routeId).flatMap(route=>(route.installationSections||[]).flatMap((s,sectionIndex)=>{
    if(!s.wallBinding)return [];
    const index=installationSectionIndex(route,s);
    const preview=index>=0?previewWallRouteBinding(project,route.id,index,s.wallBinding):{status:'stale',errors:[],unknown:[]};
    const stale=index<0||preview.hostSignature!==s.wallBinding.hostSignature;
    return [{...preview,routeId:route.id,name:route.name,index,sectionIndex,section:s,binding:s.wallBinding,status:stale?'stale':preview.status,message:stale?'Основание, проём, отметка пола или описание участка изменились. Нужна повторная проверка стены.':preview.status==='geometry-fit'?'Габарит в описанной борозде. Технология и допустимость не подтверждены.':[...preview.errors,...preview.unknown].join(' ')}];
  }));
}
export function invalidateWallRouteBindings(project) {
  const ids=new Set(wallRouteBindingReports(project).filter(r=>r.status!=='geometry-fit').map(r=>r.routeId));
  return {...project,routes:project.routes.map(r=>ids.has(r.id)&&['ready','accepted'].includes(r.hiddenWorkStatus)?{...r,hiddenWorkStatus:'planned'}:r)};
}
export function removeWallRouteBinding(project,routeId,index) {
  return {...project,routes:project.routes.map(r=>r.id!==routeId?r:{...r,hiddenWorkStatus:['ready','accepted'].includes(r.hiddenWorkStatus)?'planned':r.hiddenWorkStatus,installationSections:validateInstallationSections(r.installationSections.map((s,i)=>{if(i!==index)return s;const {wallBinding,...rest}=s;return rest;}))})};
}
