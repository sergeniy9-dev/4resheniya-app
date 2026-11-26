import {wallWindowFrames} from './windowOpenings.js';
// Schematic frame and glazing, not a manufacturer's profile or thermal model.
// Render inside the wall's local (thickness X, length Z) coordinate group.
export default function WindowOpeningFrames({wall,openings,height,displayHeight=null,ghost=false,onSelect}){
 return wallWindowFrames(wall,openings,height,displayHeight).map(f=><group key={f.openingId} position={[0,f.centre,f.middle]} userData={{windowOpeningId:f.openingId,planningWindow:f.openingId,windowFrame:f}} onClick={e=>{if(onSelect){e.stopPropagation();onSelect(wall.id,{point:e.point});}}}>
  {[-1,1].map(side=><mesh key={'jamb'+side} position={[0,0,side*(f.width/2-.025)]} castShadow><boxGeometry args={[.07,f.height,.05]}/><meshStandardMaterial color="#485451" roughness={.55} metalness={.15} transparent={ghost} opacity={ghost?.45:1}/></mesh>)}
  {[-1,1].map(side=><mesh key={'rail'+side} position={[0,side*(f.height/2-.025),0]} castShadow><boxGeometry args={[.07,.05,f.width]}/><meshStandardMaterial color="#485451" roughness={.55} metalness={.15} transparent={ghost} opacity={ghost?.45:1}/></mesh>)}
  <mesh userData={{windowGlazingId:f.openingId}}><boxGeometry args={[.015,f.height-.06,f.width-.06]}/><meshStandardMaterial color="#bdcece" transparent opacity={ghost?.08:.18} depthWrite={false} roughness={.22}/></mesh>
 </group>);
}
