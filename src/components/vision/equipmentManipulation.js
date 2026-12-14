// A separate manipulation plane never changes the equipment's port convention.
export function equipmentDragPlane(item,mode='auto') {
 const wall=mode==='wall'||mode==='auto'&&/^(water-|shutoff-)/.test(item.type);
 const angle=Number(item.rotation||0)*Math.PI/180;
 return {wall,normal:wall?[-Math.sin(angle),0,Math.cos(angle)]:[0,1,0]};
}
export function equipmentDragPosition(item,candidate,mode='auto',snap=.01){
 const {wall}=equipmentDragPlane(item,mode);
 const round=value=>Math.round(value/snap)*snap;
 if(!wall)return [round(candidate[0]),item.position[1],round(candidate[2])];
 const angle=Number(item.rotation||0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
 const along=round((candidate[0]-item.position[0])*cos+(candidate[2]-item.position[2])*sin);
 return [item.position[0]+along*cos,round(candidate[1]),item.position[2]+along*sin];
}
