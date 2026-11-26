import {floorSurfaces} from './surfaceCommands.js';
import {setFloorConstruction} from './floorConstruction.js';
import {floorLevels,floorElevationConsequences} from './floorElevation.js';
import {floorMixQuantity,validateFloorMix} from './floorProducts.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {floorDoorways} from './floorDoorways.js';
import {pointInPolygon,polygonEdges} from './polygonGeometry.js';
import {installationSectionIndex} from './routeInstallation.js';
import {floorLevelImpact,applyFloorLevelImpact} from './floorLevelImpact.js';
import {applyFloorShowerDrains} from './levelChangeReview.js';

export const FLOOR_POUR_LIMITS='Горизонтальные основания по комнатам. Не учтены неописанные перепады обмера, наружные пороги, объём труб, швы, армирование и допустимая нагрузка. Существующие двери, мебель и трассы не перемещаются.';
export const floorPourSignature=p=>JSON.stringify([p.geometry,p.roomRegistry,p.surfaceFinishes,p.finishes,p.routes,p.equipment,p.devices]);

// All intervals of an arbitrary straight segment inside a concave room.
function insideIntervals(a,b,contour){
  const dx=b[0]-a[0],dz=b[2]-a[2],cross=(x,z,u,v)=>x*v-z*u,ts=[0,1];
  for(const [p,q] of polygonEdges(contour)){
    const ex=q.x-p.x,ez=q.z-p.z,den=cross(dx,dz,ex,ez);if(Math.abs(den)<1e-10)continue;
    const t=cross(p.x-a[0],p.z-a[2],ex,ez)/den,u=cross(p.x-a[0],p.z-a[2],dx,dz)/den;
    if(t>0&&t<1&&u>=0&&u<=1)ts.push(t);
  }
  ts.sort((x,y)=>x-y);
  return ts.slice(1).flatMap((end,i)=>{const start=ts[i],mid=(start+end)/2;return pointInPolygon({x:a[0]+dx*mid,z:a[2]+dz*mid},contour)?[[start,end]]:[];});
}
export function floorPourRouteChecks(project,room,baseMm,roughTopMm){
  const rows=[];
  for(const route of project.routes||[]){
    for(let i=0;i<route.points.length-1;i++){
      const a=route.points[i],b=route.points[i+1];
      const intervals=insideIntervals(a,b,room.contour);if(!intervals.length)continue;
      const binding=route.installationSections?.find(s=>installationSectionIndex(route,s)===i)?.floorBinding;
      const diameterMm=binding?.outerDiameterMm??(Number.isFinite(route.diameterMm)&&route.diameterMm>0?route.diameterMm:null);
      if(diameterMm===null){rows.push({routeId:route.id,index:i,name:route.name,status:'unknown',message:'Диаметр не задан; пересечение с заливкой не определено.'});continue;}
      const crossing=intervals.some(([start,end])=>{
        const ys=[start,end].map(t=>(a[1]+(b[1]-a[1])*t)*1000);
        return Math.max(...ys)+diameterMm/2>baseMm+1e-6&&Math.min(...ys)-diameterMm/2<roughTopMm-1e-6;
      });
      if(crossing)rows.push({routeId:route.id,index:i,name:route.name,status:'review',message:`${binding?'Заданный наружный габарит':'Заданный диаметр (наружная оболочка неизвестна)'} попадает в зону заливки. Изоляция, фитинги и защитный слой требуют отдельной проверки.`});
    }
  }
  return rows;
}

// Stage a single atomic operation using existing per-surface constructions.
// Empty baseMm means keep explicit survey elevations, NOT assume zero.
export function previewFloorPour(project,options){
  const rooms=floorSurfaces(project),errors=[],rows=[];
  let next=project,mix=null;
  const ids=options.surfaceIds||[];
  if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!rooms.some(r=>r.surfaceId===id)))errors.push('Выберите существующие помещения без повторов.');
  if(!Number.isFinite(options.roughTopMm)||Math.abs(options.roughTopMm)>10000)errors.push('Задайте верх чернового слоя в мм от общего проектного нуля.');
  if(options.baseMm!=null&&(!Number.isFinite(options.baseMm)||Math.abs(options.baseMm)>10000))errors.push('Проверьте общую отметку основания.');
  if(options.refreshBindings!==undefined&&typeof options.refreshBindings!=='boolean')errors.push('Проверьте подтверждение обновления привязок.');
  if(typeof options.baseSource!=='string'||options.baseSource.length>500)errors.push('Проверьте источник отметок.');
  if(options.baseMm!=null&&!options.baseSource?.trim())errors.push('Укажите источник основания: обмер или явно подписанное проектное допущение.');
  if(options.product){try{mix=validateFloorMix({...options.product,reservePercent:options.reservePercent});}catch(e){errors.push(e.message);}}
  if(errors.length)return {valid:false,errors,rows,project,signature:floorPourSignature(project),options};
  const doorways=floorDoorways({...project.geometry,floorSurfaces:rooms});
  for(const room of rooms.filter(r=>ids.includes(r.surfaceId))){
    try{
      const finish=project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId),saved=finish?.construction;
      const layers=structuredClone(saved?.layers||[]),screeds=layers.filter(l=>l.role==='screed');
      if(screeds.length>1)throw Error('Есть несколько стяжек; выберите нужный слой в индивидуальном составе.');
      let index=screeds.length?layers.indexOf(screeds[0]):0;
      if(!screeds.length){while(index<layers.length&&['insulation','preparation'].includes(layers[index].role))index++;layers.splice(index,0,{id:`pour:${room.id}:screed`,role:'screed',material:'Черновой слой',thicknessMm:1,densityKgM3:null,source:''});}
      const exception=options.exceptions?.[room.surfaceId]||{};
      const baseMm=exception.baseMm??options.baseMm??(saved?.datum?floorLevels(saved).baseMm:null);
      const source=exception.baseMm!=null?exception.source:options.baseMm!=null?options.baseSource:saved?.datum?.source;
      if(!Number.isFinite(baseMm)||Math.abs(baseMm)>10000||!source?.trim()||source.length>500)throw Error('Нет явной отметки основания и источника. Задайте их один раз для всей выбранной зоны либо локально.');
      const roughTopMm=exception.roughTopMm??options.roughTopMm;
      if(!Number.isFinite(roughTopMm)||Math.abs(roughTopMm)>10000)throw Error('Некорректный верх чернового слоя.');
      const belowMm=layers.slice(0,index).reduce((sum,l)=>sum+l.thicknessMm,0),thicknessMm=roughTopMm-baseMm-belowMm;
      if(thicknessMm<=0||thicknessMm>500)throw Error('Верх заливки должен быть выше основания и нижних слоёв; толщина слоя до 500 мм — технический предел модели.');
      const regions=roomFloorRegions(room,project.finishes?.showerAssemblies,{layers});
      if(regions.errors.length)throw Error(regions.errors.join(' '));
      const doorwayAreaM2=doorways.reduce((sum,j)=>sum+j.sides.filter(s=>s.room.surfaceId===room.surfaceId).length*j.areaM2/2,0),areaM2=regions.areaM2+doorwayAreaM2;
      if(mix)floorMixQuantity(mix,areaM2,thicknessMm);
      const previous=layers[index];
      layers[index]={...previous,thicknessMm,material:mix?.name||previous.material,densityKgM3:mix?null:previous.densityKgM3,source:mix?.source||previous.source};
      delete layers[index].dryMix;if(mix)layers[index].dryMix={...mix};
      const construction={reference:'finished-floor',note:saved?.note||'Общая заливка: проектные отметки. Технология и несущая способность требуют проверки.',includeDoorways:true,datum:{mode:'base-fixed',baseMm,source},layers};
      next=setFloorConstruction(next,room.surfaceId,construction);
      rows.push({room,baseMm,roughTopMm,thicknessMm,areaM2,roomAreaM2:regions.areaM2,excludedAreaM2:regions.excludedAreaM2,doorwayAreaM2,volumeM3:areaM2*thicknessMm/1000,finishedMm:floorLevels(construction).finishedMm,layerId:previous.id,construction});
    }catch(e){errors.push(`${room.name}: ${e.message}`);}
  }
  for(const row of rows){row.consequences=floorElevationConsequences(next,row.room,row.construction,rooms);row.routeChecks=floorPourRouteChecks(next,row.room,row.baseMm,row.roughTopMm);}
  return {valid:!errors.length,errors,rows,project:next,impact:errors.length?null:floorLevelImpact(project,next,ids),signature:floorPourSignature(project),options:structuredClone(options)};
}
export function applyFloorPour(project,proposal,showerIds=[]){
  if(proposal.signature!==floorPourSignature(project))throw Error('Проект изменился после предпросмотра. Откройте заливку заново.');
  const checked=previewFloorPour(project,proposal.options);
  if(!checked.valid)throw Error(checked.errors.join(' '));
  const next=applyFloorLevelImpact(project,checked.project,checked.options.surfaceIds,{refreshBindings:checked.options.refreshBindings??false});
  return applyFloorShowerDrains(project,next,checked.options.surfaceIds,showerIds);
}
