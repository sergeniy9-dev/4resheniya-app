import {useEffect,useRef,useState} from 'react';
import {Plane,Vector3,Raycaster} from 'three';
import {Line} from '@react-three/drei';
import EquipmentPlacementPreview from './EquipmentPlacementPreview.jsx';
import {assemblyPose,previewAssembly} from './assemblyLibrary.js';

export function AssemblyGhost({ghost}){
  return <group>
    {ghost.model.equipment.map((item,i)=><EquipmentPlacementPreview key={i} preview={{item,secondary:true,valid:!!ghost.patch}}/>)}
    {ghost.model.routes.map((r,i)=><Line key={i} points={r.points} lineWidth={3} depthTest={false} renderOrder={55}
      color={ghost.error?'#ff6655':r.kind==='pipe-hws'?'#ff9966':'#40beff'}/>)}
  </group>;
}

export function AssemblyCursor({project,template,scene,maxX,maxZ,onGhost,onPlace,onCancel}){
  const dialog=useRef(),press=useRef(),cursor=useRef(),frame=useRef();
  const [angle,setAngle]=useState(0),[snap,setSnap]=useState(true);
  const [preview,setPreview]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>{el.close();cancelAnimationFrame(frame.current);onGhost(null);};
  },[]);
  function draw(point,rotation=angle,magnet=snap){
    cancelAnimationFrame(frame.current);
    const state=scene.current?.get();
    if(!state||!point)return;
    const rect=state.gl.domElement.getBoundingClientRect();
    const u=(point.x-rect.left)/rect.width,v=(point.y-rect.top)/rect.height;
    const ray=new Raycaster();
    ray.setFromCamera({x:u*2-1,y:1-v*2},state.camera);
    const hit=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),0),new Vector3());
    if(!hit||u<0||u>1||v<0||v>1){
      cursor.current=null;onGhost(null);setPreview(null);return;
    }
    cursor.current=point;
    const pose=assemblyPose(project.geometry,template,hit.x+maxX/2,hit.z+maxZ/2,rotation,magnet);
    const next=previewAssembly(project,template,pose);
    setError('');setPreview(next);onGhost(next);
    return next;
  }
  function rotate(){
    const next=(angle+90)%360;
    setAngle(next);draw(cursor.current,next);
  }
  function finish(next){
    if(next?.patch)try{onPlace(next.patch);}catch(e){setError(e.message);}
  }
  return <dialog ref={dialog} className="assembly-cursor" aria-label="Размещение сборки"
    onCancel={e=>{e.preventDefault();onCancel();}}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.code==='KeyR'){e.preventDefault();if(!e.repeat)rotate();}
    }}
    onPointerMove={e=>{
      if(e.target!==dialog.current)return;
      const p={x:e.clientX,y:e.clientY};
      cancelAnimationFrame(frame.current);
      frame.current=requestAnimationFrame(()=>draw(p));
    }}
    onPointerDown={e=>{press.current=e.target===dialog.current&&e.button===0?{x:e.clientX,y:e.clientY}:null;}}
    onPointerUp={e=>{
      const start=press.current;press.current=null;
      if(start&&e.target===dialog.current&&Math.hypot(start.x-e.clientX,start.y-e.clientY)<4)
        finish(draw({x:e.clientX,y:e.clientY}));
    }}>
    <section>
      <strong>{template.name}</strong>
      <button onClick={rotate}>↻ {Math.round(preview?.pose.angle??angle)}° · R</button>
      <button aria-pressed={snap} onClick={()=>{setSnap(!snap);draw(cursor.current,angle,!snap);}}>К стене · {snap?'вкл':'выкл'}</button>
      <button onClick={onCancel}>Отмена · Esc</button>
      <small data-testid="assembly-position" data-wall={preview?.pose.wall||''} data-valid={!!preview?.patch}
        style={{color:error||preview?.error?'#ffac98':'#acf1d4'}}>
        {error||preview?.error||(preview?(preview.pose.wall?'У стены':'Свободно')+' · Щёлкните для установки':'Наведите на пол или подведите к стене')}
      </small>
    </section>
  </dialog>;
}
