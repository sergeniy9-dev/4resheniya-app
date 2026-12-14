import { useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export default function AnimatedTurn({ angle, position, children, ...props }) {
  const group=useRef(null);
  const invalidate=useThree(state=>state.invalidate);
  const reduced=useRef(false);
  const initialAngle=useRef(angle);
  const attach=useCallback(object=>{
    group.current=object;
    if(object)object.rotation.z=initialAngle.current;
  },[]);
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{reduced.current=preference.matches;invalidate();};
    update();
    preference.addEventListener('change',update);
    return ()=>preference.removeEventListener('change',update);
  },[invalidate]);
  useEffect(()=>{invalidate();},[angle,invalidate]);
  useFrame((_,delta)=>{
    if(!group.current)return;
    const rotation=group.current.rotation;
    const remaining=angle-rotation.z;
    const step=Math.min(delta,.04)*7;
    if(reduced.current||Math.abs(remaining)<=step){
      rotation.z=angle;
      return;
    }
    rotation.z+=Math.sign(remaining)*step;
    invalidate();
  });
  return <group ref={attach} position={position} {...props}>{children}</group>;
}
