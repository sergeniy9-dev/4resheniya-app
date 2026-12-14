import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Raycaster } from 'three';

function findTarget(object, point) {
  for (let current = object; current; current = current.parent) {
    const { selectionTarget, resolveSelection } = current.userData;
    if (selectionTarget) return { ...selectionTarget, ...resolveSelection?.(point) };
  }
  return null;
}

export default function FirstPersonInteraction({ onTarget, onSelect, onInteract, navigationPaused = false }) {
  const camera = useThree(state=>state.camera);
  const scene = useThree(state=>state.scene);
  const gl = useThree(state=>state.gl);
  const onTargetRef = useRef(onTarget);
  const onSelectRef = useRef(onSelect);
  const onInteractRef = useRef(onInteract);
  onTargetRef.current = onTarget;
  onSelectRef.current = onSelect;
  onInteractRef.current = onInteract;

  useEffect(() => {
    if (navigationPaused) return;
    const canvas = gl.domElement;
    const raycaster = new Raycaster();
    raycaster.far = 12;
    let press = null;
    let hoverFrame = 0;
    let centerFrame = 0;
    let targetKey = '';
    const pick = ({ clientX, clientY }) => {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      if (!width || !height || clientX < left || clientX > left + width || clientY < top || clientY > top + height) return null;
      raycaster.setFromCamera({ x: 2 * (clientX - left) / width - 1, y: 1 - 2 * (clientY - top) / height }, camera);
      for (const hit of raycaster.intersectObjects(scene.children, true)) {
        const target = findTarget(hit.object, hit.point);
        if (target) return {...target,distance:hit.distance,point:hit.point.toArray()};
      }
      return null;
    };
    const hover = target => {
      const key = target ? `${target.type}:${target.id}:${target.faceId || ''}` : '';
      if (key === targetKey) return;
      targetKey = key;
      onTargetRef.current?.(target);
    };
    const clearHover = () => {
      cancelAnimationFrame(hoverFrame);
      hover(null);
    };
    const down = event => {
      clearHover();
      press = event.button === 0 && event.buttons === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    };
    const move = event => {
      if (press?.id === event.pointerId && (event.buttons!==1 || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 3)) press = null;
      if (document.pointerLockElement===canvas || event.pointerType !== 'mouse' || event.buttons) return;
      cancelAnimationFrame(hoverFrame);
      hoverFrame = requestAnimationFrame(() => hover(pick(event)));
    };
    const up = event => {
      if(document.pointerLockElement===canvas){press=null;return;}
      if (press?.id !== event.pointerId) return;
      const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      press = null;
      if (event.button !== 0 || event.buttons || distance > 3) return;
      const rect=canvas.getBoundingClientRect();
      const target = pick(document.pointerLockElement===canvas?{clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2}:event);
      if (target&&!onInteractRef.current?.(target)) {
        const {distance,point,...selection}=target;
        if(document.pointerLockElement===canvas)document.exitPointerLock();
        onSelectRef.current?.(selection);
      }
    };
    const keyboard=event=>{
      if(event.code!=='KeyE'||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return;
      const rect=canvas.getBoundingClientRect();
      const target=pick({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
      if(target&&target.distance<=4){
        event.preventDefault();
        if(!onInteractRef.current?.(target)){
          const {distance,point,...selection}=target;
          if(document.pointerLockElement===canvas)document.exitPointerLock();
          onSelectRef.current?.(selection);
        }
      }
    };
    const centerHover=()=>{
      if(document.pointerLockElement===canvas){
        const rect=canvas.getBoundingClientRect();
        const target=pick({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
        hover(target?.distance<=4?target:null);
      }
      centerFrame=requestAnimationFrame(centerHover);
    };
    centerHover();
    const cancel = () => {
      press = null;
      clearHover();
    };
    // Selection in walk mode follows the cursor or tap through the same ray.
    const stopSceneClick = event => event.stopImmediatePropagation();
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('keydown',keyboard);
    canvas.addEventListener('pointerleave', cancel);
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('lostpointercapture', cancel);
    canvas.addEventListener('click', stopSceneClick, true);
    return () => {
      cancelAnimationFrame(centerFrame);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('keydown',keyboard);
      canvas.removeEventListener('pointerleave', cancel);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('lostpointercapture', cancel);
      canvas.removeEventListener('click', stopSceneClick, true);
      cancel();
    };
  }, [gl, camera, scene, navigationPaused]);

  return null;
}
