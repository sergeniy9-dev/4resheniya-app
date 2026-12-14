import {partitionFrameLayout} from './partitionFrame.js';
export function validatePartitionInsulation(v,profileMm){
 if(!v||typeof v.material!=='string'||!v.material.trim()||v.material.length>200||typeof v.source!=='string'||!v.source.trim()||v.source.length>500||!Number.isFinite(v.thicknessMm)||v.thicknessMm<=0||v.thicknessMm>profileMm||!Number.isFinite(v.densityKgM3)||v.densityKgM3<=0||v.densityKgM3>300)throw Error('Изоляция: нужны материал, источник, плотность и толщина в пределах профиля.');
 return {...v};
}
export function partitionInsulation(wall,height,openings=[]){
 if(!wall.frameAssembly?.insulation)return null;
 const config=validatePartitionInsulation(wall.frameAssembly.insulation,wall.frameAssembly.profileMm);
 const frame=partitionFrameLayout(wall,height,openings);
 const warnings=['Геометрический объём полостей без запаса. Акустика, огнестойкость и применимость изделия не подтверждены.'];
 if(frame.status!=='layout')return {config,pieces:[],quantity:null,warnings:[...warnings,'Заполнение вокруг проёмов пока не рассчитано.']};
 const pieces=frame.studs.slice(1).map((s,i)=>({id:`insulation:${i}`,from:frame.studs[i].z+.025,to:s.z-.025,bottom:.04,top:height-.04})).filter(p=>p.to>p.from&&p.top>p.bottom);
 const areaM2=pieces.reduce((sum,p)=>sum+(p.to-p.from)*(p.top-p.bottom),0),volumeM3=areaM2*config.thicknessMm/1000;
 return {config,pieces,quantity:{areaM2,volumeM3,massKg:volumeM3*config.densityKgM3},warnings};
}
