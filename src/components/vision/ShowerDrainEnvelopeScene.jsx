import {useMemo} from 'react';
import * as THREE from 'three';
function Leg({a,b,radius,color,wire=false,opacity=1,kind}){
 const layout=useMemo(()=>{const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start);return {length:direction.length(),position:start.add(end).multiplyScalar(.5),quaternion:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize())};},[a,b]);
 if(layout.length<1e-7||!Number.isFinite(radius)||radius<=0)return null;
 return <mesh position={layout.position} quaternion={layout.quaternion} userData={{drainEnvelopePart:kind,radiusM:radius}} renderOrder={1002} raycast={()=>null}><cylinderGeometry args={[radius,radius,layout.length,20,1]}/><meshBasicMaterial color={color} wireframe={wire} transparent opacity={opacity} depthTest={false} depthWrite={false}/></mesh>;
}
export default function ShowerDrainEnvelopeScene({report:r,origin=[0,0,0]}){
 if(!r?.protectedRadiusM||r.prefix.length<2)return null;
 const points=r.prefix.map(p=>p.map((v,k)=>v-origin[k])),color=r.status==='error'?'#e88d80':r.status==='geometry-checked'?'#7dbd9c':'#d5b477';
 return <group userData={{drainEnvelopeGeometry:true}}>{points.slice(1).map((b,i)=><group key={i}>
  <Leg a={points[i]} b={b} radius={r.pipeRadiusM} color="#a6b4b9" kind="pipe"/>
  {r.protectedRadiusM>r.pipeRadiusM+1e-7&&<Leg a={points[i]} b={b} radius={r.protectedRadiusM} color="#87bbc9" opacity={.3} kind="protection"/>}
  <Leg a={points[i]} b={b} radius={r.reserveRadiusM} color={color} opacity={.45} wire kind="reserve"/>
 </group>)}</group>;
}
