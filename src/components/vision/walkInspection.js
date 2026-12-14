import { equipmentDimensions, equipmentPlacement } from './equipmentModel.js';

export const INSPECTION_FRIDGE_ID='exhibit-inspection-fridge';
export const INSPECTION_TABLE_ID='showroom-eq-1';
export const FRIDGE_OPEN_ANGLE=85*Math.PI/180;
export const INSPECTION_REACH=1.85;
const localPoint=(item,x,y,z)=>{
  const angle=item.rotation*Math.PI/180;
  return [item.position[0]+x*Math.cos(angle)-z*Math.sin(angle),item.position[1]+y,item.position[2]+x*Math.sin(angle)+z*Math.cos(angle)];
};

export function meterOnTable(item){
  if(!item)return null;
  const [width,height,depth]=equipmentDimensions(item);
  return localPoint(item,-width*.27,height+.055,-depth*.15);
}

export function fridgeDoorDimensions(item){
  const [width,height,depth]=equipmentDimensions(item);
  const thickness=Math.min(.048,depth*.2);
  return {width,height,depth,thickness,hinge:[-width/2,.018,depth/2-thickness/2],leafHeight:height-.036};
}

export function fridgeLeaf(item,angle){
  const {width,leafHeight,thickness,hinge}=fridgeDoorDimensions(item);
  return {
    id:item.id+'-door',type:item.type,name:'Дверца холодильника',
    position:localPoint(item,hinge[0]+width/2*Math.cos(angle),hinge[1],hinge[2]+width/2*Math.sin(angle)),
    rotation:item.rotation+angle*180/Math.PI,size:[width,leafHeight,thickness],
  };
}

export function fridgeSwingIssue(project,rooms,item,current,goal,avatar){
  const withoutFridge={...project,equipment:project.equipment.filter(other=>other.id!==item.id)};
  const count=Math.max(1,Math.ceil(Math.abs(goal-current)/.08));
  for(let i=1;i<=count;i++){
    const leaf=fridgeLeaf(item,current+(goal-current)*i/count);
    const placement=equipmentPlacement(withoutFridge,leaf,leaf.position,leaf.rotation,rooms);
    if(!placement.valid)return placement.collisions.length
      ? 'Дверце мешает «'+placement.collisions[0].name+'».' : 'Дверце мешает конструкция.';
    const theta=leaf.rotation*Math.PI/180;
    const dx=avatar.x-leaf.position[0],dz=avatar.z-leaf.position[2];
    if(Math.abs(dx*Math.cos(theta)+dz*Math.sin(theta))<leaf.size[0]/2+.18&&
      Math.abs(-dx*Math.sin(theta)+dz*Math.cos(theta))<leaf.size[2]/2+.18){
      return 'Отойдите, чтобы освободить ход дверцы.';
    }
  }
  return '';
}

export function inspectionFocus(kind,table,fridge){
  if(kind==='meter'&&table){
    const point=meterOnTable(table);
    const [x,,z]=localPoint(table,-equipmentDimensions(table)[0]*.62,0,-1.05);
    return {point,start:{x,z}};
  }
  if(kind==='fridge'&&fridge){
    const {width,depth}=fridgeDoorDimensions(fridge);
    const [x,,z]=localPoint(fridge,width*.7,0,depth/2+.93);
    return {point:localPoint(fridge,0,1.08,depth/2),start:{x,z}};
  }
  return null;
}
