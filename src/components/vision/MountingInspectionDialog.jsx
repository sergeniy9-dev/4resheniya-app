import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Canvas, useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import FloorMountSectionScene from './FloorMountSectionScene.jsx';
import {WallMountFragment} from './WallMountInspectionDialog.jsx';
import {floorMountInspection,floorMountLongitudinalCut} from './floorMountInspection.js';
import {wallMountInspection} from './wallMountInspection.js';
import {useSceneTouch} from './sceneInput.js';

export function FrameFragment({fragment, controls, modelKey}) {
  const {camera, size} = useThree();
  useLayoutEffect(() => {
    const box = new THREE.Box3().setFromObject(fragment.current);
    if(box.isEmpty())return;
    const target = box.getCenter(new THREE.Vector3()), direction = new THREE.Vector3(.8, .55, 1.2).normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), direction).normalize(), up = new THREE.Vector3().crossVectors(direction, right).normalize();
    const tan = Math.tan(camera.fov * Math.PI / 360), aspect = size.width / Math.max(1, size.height);
    let distance = .1;
    for(const x of [box.min.x, box.max.x])for(const y of [box.min.y, box.max.y])for(const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).sub(target), depth = p.dot(direction);
      distance = Math.max(distance, depth + Math.abs(p.dot(right)) / (tan * aspect * .8), depth + Math.abs(p.dot(up)) / (tan * .8));
    }
    camera.position.copy(target).addScaledVector(direction, distance); camera.lookAt(target);
    camera.far = Math.max(100, distance * 10); camera.updateProjectionMatrix();
    if(controls.current){controls.current.target.copy(target); controls.current.minDistance = distance * .12; controls.current.maxDistance = distance * 8; controls.current.update();}
  }, [camera, size.width, size.height, fragment, controls, modelKey]);
  return null;
}
function FloorEnvelope({preview:p}) {
  const pipe = useMemo(() => {const a = new THREE.Vector3(...p.start), b = new THREE.Vector3(...p.end), dir = b.clone().sub(a); return {position: a.clone().add(b).multiplyScalar(.5), length: dir.length(), quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())};}, [p]);
  return <mesh position={pipe.position} quaternion={pipe.quaternion} userData={{mountingEnvelope:true,routeId:p.routeId,start:p.start,end:p.end,radiusM:p.radiusM,status:p.status}}><capsuleGeometry args={[p.radiusM, pipe.length, 6, 24]}/><meshStandardMaterial color={p.status === 'geometry-fit' ? '#53d1b0' : p.status === 'conflict' ? '#e58c64' : '#e9bd6d'} transparent opacity={.9} roughness={.4}/></mesh>;
}

export default function MountingInspectionDialog({node, onClose, onSceneReady}) {
  const dialog = useRef(null), fragment = useRef(null), controls = useRef(null), touch = useSceneTouch();
  const [longitudinal,setLongitudinal]=useState(true);
  const data = useMemo(() => node.kind === 'floor' ? floorMountInspection(node.report) : wallMountInspection(node.report), [node]);
  const section=useMemo(()=>node.kind==='floor'&&data&&longitudinal?floorMountLongitudinalCut(data,node.start,node.end):data,[data,node,longitudinal]);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement; dialog.current?.focus();
    const key = e => {
      // Modal inspection must not trigger workspace movement or history keys.
      e.stopPropagation();
      if(e.key === 'Escape'){e.preventDefault(); e.stopPropagation(); close.current();}
      if(e.key === 'Tab'){
        const buttons = [...(dialog.current?.querySelectorAll('button:not(:disabled)') || [])];
        const first = buttons[0], last = buttons.at(-1), active = document.activeElement;
        if(!buttons.includes(active) || (e.shiftKey ? active === first : active === last)){
          e.preventDefault(); (e.shiftKey ? last : first)?.focus();
        }
      }
    };
    document.addEventListener('keydown', key, true);
    return () => {document.removeEventListener('keydown', key, true); previous?.focus();};
  }, []);
  if(!data)return null;
  return <div className="mn-inspection-backdrop" onClick={e => {e.stopPropagation(); if(e.target === e.currentTarget)onClose();}}><section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Монтажный узел в 3D" data-testid="mounting-inspection" className="mn-inspection-dialog">
    <header><div><strong>{node.name} · участок {node.index + 1}</strong><small>{node.hostName} · {node.layerName}</small></div><button type="button" className="vw-button" aria-label="Закрыть монтажный узел" onClick={onClose}>×</button></header>
    <div className="mn-inspection-canvas"><Canvas dpr={touch ? 1 : [1, 1.5]} camera={{position:[2, 2, 2],near:.001,far:100,fov:40}} onCreated={onSceneReady}>
      <color attach="background" args={['#ded8cb']}/><ambientLight intensity={1.8}/><directionalLight position={[2, 3, 4]} intensity={2}/>
      <group ref={fragment} userData={{mountingNodeId:node.id,status:node.state,longitudinal:node.kind==='floor'&&longitudinal}}>{node.kind === 'floor' ? <><FloorMountSectionScene section={section} solid/><FloorEnvelope preview={node.report}/></> : <WallMountFragment preview={node.report} data={data}/>}</group>
      <OrbitControls ref={controls} makeDefault touches={{ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}}/>
      <FrameFragment fragment={fragment} controls={controls} modelKey={section}/>
    </Canvas></div>
    <footer data-state={node.state}>{node.kind==='floor'&&<button type="button" className="vw-button" data-testid="mounting-longitudinal" aria-pressed={longitudinal} onClick={()=>setLongitudinal(v=>!v)}>{longitudinal?'Продольный разрез · показать полный фрагмент':'Полный фрагмент · раскрыть продольный разрез'}</button>}<p><strong>{node.stateName}</strong></p><p>{node.message}</p><p>Реальные размеры слоёв и сохранённые координаты. Оболочка включает резерв, это не модель выбранного фитинга. Вырез только для осмотра: проект и количества не меняются.</p><p>{touch ? 'Один палец — вращение · два — масштаб и сдвиг.' : 'Мышь — вращение · колесо — масштаб · правая кнопка — сдвиг.'} Escape — закрыть.</p></footer>
  </section></div>;
}
