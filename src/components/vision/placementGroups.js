import {equipmentFootprint,equipmentPlacement,validateEquipment} from './equipmentModel.js';
import {wallGaps} from './placementGeometry.js';
import {previewPlacement} from './placementSelection.js';

const uid=()=>crypto.randomUUID();
const corners=item=>equipmentFootprint(item,item.position,item.rotation,0);
export function expandSelection(equipment,ids){
  const wanted=new Set(ids);
  const groups=new Set(equipment.filter(e=>wanted.has(e.id)&&e.placementGroupId).map(e=>e.placementGroupId));
  return equipment.filter(e=>wanted.has(e.id)||groups.has(e.placementGroupId)).map(e=>e.id);
}
export function setPlacementGroup(project,ids,remove=false){
  const members=new Set(expandSelection(project.equipment,ids));
  if(members.size<2&&!remove)throw Error('Выберите два предмета или больше.');
  const placementGroupId=uid();
  return project.equipment.map(e=>{
    if(!members.has(e.id))return e;
    const copy={...e};
    if(remove)delete copy.placementGroupId;
    else copy.placementGroupId=placementGroupId;
    return copy;
  });
}

export function copyPlacementGroup(project,ids){
  const selected=new Set(expandSelection(project.equipment,ids));
  const sources=project.equipment.filter(e=>selected.has(e.id));
  if(sources.length<2)throw Error('Выберите группу для копирования.');
  const mapping=new Map(sources.map(e=>[e.id,uid()]));
  const group=uid();
  const linked=project.devices.filter(d=>mapping.has(d.equipmentId));
  const deviceIds=new Map(linked.map(d=>[d.id,uid()]));
  const points=sources.flatMap(corners);
  const span=k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]))+.1;
  const dx=span('x'),dz=span('z');
  for(const [x,z] of [[dx,0],[-dx,0],[0,dz],[0,-dz],[dx,dz],[-dx,dz],[dx,-dz],[-dx,-dz]]){
    const shift=([a,b,c])=>[a+x,b,c+z];
    const copies=sources.map(e=>({...e,id:mapping.get(e.id),placementGroupId:group,position:shift(e.position),name:e.name.slice(0,150)+' · копия'}));
    const all=[...project.equipment,...copies];
    if(!copies.every(copy=>{
      const check=equipmentPlacement({...project,equipment:all},copy);
      return check.valid&&check.roomId===copy.roomId;
    }))continue;
    const equipment=validateEquipment(all,project);
    const devices=[...project.devices,...linked.map(d=>({...d,id:deviceIds.get(d.id),equipmentId:mapping.get(d.equipmentId),point:shift(d.point)}))];
    const routes=[...project.routes,...copyInternalRoutes(project,mapping,deviceIds,shift)];
    return {equipment,devices,routes,ids:copies.map(e=>e.id)};
  }
  throw Error('Для копии группы рядом нет свободного места в тех же помещениях.');
}

function bounds(items){
  const pts=items.flatMap(corners);
  return ['x','z'].map(k=>{
    const a=Math.min(...pts.map(p=>p[k])),b=Math.max(...pts.map(p=>p[k]));
    return [a,(a+b)/2,b];
  });
}
export function snapPlacement(project,id,position,ids){
  const anchor=project.equipment.find(e=>e.id===id);
  if(!anchor)return position;
  const selected=new Set(ids.includes(id)?ids:expandSelection(project.equipment,[id]));
  const delta=position.map((v,i)=>v-anchor.position[i]);
  const moved=project.equipment.filter(e=>selected.has(e.id)).map(e=>({...e,position:e.position.map((v,i)=>v+delta[i])}));
  const moving=bounds(moved),adjust=[Infinity,Infinity];
  const offer=(axis,d)=>{if(Math.abs(d)<Math.abs(adjust[axis])&&Math.abs(d)<=.02500001)adjust[axis]=d;};
  for(const e of moved){
    for(const gap of wallGaps(project.geometry,e)){
      if(Math.abs(gap.normal.x)>.99999)offer(0,-gap.distance*gap.normal.x);
      if(Math.abs(gap.normal.z)>.99999)offer(1,-gap.distance*gap.normal.z);
    }
  }
  for(const other of project.equipment){
    if(selected.has(other.id)||other.roomId!==anchor.roomId)continue;
    const fixed=bounds([other]);
    for(let i=0;i<2;i++){
      const a=moving[1-i],b=fixed[1-i];
      if(a[0]>b[2]+2||b[0]>a[2]+2)continue;
      for(const j of [0,1,2])offer(i,fixed[i][j]-moving[i][j]);
      offer(i,fixed[i][0]-moving[i][2]);
      offer(i,fixed[i][2]-moving[i][0]);
    }
  }
  const result=position.map((v,i)=>i===1||!Number.isFinite(adjust[i/2])?v:Number((v+adjust[i/2]).toFixed(6)));
  if(result.every((v,i)=>v===position[i]))return position;
  return previewPlacement(project,id,{position:result},[...selected]).valid?result:position;
}

export function copyInternalRoutes(project,mapping,deviceIds,shift){
    const routes=[];
    for(const route of project.routes){
      const internalPorts=mapping.has(route.sourcePort?.equipmentId)&&mapping.has(route.destinationPort?.equipmentId);
      const internalDevices=deviceIds.has(route.sourceId)&&deviceIds.has(route.destinationId);
      if(!internalPorts&&!internalDevices)continue;
      if(route.sourceShowerId || (route.origin==='user'&&!internalDevices))throw Error('Уточните внешнюю связь трассы '+route.name);
      const copy={...route,origin:route.origin==='user'?'user':'service',id:uid(),points:route.points.map(shift),
        hiddenWorkStatus:'planned',hiddenWorkAct:''};
      // Room and wall references belong to the original installation.
      if(route.installationSections)copy.installationSections=route.installationSections.map(section=>{
        const moved={...section,start:shift(section.start),end:shift(section.end)};
        for(const field of ['wallBinding','floorBinding','faceId','chaseGroup'])delete moved[field];
        return moved;
      });
      for(const field of ['sourcePort','destinationPort']){
        if(!route[field])continue;
        const equipmentId=mapping.get(route[field].equipmentId);
        if(!equipmentId)throw Error('Проверьте порты трассы '+route.name);
        copy[field]={...route[field],equipmentId};
      }
      for(const field of ['sourceId','destinationId']){
        if(internalDevices)copy[field]=deviceIds.get(route[field]);
        else delete copy[field];
      }
      routes.push(copy);
    }
    return routes;
}
