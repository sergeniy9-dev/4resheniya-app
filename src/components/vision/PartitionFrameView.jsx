import {useLayoutEffect,useMemo,useRef} from 'react';
import * as THREE from 'three';
import {partitionFrameDetails} from './partitionFrame.js';
import {partitionInsulation} from './partitionInsulation.js';
import {cutWallParts} from './wallInspectionCut.js';
function Fasteners({group,positions,selected}) {
  const ref=useRef();
  const screw=group.kind==='screw';
  useLayoutEffect(()=>{
    const matrix=new THREE.Matrix4();
    positions.forEach(({point,side},index)=>{
      matrix.makeRotationZ(screw?-side*Math.PI/2:0);
      matrix.setPosition(...point);
      ref.current.setMatrixAt(index,matrix);
    });
    ref.current.instanceMatrix.needsUpdate=true;
    ref.current.computeBoundingSphere();
  },[positions,screw]);
  const color=screw?(selected?'#63e2cf':'#383b3e'):'#ffc37b';
  return <instancedMesh ref={ref} args={[undefined,undefined,positions.length]} raycast={()=>null}
    userData={{partitionFastener:group.id,mountedCount:group.count}}>
    {screw?<latheGeometry args={[[new THREE.Vector2(0,-.024),new THREE.Vector2(.00165,-.019),
      new THREE.Vector2(.00165,0),new THREE.Vector2(.00365,.0014),new THREE.Vector2(.00365,.0028),new THREE.Vector2(0,.0028)],8]}/>:
      <cylinderGeometry args={[.0045,.0045,.004,8]}/>}
    <meshStandardMaterial color={color} emissive={selected?color:'#000000'} emissiveIntensity={selected?.28:0} roughness={.55}/>
  </instancedMesh>;
}
function Plate({position,size}) {return <mesh position={position} userData={{partitionProfile:true}}><boxGeometry args={size}/><meshStandardMaterial color="#9ba7b2" metalness={.7} roughness={.45}/></mesh>;}
export default function PartitionFrameView({wall,height,openings,selected,inspectionWindow=null,removeInsulation=false,xray=false,explodeGap=0,fastenerFilter='all',frameDetails}) {
  const model=useMemo(()=>frameDetails??partitionFrameDetails(wall,height,openings),[frameDetails,wall,height,openings]);
  const fixing=model.anchorage,nodes=model.openingNodes,cut=model.sheathing;
  if(model.status!=='layout'&&cut?.status!=='geometry'&&fixing.status!=='positions'&&!nodes.some(n=>n.quantity))return null;
  const width=wall.frameAssembly.profileMm/1000,t=.0006,length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
  const tracks=fixing.status==='positions'?fixing.pieces.map(p=>({id:p.id,y:p.base==='floor'?.02:height-.02,length:(p.toMm-p.fromMm)/1000,z:(p.toMm+p.fromMm)/2000-length/2,base:p.base})):model.tracks;
  return <group userData={{partitionFrameWallId:wall.id}}>
    {partitionInsulation(wall,height,openings)?.pieces.flatMap(p=>cutWallParts([{from:p.from+length/2,to:p.to+length/2,y:p.bottom,h:p.top-p.bottom}],removeInsulation?inspectionWindow:null).map((q,i)=><mesh key={`${p.id}:${i}`} position={[explodeGap,q.y+q.h/2,(q.from+q.to)/2-length/2]}><boxGeometry args={[wall.frameAssembly.insulation.thicknessMm/1000,q.h,q.to-q.from]}/><meshStandardMaterial color="#b8aa76" roughness={1}/></mesh>))}
    {nodes.flatMap(({fixing:b})=>b.items.map(item=><group key={item.id} position={[0,item.y,item.z]}>
      <Plate position={[0,item.base==='floor'?b.config.thicknessMm/2000:-b.config.thicknessMm/2000,-b.config.footMm/2000]} size={[b.config.widthMm/1000,b.config.thicknessMm/1000,b.config.footMm/1000]}/>
      <Plate position={[0,(item.base==='floor'?1:-1)*b.config.heightMm/2000,0]} size={[b.config.widthMm/1000,b.config.heightMm/1000,b.config.thicknessMm/1000]}/>
    </group>))}
    {nodes.filter(n=>n.quantity).flatMap(n=>n.jambs.map((j,index)=><group key={j.id} position={[0,(j.bottom+j.top)/2,j.z]}>
      <Plate position={[0,0,index===0?-.025:.025]} size={[width,j.top-j.bottom,.002]}/>
      {[-1,1].map(side=><Plate key={side} position={[side*(width/2-.001),0,0]} size={[.002,j.top-j.bottom,.05]}/>)}
    </group>))}
    {nodes.filter(n=>n.lintel).map(n=><group key={`${n.openingId}:lintel`} position={[0,n.lintel.y,n.lintel.z]}>
      <Plate position={[0,-.02,0]} size={[width,.0006,n.lintel.length]}/>
      {[-1,1].map(side=><Plate key={side} position={[side*(width/2-.0003),0,0]} size={[.0006,.04,n.lintel.length]}/>)}
    </group>)}
    {(cut?.studs||model.studs).map(s=><group key={s.id} position={[0,(s.bottom+s.top)/2,s.z]}>
      <Plate position={[0,0,-.025]} size={[width,s.top-s.bottom,t]}/>
      {[-1,1].map(side=><Plate key={side} position={[side*(width/2-t/2),0,0]} size={[t,s.top-s.bottom,.05]}/>)}
    </group>)}
    {tracks.map(p=><group key={p.id} position={[0,p.y,p.z||0]}>
      <Plate position={[0,p.base==='floor'||p.id==='pn:bottom'?-.02:.02,0]} size={[width,t,p.length]}/>
      {[-1,1].map(side=><Plate key={side} position={[side*(width/2-t/2),0,0]} size={[t,.04,p.length]}/>)}
    </group>)}
    {(cut?.pieces||model.sheets).flatMap(s=>cutWallParts([{from:s.fromMm/1000,to:s.toMm/1000,y:s.bottomMm/1000,h:(s.topMm-s.bottomMm)/1000}],inspectionWindow).map((q,i)=><mesh key={`${s.id}:${i}`} position={[s.side*(width/2+.00625+explodeGap*(s.side>0&&wall.frameAssembly.insulation?2:1)),q.y+q.h/2,(q.from+q.to)/2-length/2]}>
      <boxGeometry args={[.0125,q.h,q.to-q.from]}/>
      <meshStandardMaterial color="#dad7c9" transparent={xray} opacity={xray?.07:1} depthWrite={!xray} polygonOffset={!xray} polygonOffsetFactor={-1} polygonOffsetUnits={-1}/>
    </mesh>))}
    {fastenerFilter!=='off'&&model.fasteners.flatMap(group=>{
      if(fastenerFilter!=='all'&&fastenerFilter!==group.id)return [];
      if(group.kind==='screw'&&explodeGap)return [];
      const positions=inspectionWindow&&group.kind==='screw'?group.positions.filter(({point:[,y,z]})=>
        z+length/2<inspectionWindow.from||z+length/2>inspectionWindow.to||y<inspectionWindow.bottom||y>inspectionWindow.top
      ):group.positions;
      return positions.length?[<Fasteners key={group.id} group={group} positions={positions} selected={selected}/>]:[];
    })}
  </group>;
}
