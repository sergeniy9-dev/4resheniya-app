import {useMemo} from 'react';
import {Html,Line} from '@react-three/drei';
import * as THREE from 'three';
import {calculateClimate} from './climateModel.js';
import {floorDoorways} from './floorDoorways.js';
import {evaluateVentilation} from './ventilationModel.js';
import {airTerminals, terminalDirectionGuides} from './airExperienceModel.js';

export default function ClimateAirView({project,plan,selection,mode='combined',onSelect}) {
 const r=useMemo(()=>calculateClimate(project),[project]),vent=useMemo(()=>evaluateVentilation(project),[project]),joints=floorDoorways(plan);
 const terminals=useMemo(()=>airTerminals(project,vent),[project,vent]);
 if(r.status!=='calculated')return null;
 return <group userData={{climateView:'room-mean-not-cfd'}}>
  {mode!=='heat'&&terminals.filter(t=>t.ready&&t.branch.flowM3h>0).map(t=>{const b=t.branch,[x,y,z]=b.terminalPoint,supply=b.purpose==='supply',from=supply?y-.08:y-.75,to=supply?y-.75:y-.08,tint=supply?'#79c3cc':'#d1a976',selected=selection?.type==='route'&&selection.id===b.routeId||selection?.type==='equipment'&&selection.id===b.terminalId;
   const guides=mode==='combined'?[[[x,from,z],[x,to,z]]]:terminalDirectionGuides(project,t);
   if(!guides.length)return null;
   const main=guides[0],tip=main.at(-1),prev=main.at(-2),direction=new THREE.Vector3(...tip).sub(new THREE.Vector3(...prev)).normalize(),rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
   const pick=event=>{event.stopPropagation();onSelect?.({type:'equipment',id:b.terminalId});};
   return <group key={'terminal:'+b.routeId} userData={{terminalAir:b.terminalId,routeId:b.routeId,purpose:b.purpose,flowM3h:b.flowM3h,prescribed:true,selectionTarget:{type:'equipment',id:b.terminalId,label:t.item.name}}}>
    {guides.map((points,i)=><Line key={i} points={points} color={tint} lineWidth={selected?2.5:1.5} transparent opacity={selected?.85:.5} raycast={()=>null}/>)}
    <mesh position={tip} quaternion={rotation} raycast={()=>null}><coneGeometry args={[.03,.08,10]}/><meshBasicMaterial color={tint} transparent opacity={.8}/></mesh>
    {mode!=='combined'&&<mesh position={[x,t.item.position[1]-.045,z]} onClick={pick}><sphereGeometry args={[selected?.025:.016,16,12]}/><meshBasicMaterial color={selected?'#d9bd88':tint}/></mesh>}
    {selected&&<Html position={[x,t.item.position[1]-.25,z]} center zIndexRange={[5,0]} style={{pointerEvents:'none'}}><div className="air-hotspot-label climate-scene-label"><i/>{supply?'Приток':'Вытяжка'} · {b.flowM3h} м³/ч<small>задано</small></div></Html>}
   </group>;})}
  {mode!=='air'&&r.rooms.map(z=>{const room=plan.floorSurfaces.find(a=>a.id===z.roomId);if(!room)return null;const x=room.contour.reduce((s,p)=>s+p.x,0)/room.contour.length,zp=room.contour.reduce((s,p)=>s+p.z,0)/room.contour.length;return <Html key={z.roomId} position={[x,.4,zp]} center zIndexRange={[5,0]} style={{pointerEvents:'none'}}><div className="climate-scene-label air-scene-label climate-room-value" title={room.name}>{z.temperatureC.toFixed(1)} °C<small>средняя</small></div></Html>;})}
  {mode!=='heat'&&r.doors.filter(d=>d.flowM3h>.01).map(d=>{const j=joints.find(j=>j.openingId===d.openingId);if(!j)return null;const x=(j.start.x+j.end.x)/2,z=(j.start.z+j.end.z)/2,nx=-(j.end.z-j.start.z)/j.widthM,nz=(j.end.x-j.start.x)/j.widthM,sign=d.fromRoomId===j.sides[0].room.id?1:-1;
   const direction=new THREE.Vector3(nx*sign,0,nz*sign),rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
   return <group key={d.openingId} userData={{airTransfer:d.openingId,flowM3h:d.flowM3h,fromRoomId:d.fromRoomId,toRoomId:d.toRoomId}}><Line points={[[x-nx*sign*.5,1.15,z-nz*sign*.5],[x+nx*sign*.5,1.15,z+nz*sign*.5]]} color="#c6ae7c" lineWidth={2} transparent opacity={.6} raycast={()=>null}/><mesh position={[x+nx*sign*.45,1.15,z+nz*sign*.45]} quaternion={rotation} raycast={()=>null}><coneGeometry args={[.045,.12,10]}/><meshBasicMaterial color="#c6ae7c"/></mesh>{selection?.type==='door'&&selection.id===d.openingId&&<Html center position={[x,1.45,z]} zIndexRange={[5,0]} style={{pointerEvents:'none'}}><div className="climate-scene-label">{d.flowM3h.toFixed(1)} м³/ч</div></Html>}</group>;
  })}
 </group>;
}
