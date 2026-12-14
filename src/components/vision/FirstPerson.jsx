import { useEffect, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { moveFirstPerson, planCenterOffset, roomWalkStart, walkFloorHeight } from './firstPersonNavigation.js';
import {useSceneTouch} from './sceneInput.js';
import './TouchNavigation.css';

const EYE = 1.65;
const SENSITIVITY = 0.003;

const KEYS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
};
const movementKeys = new Set([...Object.values(KEYS).flat(), 'ShiftLeft', 'ShiftRight']);

export function FirstPerson({ plan, equipment = [], showers = [], speed = 2.2, roomId='',onPosition, walkFocus=null, navigationPaused=false, getObstacles, targetLabel='', onOverview }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const [locked, setLocked] = useState(false);
  const [lockError, setLockError] = useState('');
  const lockUnavailable = useRef(false);
  const pressed = useRef(new Set());
  const touchMode=useSceneTouch();
  const touchMove=useRef({x:0,y:0});
  const lookPointer=useRef(null),stickPointer=useRef(null);
  const [stick,setStick]=useState({x:0,y:0});
  const stopStick=()=>{touchMove.current={x:0,y:0};stickPointer.current=null;setStick({x:0,y:0});};
  const yaw = useRef(0);
  const pitch = useRef(0);
  const bounds = useRef({ minX: -2, maxX: 2, minZ: -2, maxZ: 2 });
  const geometryKey = plan.walls.map(wall => [wall.id, wall.x1, wall.z1, wall.x2, wall.z2].join(':')).join('|');

  useEffect(() => {
    const xs = plan.walls.flatMap(w => [w.x1, w.x2]);
    const zs = plan.walls.flatMap(w => [w.z1, w.z2]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const offset = planCenterOffset(plan);
    bounds.current = { minX: minX - offset.x + .25, maxX: maxX - offset.x - .25, minZ: minZ - offset.z + .25, maxZ: maxZ - offset.z - .25 };
    const roomBounds=room=>{const xs=room.contour?.map(p=>p.x)||[],zs=room.contour?.map(p=>p.z)||[];return {w:Math.max(...xs)-Math.min(...xs),h:Math.max(...zs)-Math.min(...zs)};};
    const rooms=[...(plan.floorSurfaces||[])].filter(r=>r.contour?.length).sort((a,b)=>{const aa=roomBounds(a),bb=roomBounds(b);return bb.w*bb.h-aa.w*aa.h;});
    let entry;
    for(const room of rooms){const start=roomWalkStart(plan,room,equipment,.18,showers);if(start){entry={room,start};break;}}
    camera.position.set(entry?entry.start.x-offset.x:minX-offset.x+.65,EYE,entry?entry.start.z-offset.z:minZ-offset.z+.65);
    yaw.current = entry&&roomBounds(entry.room).w>roomBounds(entry.room).h?-Math.PI/2:Math.PI;
    pitch.current = 0;
    invalidate();
  }, [geometryKey, camera, invalidate]);

  useEffect(()=>{
    if(!roomId)return;
    const room=plan.floorSurfaces?.find(r=>r.id===roomId);
    const start=roomWalkStart(plan,room,equipment,.18,showers);
    if(!start)return; // Keep the previous position rather than enter an obstacle.
    const offset=planCenterOffset(plan);
    camera.position.set(start.x-offset.x,EYE,start.z-offset.z);
    pressed.current.clear();pitch.current=0;
    invalidate();
  },[roomId,geometryKey,camera,invalidate]);

  useEffect(()=>{
    const focusPoint=walkFocus?.point;
    if(focusPoint?.length!==3||!focusPoint.every(Number.isFinite))return;
    const offset=planCenterOffset(plan),room=plan.floorSurfaces?.find(r=>r.id===roomId),start=roomWalkStart(plan,room,
      getObstacles?[...equipment,...getObstacles()]:equipment,.18,showers,focusPoint,walkFocus.start);
    if(start)camera.position.set(start.x-offset.x,EYE+walkFloorHeight(showers,start.x,start.z,plan),start.z-offset.z);
    // Frame the connection in the upper part of the view, keeping the interior
    // visible below it. This changes the camera only, never the terminal datum.
    const aimY=focusPoint[1]>EYE+.5?focusPoint[1]-.6:focusPoint[1];
    const dx=focusPoint[0]-offset.x-camera.position.x,dz=focusPoint[2]-offset.z-camera.position.z,dy=aimY-camera.position.y;
    yaw.current=Math.atan2(-dx,-dz);
    pitch.current=Math.max(-Math.PI/2.5,Math.min(Math.PI/2.5,Math.atan2(dy,Math.hypot(dx,dz))));
    pressed.current.clear();
    invalidate();
  },[walkFocus,camera,invalidate]);

  useEffect(()=>{
    stopStick();pressed.current.clear();
    if(navigationPaused)return;
    const canvas=gl.domElement;
    const previousTabIndex=canvas.getAttribute('tabindex');
    const previousLabel=canvas.getAttribute('aria-label');
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','Прогулка в 3D. Нажатие на сцену — свободный взгляд мышью. WASD — движение, E — действие, Escape — освободить мышь.');
    const stopLook=()=>{
      const pointer=lookPointer.current;
      lookPointer.current=null;
      delete canvas.dataset.walkLooking;
      if(pointer&&canvas.hasPointerCapture?.(pointer.id))canvas.releasePointerCapture(pointer.id);
    };
    const stop=()=>{pressed.current.clear();stopLook();stopStick();};
    const begin=e=>{
      const mouse=e.pointerType==='mouse';
      if(mouse)canvas.focus({preventScroll:true});
      if(mouse&&e.button===0&&document.pointerLockElement!==canvas&&!lockUnavailable.current){
        e.preventDefault();e.stopImmediatePropagation();
        const failed=()=>{lockUnavailable.current=true;setLockError('Свободный взгляд недоступен здесь · ПКМ — осмотр');};
        try{if(!canvas.requestPointerLock)failed();else canvas.requestPointerLock()?.catch?.(failed);}catch{failed();}
        return;
      }
      if((mouse&&e.button!==2)||lookPointer.current)return;
      if(mouse)e.preventDefault();
      lookPointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,mouse};
      if(mouse)canvas.dataset.walkLooking='true';
      canvas.setPointerCapture?.(e.pointerId);
    };
    const move=e=>{
      if(document.pointerLockElement===canvas){
        yaw.current-=e.movementX*SENSITIVITY;
        pitch.current=Math.max(-Math.PI/2.5,Math.min(Math.PI/2.5,pitch.current-e.movementY*SENSITIVITY));
        invalidate();return;
      }
      const p=lookPointer.current;if(p?.id!==e.pointerId)return;
      if(p.mouse&&!(e.buttons&2)){stopLook();return;}
      yaw.current-=(e.clientX-p.x)*SENSITIVITY;
      pitch.current=Math.max(-Math.PI/2.5,Math.min(Math.PI/2.5,pitch.current-(e.clientY-p.y)*SENSITIVITY));
      p.x=e.clientX;p.y=e.clientY;
      invalidate();
    };
    const end=e=>{if(lookPointer.current?.id===e.pointerId)stopLook();};
    const contextMenu=e=>e.preventDefault();
    const keyDown=e=>{
      if(e.code==='Escape'){stop();if(document.pointerLockElement===canvas)document.exitPointerLock();canvas.blur();return;}
      if(e.ctrlKey||e.altKey||e.metaKey||!movementKeys.has(e.code))return;
      pressed.current.add(e.code);
      e.preventDefault();
      invalidate();
    };
    const keyUp=e=>pressed.current.delete(e.code);
    const lockChange=()=>{const active=document.pointerLockElement===canvas;setLocked(active);stop();if(active){setLockError('');canvas.focus({preventScroll:true});}invalidate();};
    const lockFailed=()=>{lockUnavailable.current=true;setLockError('Браузер не включил свободный взгляд. Можно осматриваться правой кнопкой мыши.');setLocked(false);};
    const hide=()=>{if(document.hidden){stop();if(document.pointerLockElement===canvas)document.exitPointerLock();}};
    document.addEventListener('pointerlockchange',lockChange);document.addEventListener('pointerlockerror',lockFailed);
    canvas.addEventListener('pointerdown',begin,true);canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
    canvas.addEventListener('contextmenu',contextMenu);canvas.addEventListener('keydown',keyDown);canvas.addEventListener('keyup',keyUp);
    canvas.addEventListener('blur',stop);window.addEventListener('blur',stop);document.addEventListener('visibilitychange',hide);
    return()=>{
      document.removeEventListener('pointerlockchange',lockChange);document.removeEventListener('pointerlockerror',lockFailed);
      if(document.pointerLockElement===canvas)document.exitPointerLock();setLocked(false);
      canvas.removeEventListener('pointerdown',begin,true);canvas.removeEventListener('pointermove',move);
      canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',end);canvas.removeEventListener('lostpointercapture',end);
      canvas.removeEventListener('contextmenu',contextMenu);canvas.removeEventListener('keydown',keyDown);canvas.removeEventListener('keyup',keyUp);
      canvas.removeEventListener('blur',stop);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',hide);
      if(previousTabIndex===null)canvas.removeAttribute('tabindex');else canvas.setAttribute('tabindex',previousTabIndex);
      if(previousLabel===null)canvas.removeAttribute('aria-label');else canvas.setAttribute('aria-label',previousLabel);
      stop();
    };
  },[gl,navigationPaused,roomId,walkFocus,geometryKey,invalidate]);

  useFrame((_, delta) => {
    const offset=planCenterOffset(plan);
    onPosition?.({x:camera.position.x+offset.x,z:camera.position.z+offset.z});
    camera.position.y = EYE+walkFloorHeight(showers,camera.position.x+offset.x,camera.position.z+offset.z,plan);

    const euler = new THREE.Euler(pitch.current, yaw.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    const p = pressed.current;
    const held = dir => Number(KEYS[dir].some(key=>p.has(key)));
    const fz = navigationPaused ? 0 : held('forward') - held('back') - touchMove.current.y;
    const rx = navigationPaused ? 0 : held('right') - held('left') + touchMove.current.x;
    if (!fz && !rx) return;
    invalidate();

    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const mult = p.has('ShiftLeft') || p.has('ShiftRight') ? 2 : 1;
    const move = new THREE.Vector3()
      .addScaledVector(fwd, fz)
      .addScaledVector(right, rx)
      .normalize()
      .multiplyScalar(speed * Math.min(delta,.05) * mult * Math.min(1,Math.hypot(rx,fz)));

    const next = moveFirstPerson(plan, camera.position, move, .18, getObstacles?[...equipment,...getObstacles()]:equipment, showers);
    camera.position.x = THREE.MathUtils.clamp(next.x, bounds.current.minX, bounds.current.maxX);
    camera.position.z = THREE.MathUtils.clamp(next.z, bounds.current.minZ, bounds.current.maxZ);
    camera.position.y = EYE+walkFloorHeight(showers,camera.position.x+offset.x,camera.position.z+offset.z,plan);
  });

  const moveStick=e=>{
    if(stickPointer.current!==e.pointerId)return;
    const r=e.currentTarget.getBoundingClientRect(),radius=r.width*.32;
    const dx=(e.clientX-r.x-r.width/2)/radius,dy=(e.clientY-r.y-r.height/2)/radius,length=Math.hypot(dx,dy),scale=Math.max(1,length);
    const next={x:dx/scale,y:dy/scale};touchMove.current=length<.12?{x:0,y:0}:next;setStick(next);
    invalidate();
  };
  if (navigationPaused) return null;
  // Screen controls must remain visible even when the scene origin is behind the camera.
  return <Html fullscreen wrapperClass="vw-walk-hud" calculatePosition={(_object, _camera, size)=>[size.width / 2, size.height / 2]} style={{ pointerEvents: 'none' }}>
    {!touchMode && <div className="vw-walk-desktop" data-testid="walk-desktop-controls">
      {locked && <><span className="vw-walk-reticle" aria-hidden="true">·</span>{targetLabel && <div className="vw-walk-action">E — {targetLabel}</div>}</>}
      {lockError && !locked && <small className="vw-walk-fallback" role="status">{lockError}</small>}
      {onOverview && !locked && <button className="vw-walk-overview" onClick={onOverview}>Вернуться к обзору</button>}
    </div>}
    {touchMode && <div className="vw-touch-navigation" data-testid="walk-touch-controls">
      <div className="vw-touch-stick" data-testid="walk-touch-stick" role="group" aria-label="Движение по квартире: удерживайте и сдвигайте круг"
        onPointerDown={e=>{e.stopPropagation();if(stickPointer.current!==null)return;stickPointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);moveStick(e);}}
        onPointerMove={e=>{e.stopPropagation();moveStick(e);}}
        onPointerUp={e=>{e.stopPropagation();if(stickPointer.current===e.pointerId)stopStick();}}
        onPointerCancel={stopStick} onLostPointerCapture={stopStick}>
        <span aria-hidden="true" className="vw-touch-stick-arrows">↑<br/>← &nbsp; →<br/>↓</span><i style={{transform:`translate(${stick.x*30}px,${stick.y*30}px)`}}/>
      </div><span className="vw-touch-look-hint">Свайп — осмотр<br/>Касание — свойства</span>
    </div>}
  </Html>;
}
