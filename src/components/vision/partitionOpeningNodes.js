import {validateBrackets} from './partitionBrackets.js';
import {validateUaScrews} from './partitionUaScrews.js';
export function validateOpeningNodes(values){
  if(!Array.isArray(values)||values.length>100)throw Error('Некорректный список узлов проёмов.');
  const ids=new Set();return values.map(n=>{
    if(!n||typeof n.openingId!=='string'||!n.openingId||ids.has(n.openingId)||n.jamb!=='ua'||!Number.isFinite(n.massKg)||n.massKg<=0||n.massKg>500||!Number.isFinite(n.returnMm)||n.returnMm<50||n.returnMm>300||typeof n.source!=='string'||!n.source.trim()||n.source.length>500)throw Error('Для узла нужны ID проёма, масса полотна, UA, отгиб 50–300 мм и источник решения.');
    if(n.brackets!==undefined)validateBrackets(n.brackets);
    if(n.sheathingFixing!==undefined)validateUaScrews(n.sheathingFixing);
    ids.add(n.openingId);return {...n};
  });
}
export function partitionOpeningNodes(wall,height,openings=[]){
  return (wall.frameAssembly?.openingNodes||[]).map(node=>{
    const o=openings.find(o=>o.id===node.openingId&&o.wallId===wall.id),L=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
    const warnings=['Только геометрия выбранного UA-узла: масса не подтверждает пригодность. Анкеры уголков, болты, нагрузка, перемычка и раскладка обшивки требуют проектного решения.'];
    if(!o||o.type!=='door'||o.position<.05||o.position+o.width>L-.05||height-o.height<.05||openings.some(other=>other.id!==o.id&&other.wallId===wall.id&&other.position<o.position+o.width+.05&&other.position+other.width>o.position-.05))return {...node,status:'incomplete',jambs:[],lintel:null,quantity:null,warnings:[...warnings,'Узел устарел либо нет места для стоек/перемычки.']};
    const from=o.position-.025,to=o.position+o.width+.025;
    return {...node,status:'geometry',widthM:o.width,heightM:o.height,jambs:[from,to].map((z,i)=>({id:`${o.id}:ua:${i}`,z:z-L/2,bottom:.005,top:height-.005})),lintel:{z:(from+to)/2-L/2,y:o.height+.02,length:to-from},quantity:{uaCount:2,uaLengthM:2*(height-.01),lintelBlankM:to-from+2*node.returnMm/1000},warnings};
  });
}
