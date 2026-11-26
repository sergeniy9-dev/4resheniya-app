import {pointInPolygon} from './polygonGeometry.js';
import {floorJointLevelSignature,surfaceFloorLevels} from './floorElevation.js';

export const FLOOR_JOINT_SOLUTIONS = [
 {id:'continuous',name:'Непрерывное покрытие',note:'Совместимый материал и конструкция; деформационные требования проверяются отдельно.'},
 {id:'elastic',name:'Эластичный стык',note:'Тип герметика, ширина и совместимость задаются по выбранной системе.'},
 {id:'profile',name:'Стыковочный профиль',note:'Нужны артикул, длина, способ крепления и допустимые перепады.'},
 {id:'threshold',name:'Порожек / переходный профиль',note:'Нужно согласовать отметки, доступность и открывание двери.'},
 {id:'cork',name:'Пробковый компенсатор',note:'Применимость зависит от покрытия и рекомендаций производителя.'},
];

// Geometry only: no inferred installation solution or automatic normative approval.
export function floorDoorways(plan) {
 const rooms=plan.floorSurfaces||[];
 return (plan.openings||[]).filter(o=>o.type==='door'&&!(o.sillHeight>0)).flatMap(o=>{
  const wall=plan.walls.find(w=>w.id===o.wallId);
  if(!wall||!(o.width>0))return [];
  const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
  if(!length||o.position<0||o.position+o.width>length+.001)return [];
  const ux=(wall.x2-wall.x1)/length,uz=(wall.z2-wall.z1)/length,nx=-uz,nz=ux,t=wall.thickness||0;
  if(!(t>0))return [];
  const start={x:wall.x1+ux*o.position,z:wall.z1+uz*o.position};
  const end={x:start.x+ux*o.width,z:start.z+uz*o.width};
  const centre={x:(start.x+end.x)/2,z:(start.z+end.z)/2};
  const sides=[-1,1].map(side=>{
   const sample={x:centre.x+nx*side*(t/2+.03),z:centre.z+nz*side*(t/2+.03)};
   const room=rooms.find(r=>pointInPolygon(sample,r.contour));
   return {room,contour:[start,end,{x:end.x+nx*side*t/2,z:end.z+nz*side*t/2},{x:start.x+nx*side*t/2,z:start.z+nz*side*t/2}]};
  });
  if(!sides.every(s=>s.room)||sides[0].room.id===sides[1].room.id)return []; // Exterior doors and unresolved adjacency remain unfilled.
  return [{id:`floor-joint:${o.id}`,openingId:o.id,widthM:o.width,depthM:t,areaM2:o.width*t,start,end,sides}];
 });
}

export function jointSignature(joint) {
 return JSON.stringify([joint.start,joint.end,joint.depthM,joint.sides.map(s=>s.room.id)]);
}

export function validateFloorJoints(items = []) {
 if(!Array.isArray(items)||items.length>500)throw new Error('Некорректный список стыков пола.');
 const ids=new Set();
 return items.map(item=>{
  if(!item||typeof item.openingId!=='string'||!item.openingId||ids.has(item.openingId)||!FLOOR_JOINT_SOLUTIONS.some(s=>s.id===item.solution)||typeof item.signature!=='string'||item.signature.length>4000)throw new Error('Некорректный стык пола.');
  ids.add(item.openingId);
  if(item.levelSignature!==undefined&&(typeof item.levelSignature!=='string'||item.levelSignature.length>2000))throw new Error('Некорректная привязка отметок стыка.');
  if(!Number.isFinite(item.widthMm)||item.widthMm<1||item.widthMm>200||!Number.isFinite(item.heightMm)||item.heightMm<0||item.heightMm>50||!/^#[0-9a-f]{6}$/i.test(item.color))throw new Error('Некорректные размеры или цвет стыка.');
  for(const field of ['product','source'])if(typeof item[field]!=='string'||item[field].length>500)throw new Error('Некорректное описание стыка.');
  return {openingId:item.openingId,solution:item.solution,signature:item.signature,...(item.levelSignature!==undefined?{levelSignature:item.levelSignature}:{}),widthMm:item.widthMm,heightMm:item.heightMm,color:item.color,product:item.product,source:item.source};
 });
}

export function floorJointReport(plan, items=[]) {
 const joints=floorDoorways(plan);
 return items.map(item=>{
  const joint=joints.find(j=>j.openingId===item.openingId);
  const current=!!joint&&jointSignature(joint)===item.signature&&item.widthMm<=joint.depthM*1000;
  const levels=joint?.sides.map(side=>surfaceFloorLevels(side.room.surfaceId,plan.surfaceFinishes))||[];
  const deltaMm=levels.length===2?levels[1].finishedMm-levels[0].finishedMm:null;
  const levelStale=!!joint&&item.levelSignature!==undefined&&item.levelSignature!==floorJointLevelSignature(joint,plan.surfaceFinishes);
  const heightWarning=levelStale?'Отметки полов изменились: решение стыка требует повторной проверки.':levels.some(l=>l.explicit)&&item.levelSignature===undefined?'Отметки не были привязаны при назначении стыка.':item.solution==='continuous'&&Math.abs(deltaMm||0)>.000001?'Непрерывное покрытие при перепаде уровней требует отдельного решения.':'';
  return {...item,deltaMm,levelStale,name:FLOOR_JOINT_SOLUTIONS.find(s=>s.id===item.solution)?.name||item.solution,lengthM:current?joint.widthM:null,warning:!current?'Геометрия изменена или проём не найден: переназначьте стык.':[heightWarning,!item.product||!item.source?'Материал / источник системы не указан.':'Совместимость, крепление и деформационные требования требуют проверки.'].filter(Boolean).join(' ')};
 });
}
