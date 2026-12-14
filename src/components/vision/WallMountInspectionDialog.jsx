import {useEffect,useRef,useMemo,useLayoutEffect} from 'react';
import {Canvas,useThree} from '@react-three/fiber';
import {OrbitControls,Edges} from '@react-three/drei';
import * as THREE from 'three';
import {wallMountInspection} from './wallMountInspection.js';
import './WallRouteBinding.css';
const colors=['#b7b19f','#929e9c','#c5bfae','#84999b'];
function FrameWallMount({data}) {
  const {camera,size}=useThree();
  useLayoutEffect(()=>{
    const target=new THREE.Vector3(0,0,(data.minNormal+data.maxNormal)/2),direction=new THREE.Vector3(.7,.35,1.5).normalize();
    const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),direction).normalize(),up=new THREE.Vector3().crossVectors(direction,right).normalize();
    const tan=Math.tan(camera.fov*Math.PI/360),aspect=size.width/Math.max(1,size.height);
    let distance=data.span*.3;
    for(const x of [data.from-data.centreU,data.to-data.centreU])for(const y of [data.bottom-data.centreY,data.top-data.centreY])for(const z of [data.minNormal,data.maxNormal]){
      const p=new THREE.Vector3(x,y,z).sub(target),depth=p.dot(direction);
      distance=Math.max(distance,depth+Math.abs(p.dot(right))/(tan*aspect*.82),depth+Math.abs(p.dot(up))/(tan*.82));
    }
    camera.position.copy(target).addScaledVector(direction,distance);camera.lookAt(target);camera.far=Math.max(100,distance+data.span*10);camera.updateProjectionMatrix();
  },[camera,size.width,size.height,data]);
  return null;
}
export function WallMountFragment({preview:p,data}) {
  const pipe=useMemo(()=>{const a=new THREE.Vector3(...data.start),b=new THREE.Vector3(...data.end),dir=b.clone().sub(a);return {position:a.clone().add(b).multiplyScalar(.5),length:dir.length(),quaternion:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize())};},[data]);
  const color=p.status==='geometry-fit'?'#53d1b0':p.status==='conflict'?'#e58c64':'#e9bd6d';
  return <group userData={{wallMountInspection:true,routeId:p.routeId,wallId:p.wall.id,faceId:p.face.id}}>
    {data.cells.map((c,i)=><mesh key={i} userData={{wallMountLayer:c.layerId}} position={[(c.from+c.to)/2-data.centreU,(c.bottom+c.top)/2-data.centreY,(c.innerMm+c.outerMm)/2000]}>
      <boxGeometry args={[c.to-c.from,c.top-c.bottom,(c.outerMm-c.innerMm)/1000]}/><meshStandardMaterial color={colors[p.rows.findIndex(r=>r.id===c.layerId)%colors.length]} roughness={.9}/><Edges color="#68726e" threshold={20}/>
    </mesh>)}
    <mesh position={pipe.position} quaternion={pipe.quaternion} userData={{wallMountEnvelope:true,radiusM:p.radiusM,start:p.start,end:p.end,status:p.status}}><capsuleGeometry args={[p.radiusM,pipe.length,6,24]}/><meshStandardMaterial color={color} roughness={.35} transparent opacity={.8}/></mesh>
  </group>;
}
export default function WallMountInspectionDialog({preview,onClose,onSceneReady}) {
  const dialog=useRef(null),data=useMemo(()=>wallMountInspection(preview),[preview]);
  useEffect(()=>{
    const previous=document.activeElement;dialog.current?.focus();
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}if(e.key==='Tab'){e.preventDefault();dialog.current?.querySelector('button')?.focus();}};
    document.addEventListener('keydown',key,true);
    return ()=>{document.removeEventListener('keydown',key,true);previous?.focus();};
  },[onClose]);
  if(!data)return null;
  const s=data.span,normal=(data.minNormal+data.maxNormal)/2;
  return <div className="wall-mount-backdrop" onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)onClose();}}><section className="wall-mount-dialog" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Локальный срез монтажа стены" data-testid="wall-mount-dialog">
    <header><div><strong>{preview.face.roomName} · участок стены</strong><small>Срез для осмотра · проект не изменяется</small></div><button type="button" className="vw-button" aria-label="Закрыть срез стены" onClick={onClose}>×</button></header>
    <div className="wall-mount-canvas"><Canvas camera={{position:[s*.7,s*.35,normal+s*1.5],near:.001,far:100,fov:40}} onCreated={onSceneReady}>
      <color attach="background" args={['#ded8cb']}/><ambientLight intensity={1.8}/><directionalLight position={[2,3,4]} intensity={2}/><WallMountFragment preview={preview} data={data}/><FrameWallMount data={data}/><OrbitControls makeDefault target={[0,0,normal]} minDistance={s*.25} maxDistance={s*10}/>
    </Canvas></div>
    <footer><p>{preview.status==='geometry-fit'?'Зелёный — габарит с резервом помещается в описанную борозду.':'Красный/янтарный — конфликт либо недостаточно данных.'}</p><p>Размеры настоящие; борозда раскрыта только в этом просмотре. Круглая оболочка включает заданный резерв, не изображает конкретное изделие. Колесо — масштаб, мышь — вращение.</p></footer>
  </section></div>;
}
