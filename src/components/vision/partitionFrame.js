export const FRAME_SOURCE='https://www.knauf.ru/upload/iblock/451/lnxp1u1uc7bw622ue461mxnljdnq7nkv/Katalog-KS-KNAUF-_20_02_2026_-v01-Preview.pdf';
import {validateAnchorage,partitionAnchorage} from './partitionAnchorage.js';
import {validateOpeningNodes,partitionOpeningNodes} from './partitionOpeningNodes.js';
import {partitionSheathing} from './partitionSheathing.js';
import {openingBrackets} from './partitionBrackets.js';
import {uaSheathingScrews} from './partitionUaScrews.js';
import {validatePartitionInsulation,partitionInsulation} from './partitionInsulation.js';
export function validatePartitionFrame(value,wall) {
  if (!value || value.system!=='c111-layout-v1' || ![50,75,100].includes(value.profileMm) ||
      ![2500,3000,4000].includes(value.sheetHeightMm) || wall.type!=='partition' || wall.material!=='gkl' ||
      Math.abs(wall.thickness*1000-value.profileMm-25)>.01 || wall.construction) {
    throw Error('Каркас: нужна перегородка ГКЛ, толщина ПС + 25 мм, без отдельного послойного состава.');
  }
  if(value.openingNodes!==undefined)validateOpeningNodes(value.openingNodes);
  if(value.insulation!==undefined)validatePartitionInsulation(value.insulation,value.profileMm);
  if(value.openingNodes?.some(n=>n.brackets&&n.brackets.widthMm>value.profileMm))throw Error('Ширина уголка превышает ширину UA-профиля.');
  return {system:value.system,profileMm:value.profileMm,sheetHeightMm:value.sheetHeightMm,...(value.insulation!==undefined?{insulation:validatePartitionInsulation(value.insulation,value.profileMm)}:{}),...(value.anchorage!==undefined?{anchorage:validateAnchorage(value.anchorage)}:{}),...(value.openingNodes!==undefined?{openingNodes:validateOpeningNodes(value.openingNodes)}:{})};
}
// Explicit geometry layout, not a certified selection of the manufacturer's system.
export function partitionFrameLayout(wall,height,openings=[]) {
  const config=validatePartitionFrame(wall.frameAssembly,wall);
  const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1),h=height*1000,L=length*1000;
  const warnings=['Высота, нагрузки, акустика, огнестойкость и анкеры в основании требуют проектной проверки.'];
  if(openings.some(o=>o.wallId===wall.id) || h>config.sheetHeightMm || L<100) {
    return {status:'incomplete',source:FRAME_SOURCE,studs:[],tracks:[],sheets:[],screws:[],warnings:[...warnings,'Раскладка не рассчитана: проёмы либо поперечные стыки требуют отдельного узла.'],quantities:null};
  }
  const axes=[25];for(let x=600;x<L-25;x+=600) axes.push(x);axes.push(L-25);
  // Two independent screw rows at sheet joints; no single shared fastener.
  const sheets=[],screws=[];
  for(const side of [-1,1]) {
    const ends=[0];for(let x=side===-1?1200:600;x<L;x+=1200)ends.push(x);ends.push(L);
    for(let i=0;i<ends.length-1;i++) {
      const from=ends[i],to=ends[i+1],id=`sheet:${side}:${i}`;
      if(to-from<30) return {status:'incomplete',source:FRAME_SOURCE,studs:[],tracks:[],sheets:[],screws:[],quantities:null,warnings:[...warnings,'Слишком узкая крайняя полоса: требуется изменить раскладку листов.']};
      sheets.push({id,side,fromMm:from,toMm:to,bottomMm:10,topMm:h-5});
      const columns=[from+15,...axes.filter(x=>x>from+40&&x<to-40),to-15];
      const rows=Math.ceil((h-45)/250);
      for(const z of columns)for(let row=0;row<=rows;row++) {
        const y=25+row*(h-45)/rows;
        if(!axes.some(a=>Math.abs(z-a)<=25+.001)) return {status:'incomplete',source:FRAME_SOURCE,studs:[],tracks:[],sheets:[],screws:[],quantities:null,warnings:[...warnings,'Кромка листа не опирается на полку стойки. Требуется другая раскладка.']};
        screws.push({id:`${id}:${z}:${row}`,sheetId:id,side,point:[side*(config.profileMm/2+12.5-1)/1000,y/1000,z/1000-length/2]});
      }
    }
  }
  const studs=axes.map((z,i)=>({id:`ps:${i}`,z:z/1000-length/2,bottom:.005,top:height-.005}));
  const tracks=[{id:'pn:bottom',y:.02,length},{id:'pn:top',y:height-.02,length}];
  return {status:'layout',source:FRAME_SOURCE,profileMm:config.profileMm,length,height,studs,tracks,sheets,screws,warnings,
    quantities:{studCount:studs.length,studLengthM:studs.length*(height-.01),trackLengthM:2*length,
      boardAreaM2:sheets.reduce((s,b)=>s+(b.toMm-b.fromMm)*(b.topMm-b.bottomMm)/1e6,0),screwCount:screws.length}};
}
export function partitionFrameDetails(wall, height, openings) {
  const layout = partitionFrameLayout(wall,height,openings);
  const anchorage = partitionAnchorage(wall,height,openings);
  const sheathing = partitionSheathing(wall,height,openings);
  const openingNodes = partitionOpeningNodes(wall,height,openings).map(node=>({...node,fixing:openingBrackets(node)}));
  const uaScrews = uaSheathingScrews(wall,height,openings,openingNodes,sheathing);
  const fasteners = [
    {
      id:'board', kind:'screw', item:'TN25', work:'Закрепить обшивку к ПС',
      count:layout.quantities?.screwCount??null, positions:layout.screws, source:layout.source,
    },
    {
      id:'tracks', kind:'anchor', item:anchorage.config?.fastener||'Крепёж ПН', work:'Закрепить ПН к основанию',
      count:anchorage.quantity, positions:anchorage.anchors, source:anchorage.config?.source,
    },
    ...uaScrews.map(group=>({
      id:`ua-board:${group.openingId}`, openingId:group.openingId, kind:'screw', item:group.config?.product||'TB25',
      work:'Закрепить обшивку к UA', count:group.quantity, positions:group.quantity===null?[]:group.positions,
      source:group.config?.source,
    })),
    ...openingNodes.flatMap(({openingId,fixing})=>[
      {
        id:`ua-bolts:${openingId}`, openingId, kind:'bolt', item:fixing.config?.bolt||'Болты уголков UA',
        work:'Закрепить уголки на UA', count:fixing.quantity?.bolts??null, positions:[], source:fixing.config?.source,
      },
      {
        id:`ua-anchors:${openingId}`, openingId, kind:'anchor', item:fixing.config?.anchor||'Анкеры уголков UA',
        work:'Закрепить уголки UA к основанию', count:fixing.quantity?.anchors??null, positions:[], source:fixing.config?.source,
      },
    ]),
  ];
  return {wallId:wall.id,...layout,anchorage,sheathing,uaScrews,openingNodes,fasteners};
}

export function partitionFrameReport(project) {
  const {walls,height,openings} = project.geometry;
  return walls.filter(wall=>wall.frameAssembly).map(wall=>partitionFrameDetails(wall,height,openings));
}
