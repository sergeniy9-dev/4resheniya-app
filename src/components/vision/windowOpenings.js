import {OPENING_TYPES} from '../../data/openingTypes.js';
export const WINDOW_OPENING_TYPES=new Set(['window','window_balcony','transom']);
// Same opening identity and metric coordinates in every scene. A display cap is
// a deliberate cutaway, never a change to the saved opening or its dimensions.
export function wallWindowFrames(wall,openings=[],height=2.7,displayHeight=null){
 const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1),limit=Math.min(height,displayHeight??height);
 if(!Number.isFinite(length)||length<=0||!Number.isFinite(limit))return [];
 return openings.filter(o=>o.wallId===wall.id&&WINDOW_OPENING_TYPES.has(o.type)).flatMap(o=>{
  const spec=OPENING_TYPES[o.type],width=o.width??spec.defaultWidth,fullHeight=o.height??spec.defaultHeight,bottom=o.sillHeight??spec.defaultSill;
  const fullTop=bottom+fullHeight,top=Math.min(fullTop,limit),visibleHeight=limit>=fullTop?fullHeight:top-bottom;
  if(![width,fullHeight,bottom,o.position].every(Number.isFinite)||width<=.08||fullHeight<=0||bottom<0||visibleHeight<.08)return [];
  return [{openingId:o.id,wallId:wall.id,width,height:visibleHeight,fullHeight,bottom,top,middle:o.position+width/2-length/2,centre:(bottom+top)/2,clipped:top<fullTop-1e-8}];
 });
}
