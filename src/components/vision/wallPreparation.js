import {floorSurfaces} from './surfaceCommands.js';
import {chaseQuantities} from './chaseQuantities.js';
import {wallFinishFaces} from './wallFinishFaces.js';
import {wallFaceLevels} from './wallFinishElevation.js';
export function validatePreparation(p) {
  p = p ? {...p, layers: p.layers ?? 1} : p;
  if(p?.fillMode!==undefined&&!['manual','routes'].includes(p.fillMode)) throw Error('Неизвестный способ расчёта заделки.');
  if(!p||!['material','source'].every(k=>typeof p[k]==='string'&&p[k].trim()&&p[k].length<=500)) throw Error('Укажите смесь и источник расхода.');
  for(const [key,min,max] of [['thicknessMm',.1,200],['layers',1,2],['kgM2At10Mm',.01,100],['bagKg',.1,1000],['wastePct',0,100],['chaseFillLitres',0,10000]]) if(!Number.isFinite(p[key])||p[key]<min||p[key]>max) throw Error('Проверьте число слоёв, толщину, расход, фасовку, запас и объём заделки.');
  if(p.fillProduct!=null) {
    const f=p.fillProduct;
    if(!['material','source'].every(k=>typeof f[k]==='string'&&f[k].trim()&&f[k].length<=500)) throw Error('Укажите смесь заделки и источник расхода.');
    for(const [key,min,max] of [['kgPerLitre',.001,10],['bagKg',.1,1000],['wastePct',0,100]]) if(!Number.isFinite(f[key])||f[key]<min||f[key]>max) throw Error('Проверьте расход и фасовку смеси заделки.');
  }
  return {...p};
}
export function preparationQuantity(project,face,value) {
  const p=validatePreparation(value),wall=project.geometry.walls.find(w=>w.id===face.wallId);
  if(!wall) throw Error('Стена больше не существует.');
  const height=wall.height??project.geometry.height;
  const {bottomM:bottom}=wallFaceLevels(project,face);
  const holes=(project.geometry.openings||[]).filter(o=>o.wallId===wall.id).map(o=>{
    const sill=o.sillHeight??(o.type==='door'?0:NaN);
    if(![o.position,o.width,o.height,sill].every(Number.isFinite)) throw Error('Не заданы размеры проёма: площадь не рассчитана.');
    return {a:Math.max(face.from,o.position),b:Math.min(face.to,o.position+o.width),c:Math.max(bottom,sill),d:Math.min(height,sill+o.height)};
  }).filter(o=>o.b>o.a&&o.d>o.c);
  const xs=[...new Set([face.from,face.to,...holes.flatMap(o=>[o.a,o.b])])].sort((a,b)=>a-b);
  const ys=[...new Set([bottom,height,...holes.flatMap(o=>[o.c,o.d])])].sort((a,b)=>a-b);
  let area=0;
  for(let i=1;i<xs.length;i++) for(let j=1;j<ys.length;j++) {
    const x=(xs[i-1]+xs[i])/2,y=(ys[j-1]+ys[j])/2;
    if(!holes.some(o=>x>o.a&&x<o.b&&y>o.c&&y<o.d)) area+=(xs[i]-xs[i-1])*(ys[j]-ys[j-1]);
  }
  const auto=p.fillMode==='routes'?chaseQuantities(project,face):null;
  if(auto?.litres===null) throw Error(auto.warnings.join('; '));
  const fillLitres=auto?auto.litres:p.chaseFillLitres;
  const layerLitres=area*p.thicknessMm*p.layers,layerKg=layerLitres*p.kgM2At10Mm/10,fillKg=fillLitres*(p.fillProduct?.kgPerLitre??p.kgM2At10Mm/10);
  const layerOrderedKg=layerKg*(1+p.wastePct/100),fillOrderedKg=fillKg*(1+(p.fillProduct?.wastePct??p.wastePct)/100);
  const orderedKg=layerOrderedKg+fillOrderedKg;
  const products=p.fillProduct?[
    {operation:'Штукатурный слой',material:p.material,source:p.source,orderedKg:layerOrderedKg,bagKg:p.bagKg,bags:Math.ceil(layerOrderedKg/p.bagKg)},
    {operation:'Заделка основания',material:p.fillProduct.material,source:p.fillProduct.source,orderedKg:fillOrderedKg,bagKg:p.fillProduct.bagKg,bags:Math.ceil(fillOrderedKg/p.fillProduct.bagKg)},
  ]:[{operation:'Слой и заделка · одна смесь',material:p.material,source:p.source,orderedKg,bagKg:p.bagKg,bags:Math.ceil(orderedKg/p.bagKg)}];
  return {...p,area,layerLitres,layerKg,fillLitres,fillKg,orderedKg,products,bags:products.reduce((sum,r)=>sum+r.bags,0)};
}
export function preparationReport(project) {
  const plan={...project.geometry,floorSurfaces:floorSurfaces(project)};
  const faces=plan.walls.flatMap(w=>wallFinishFaces(plan,w));
  return (project.finishes?.wallAssignments||[]).filter(a=>a.preparation).map(a=>{
    try {
      const face=faces.find(f=>f.id===a.faceId);
      if(!face) throw Error('Геометрия грани изменилась: требуется повторная привязка.');
      return {name:`${face.roomName} · ${face.wallId}`,quantity:preparationQuantity(project,face,a.preparation)};
    } catch(e) {return {name:a.wallId,error:e.message};}
  });
}

export function preparationPurchase(rows) {
  const groups=new Map(),warnings=[];
  for(const row of rows) {
    if(row.error) {warnings.push(`${row.name}: ${row.error}`);continue;}
    for(const p of row.quantity.products) {
      if(p.orderedKg===0) continue;
      // Conservative identity: differing product text, source or packaging stays separate.
      const key=JSON.stringify([p.material.trim(),p.source.trim(),p.bagKg]);
      const group=groups.get(key)||{material:p.material.trim(),source:p.source.trim(),bagKg:p.bagKg,requiredKg:0,allocations:[]};
      group.requiredKg+=p.orderedKg;
      group.allocations.push({name:row.name,operation:p.operation,kg:p.orderedKg});
      groups.set(key,group);
    }
  }
  return {complete:warnings.length===0,warnings,items:[...groups.values()].map(g=>{
    const bags=Math.ceil(g.requiredKg/g.bagKg-1e-10),purchasedKg=bags*g.bagKg;
    return {...g,bags,purchasedKg,remainderKg:Math.max(0,purchasedKg-g.requiredKg)};
  })};
}
