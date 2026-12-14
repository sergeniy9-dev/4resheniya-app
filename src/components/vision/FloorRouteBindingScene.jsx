import {useMemo} from 'react';
import * as THREE from 'three';
import {Line} from '@react-three/drei';
// A conservative capsule includes the specified reserve, at physical model Y.
// Depth-disabled inspection is explicitly an overlay, not a moved solid pipe.
export default function FloorRouteBindingScene({preview}) {
  const p=preview;
  const data=useMemo(()=>{
    if(!p?.start||!p?.end||!Number.isFinite(p.radiusM)||p.radiusM<=0)return null;
    const a=new THREE.Vector3(...p.start),b=new THREE.Vector3(...p.end),d=b.clone().sub(a);
    if(d.length()<1e-7)return null;
    return {centre:a.clone().add(b).multiplyScalar(.5),length:d.length(),rotation:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())};
  },[p]);
  if(!data)return null;
  const color=p.status==='geometry-fit'?'#53d1b0':p.status==='conflict'?'#e58c64':'#e9bd6d';
  return <group position={[0,p.sceneOffsetY||0,0]} raycast={()=>null} userData={{floorBindingPreview:true,routeId:p.routeId,index:p.index,status:p.status,start:p.start,end:p.end,radiusM:p.radiusM,sceneOffsetY:p.sceneOffsetY||0}}>
    <mesh position={data.centre} quaternion={data.rotation} renderOrder={1100} raycast={()=>null}><capsuleGeometry args={[p.radiusM,data.length,4,12]}/><meshBasicMaterial color={color} transparent opacity={.3} depthTest={false} depthWrite={false}/></mesh>
    <Line points={[p.start,p.end]} color={color} lineWidth={3} depthTest={false} depthWrite={false} renderOrder={1101} raycast={()=>null}/>
  </group>;
}
