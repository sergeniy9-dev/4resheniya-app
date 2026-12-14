import {equipmentPlacement,equipmentFootprint,equipmentPorts,validateEquipment} from './equipmentModel.js';
import {copyInternalRoutes} from './placementGroups.js';

function library(mode,action){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('vision-placement-library',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('assemblies',{keyPath:'id'});
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error('Закройте другие вкладки библиотеки и повторите.'));
    req.onsuccess=()=>{
      const db=req.result;
      try{
        const tx=db.transaction('assemblies',mode);
        const op=action(tx.objectStore('assemblies'));
        tx.oncomplete=()=>resolve(op.result);
        tx.onabort=()=>reject(tx.error||Error('Не удалось записать сборку.'));
      }finally{db.close();}
    };
  });
}
export const listAssemblies=()=>library('readonly',s=>s.getAll());
export const saveAssembly=item=>library('readwrite',s=>s.add(item));
export const removeAssembly=id=>library('readwrite',s=>s.delete(id));

const uid=()=>crypto.randomUUID();
const corners=e=>equipmentFootprint(e,e.position,e.rotation,0);
function bounds(items){
  const pts=items.flatMap(corners);
  return ['x','z'].map(k=>{
    const a=Math.min(...pts.map(p=>p[k])),b=Math.max(...pts.map(p=>p[k]));
    return {center:(a+b)/2,width:b-a};
  });
}
function translate(source,items,x,z,angle=0){
  const mapping=new Map(items.map(e=>[e.id,uid()]));
  const attached=source.devices.filter(d=>mapping.has(d.equipmentId));
  const devices=new Map(attached.map(d=>[d.id,uid()]));
  const rad=angle*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
  const shift=([a,b,c])=>[a*cos-c*sin+x,b,a*sin+c*cos+z];
  const placementGroupId=uid();
  return {
    equipment:items.map(e=>({...e,id:mapping.get(e.id),position:shift(e.position),rotation:((e.rotation||0)+angle+720)%360,placementGroupId})),
    devices:attached.map(d=>({...d,id:devices.get(d.id),point:shift(d.point),rotation:((d.rotation||0)+rad+2*Math.PI)%(2*Math.PI),equipmentId:mapping.get(d.equipmentId)})),
    routes:copyInternalRoutes(source,mapping,devices,shift),
  };
}
export function assemblySnapshot(project,ids,name){
  const items=project.equipment.filter(e=>ids.includes(e.id));
  if(!items.length||!name.trim())throw Error('Выберите оборудование и задайте название.');
  const [x,z]=bounds(items);
  const external=[];
  for(const r of project.routes){
    const refs=[r.sourcePort,r.destinationPort].filter(p=>ids.includes(p?.equipmentId));
    if(refs.length!==1)continue;
    const e=items.find(i=>i.id===refs[0].equipmentId);
    external.push(e.name+' · '+(equipmentPorts(e).find(p=>p.id===refs[0].portId)?.label||refs[0].portId));
  }
  const model=translate(project,items,-x.center,-z.center);
  return {id:uid(),name:name.trim(),external,width:x.width,depth:z.width,...model,
    equipment:model.equipment.map(e=>({...e,roomId:'template'}))};
}

export function insertAssembly(project,template,x,z,angle=0){
  return validateAssembly(project,template,translate(template,template.equipment,x,z,angle));
}

function validateAssembly(project,template,model){
  const coords=model.equipment.flatMap(e=>e.position);
  if(!coords.every(Number.isFinite))throw Error('Укажите координаты центра сборки.');

  const all={...project,equipment:[...project.equipment,...model.equipment]};
  for(const item of model.equipment){
    const check=equipmentPlacement(all,item);
    if(!check.valid)throw Error(item.name+' — '+(check.verticalIssue||'место занято или за пределами помещения. Измените координаты центра.'));
    item.roomId=check.roomId;
    item.assemblyName=template.name;
  }
  if(new Set(model.equipment.map(e=>e.roomId)).size!==1)throw Error('Разместите сборку целиком в одном помещении.');
  for(const route of model.routes){
    for(const [ref,pt] of [[route.sourcePort,route.points[0]],[route.destinationPort,route.points.at(-1)]]){
      if(!ref)continue;
      const item=model.equipment.find(e=>e.id===ref.equipmentId);
      const port=item&&equipmentPorts(item).find(p=>p.id===ref.portId);
      if(!port||port.point.some((v,i)=>Math.abs(v-pt[i])>.001))throw Error('Проверьте соединение в исходной сборке — '+route.name);
    }
  }
  return {equipment:validateEquipment(all.equipment,project),devices:[...project.devices,...model.devices],
    routes:[...project.routes,...model.routes],first:model.equipment[0].id};
}

export function assemblyCenter(project){
  const walls=project.geometry.walls;
  return ['x','z'].map(k=>{
    const a=walls.flatMap(w=>[w[k+'1'],w[k+'2']]);
    return Math.round((Math.min(...a)+Math.max(...a))*500);
  });
}

// Snap the back of the rotated footprint to the finished side of a finite wall.
export function assemblyPose(geometry,template,x,z,angle,snap){
  const free={x,z,angle};
  if(!snap)return free;
  const panel=template.equipment.find(e=>e.type==='water-cabinet-back');
  const facing=panel?.rotation??(template.depth>template.width?90:0);
  let nearest=.45,result=free;
  for(const w of geometry.walls){
    const dx=w.x2-w.x1,dz=w.z2-w.z1,len=Math.hypot(dx,dz);
    if(!len)continue;
    const u=dx/len,v=dz/len;
    const t=(x-w.x1)*u+(z-w.z1)*v,d=(z-w.z1)*u-(x-w.x1)*v;
    const half=w.thickness/2;
    if(t<0||t>len||Math.abs(d)>nearest+half)continue;
    const side=d<0?-1:1;
    const rotation=Math.atan2(v,u)*180/Math.PI+(side<0?180:0)-facing+angle;
    const rad=(angle-facing)*Math.PI/180;
    const extent=(a,b)=>(template.width*Math.abs(a)+template.depth*Math.abs(b))/2;
    const width=extent(Math.cos(rad),Math.sin(rad));
    const depth=extent(Math.sin(rad),Math.cos(rad));
    if(width*2>len)continue;
    const along=Math.max(width,Math.min(len-width,t));
    if(geometry.openings?.some(o=>o.wallId===w.id&&along+width>o.position&&along-width<o.position+o.width))continue;
    const offset=side*(half+depth+.005);
    nearest=Math.abs(d)-half;
    result={x:w.x1+u*along-v*offset,z:w.z1+v*along+u*offset,angle:(rotation+720)%360,wall:w.id};
  }
  return result;
}

export function previewAssembly(project,template,pose){
  const model=translate(template,template.equipment,pose.x,pose.z,pose.angle);
  try{return {model,pose,patch:validateAssembly(project,template,model)};}
  catch(e){return {model,pose,error:e.message};}
}
