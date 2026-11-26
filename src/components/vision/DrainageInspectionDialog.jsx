import {useEffect, useMemo, useRef, useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import EquipmentScene from './EquipmentScene.jsx';
import {equipmentPorts} from './equipmentModel.js';
import {FrameFragment} from './MountingInspectionDialog.jsx';
import {useSceneTouch} from './sceneInput.js';
import './MountingNodePanel.css';
import './DrainageNodePanel.css';

const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
function DrainSegment({row,segment,index,active,onSelect}){
  const data=useMemo(()=>{
    const a=new THREE.Vector3(...row.route.points[index]),b=new THREE.Vector3(...row.route.points[index+1]),direction=b.clone().sub(a),length=direction.length();
    return {position:a.clone().add(b).multiplyScalar(.5),length,quaternion:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize())};
  },[row,index]);
  if(data.length<1e-7)return null;
  // Schematic diameter, NOT the mounting envelope/outer diameter of a product.
  const radius=Number.isFinite(row.route.diameterMm)?row.route.diameterMm/2000:.008;
  const color=row.errors.length?'#d87c67':row.route.purpose==='condensate-pumped'?'#d6ac66':'#689f9b';
  return <group position={data.position} quaternion={data.quaternion} userData={{drainageSegment:true,routeId:row.id,index,start:row.route.points[index],end:row.route.points[index+1],slopePct:segment.slopePct,radiusM:radius,diameterKnown:Number.isFinite(row.route.diameterMm)}} onClick={e=>{e.stopPropagation();onSelect(row.id);}}>
    <mesh><cylinderGeometry args={[radius,radius,data.length,16]}/><meshStandardMaterial color={active?'#f3cf90':color} roughness={.45}/></mesh>
    <mesh position={[0,data.length*.15,0]}><coneGeometry args={[Math.max(radius*2.2,.025),Math.min(.12,data.length*.22),16]}/><meshStandardMaterial color={active?'#ffe3ad':color}/></mesh>
  </group>;
}
export default function DrainageInspectionDialog({node,onClose,onNavigate,onSceneReady}){
  const dialog=useRef(null),fragment=useRef(null),controls=useRef(null),touch=useSceneTouch();
  const [bodies,setBodies]=useState(true),[routeId,setRouteId]=useState(node.routes[0]?.id);
  const row=node.routes.find(r=>r.id===routeId)||node.routes[0];
  const close=useRef(onClose);close.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement;dialog.current?.focus();
    const key=e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();close.current();}
      if(e.key==='Tab'){
        const targets=[...(dialog.current?.querySelectorAll('button:not(:disabled)')||[])],first=targets[0],last=targets.at(-1),active=document.activeElement;
        if(!targets.includes(active)||(e.shiftKey?active===first:active===last)){e.preventDefault();(e.shiftKey?last:first)?.focus();}
      }
    };
    document.addEventListener('keydown',key,true);
    return ()=>{document.removeEventListener('keydown',key,true);if(previous?.isConnected)previous.focus();};
  },[]);
  return <div className="mn-inspection-backdrop" onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)onClose();}}><section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Узел отвода в 3D" data-testid="drainage-inspection" className="mn-inspection-dialog dn-inspection">
    <header><div><strong>Узел отвода · реальные подключения</strong><small>Стрелки — сохранённое направление линии. Осмотр не меняет модель.</small></div><button type="button" className="vw-button" aria-label="Закрыть узел отвода" onClick={onClose}>×</button></header>
    <div className="dn-scene-toolbar"><button type="button" className="vw-button" aria-pressed={bodies} data-testid="drainage-bodies" onClick={()=>setBodies(v=>!v)}>{bodies?'Скрыть корпуса · увидеть порты':'Показать корпуса'}</button></div>
    <div className="mn-inspection-canvas"><Canvas dpr={touch?1:[1,1.5]} camera={{position:[2,2,2],near:.001,far:100,fov:40}} onCreated={onSceneReady}>
      <color attach="background" args={['#ded8cb']}/><ambientLight intensity={1.8}/><directionalLight position={[2,5,4]} intensity={2}/>
      <group ref={fragment} userData={{drainageNode:true,routeIds:node.routes.map(r=>r.id),state:node.state}}>
        <EquipmentScene equipment={node.items.map(e=>e.item)} showBodies={bodies}/>
        {node.items.flatMap(e=>equipmentPorts(e.item).filter(p=>p.system==='sewer').map(p=><mesh key={e.id+':'+p.id} position={p.point} userData={{drainagePort:true,equipmentId:e.id,portId:p.id,point:p.point}}><sphereGeometry args={[.026,16,16]}/><meshStandardMaterial color="#f0d09b"/></mesh>))}
        {node.routes.map(r=>r.source.showerId&&r.source.point?<mesh key={'shower:'+r.id} position={r.source.point} userData={{drainageShower:true,showerId:r.source.showerId,point:r.source.point}}><sphereGeometry args={[.026,16,16]}/><meshStandardMaterial color="#f0d09b"/></mesh>:null)}
        {node.routes.flatMap(r=>r.segments.map((s,index)=><DrainSegment key={r.id+':'+index} row={r} segment={s} index={index} active={r.id===row?.id} onSelect={setRouteId}/>))}
      </group>
      <OrbitControls ref={controls} makeDefault touches={{ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}}/><FrameFragment fragment={fragment} controls={controls} modelKey={node}/>
    </Canvas></div>
    <footer><div className="dn-line-picker" aria-label="Линии узла">{node.routes.map(r=><button type="button" key={r.id} data-drainage-line={r.id} aria-pressed={row?.id===r.id} onClick={()=>setRouteId(r.id)}>{r.name}</button>)}</div>
      {row?.errors.length>0&&<div className="dn-errors" role="status">{row.errors.map(m=><p key={m}>{m}</p>)}</div>}
      {row&&<><strong>{row.purposeName} · {fmt(row.lengthM)} м</strong><p>{row.source.label} → {row.destination.label}</p><p>{row.segments.map(s=>`${s.index+1}: ${s.slopePct===null?'вертикаль':fmt(s.slopePct)+' %'}`).join(' · ')}. Измеренный профиль, не нормативная проверка.</p><button type="button" className="vw-button" data-testid="drainage-edit-route" onClick={()=>{onClose();onNavigate({type:'route',id:row.id});}}>Выбрать эту трассу в проекте</button></>}
      {row?.liftM!==null&&row?.liftM!==undefined&&<p>Подъём выше выхода насоса: {fmt(row.liftM)} м. Это только геометрия: требуемый напор с потерями не рассчитан.</p>}
      <p>Корпуса — проектные габариты, не выбранные изделия. Труба показана по заданному диаметру; без диаметра — условная линия. {touch?'Один палец — вращение · два — масштаб и сдвиг.':'Мышь — вращение · колесо — масштаб · правая кнопка — сдвиг.'}</p>
    </footer>
  </section></div>;
}
