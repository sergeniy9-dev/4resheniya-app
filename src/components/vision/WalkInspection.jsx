import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { Hand as HandIcon, Volume2, VolumeX } from 'lucide-react';
import { useSceneMedia, useSceneTouch } from './sceneInput.js';
import { startInspectionAudio } from './inspectionAudio.js';
import { FRIDGE_OPEN_ANGLE, INSPECTION_REACH, fridgeDoorDimensions, fridgeLeaf, fridgeSwingIssue } from './walkInspection.js';
import './WalkInspection.css';

export function useWalkInspection({active,fridge,table,project,plan,meterPoint,onInventoryChange}){
  const meterLocation=project?.inspectionInventory?.noiseMeter || 'table';
  const held=meterLocation==='hand';
  const setLocation=location=>onInventoryChange?.({noiseMeter:location});
  const [nearTable,setNearTable]=useState(false);
  const [door,setDoor]=useState(0);
  const [audioOn,setAudioOn]=useState(false);
  const [signal,setSignal]=useState(0);
  const [message,setMessage]=useState('');
  const [gesture,setGesture]=useState(null);
  const angle=useRef(0), audio=useRef(null), avatar=useRef(null);
  const stop=()=>{
    const device=audio.current;
    audio.current=null;
    device?.stop();
  };
  useEffect(()=>{
    if(active)return stop;
    angle.current=0;
    avatar.current=null;

    setDoor(0);
    setAudioOn(false);
    setSignal(0);
    setGesture(null);
    setMessage('');
  },[active,plan.id]);
  useEffect(()=>{
    if(!active||!meterPoint){setNearTable(false);return;}
    const check=()=>{const p=avatar.current;setNearTable(!!p&&Math.hypot(p.x-meterPoint[0],p.y-meterPoint[1],p.z-meterPoint[2])<=2.6);};
    check();const timer=setInterval(check,200);return()=>clearInterval(timer);
  },[active,table?.id,plan.id]);
  const pickup=()=>{if(!nearTable)return;setLocation('hand');setMessage('');};
  useEffect(()=>{
    if(!active||meterLocation!=='table'||!nearTable)return;
    const key=event=>{if(event.target?.tagName==='CANVAS'&&event.code==='KeyE'&&!event.repeat&&!event.target?.closest?.('input,textarea,select,[contenteditable=true]')){event.preventDefault();event.stopImmediatePropagation();pickup();}};
    window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);
  },[active,meterLocation,nearTable,onInventoryChange]);
  const toggleAudio=()=>{
    if(audio.current){
      stop();
      setAudioOn(false);
      setSignal(0);
      return;
    }
    try{
      const device=startInspectionAudio();
      audio.current=device;
      setAudioOn(true);
      setMessage('');
      device.ready.catch(()=>{
        if(audio.current!==device)return;
        stop();
        setAudioOn(false);
        setSignal(0);
        setMessage('Браузер не запустил звук. Попробуйте включить его ещё раз.');
      });
    }catch(error){setMessage(error.message);}
  };
  const interact=target=>{
    if(!active||!['inspection-meter','inspection-fridge'].includes(target.type))return false;
    if(target.distance>(target.type==='inspection-meter'?2.6:INSPECTION_REACH)){
      setMessage('Подойдите ближе.');
      return true;
    }
    if(target.type==='inspection-fridge'){
      if(!fridge||!avatar.current||Math.abs(angle.current-door)>.01)return true;
      const goal=door===0?FRIDGE_OPEN_ANGLE:0;
      const issue=fridgeSwingIssue(project,plan.floorSurfaces,fridge,angle.current,goal,avatar.current);
      if(issue){setMessage(issue);return true;}
      setDoor(goal);
    }else if(!held)setLocation('hand');
    setGesture({point:target.point,type:target.type});
    setMessage('');
    return true;
  };
  const putBack=()=>{
    const point=avatar.current;
    if(!table||!point||Math.hypot(point.x-meterPoint[0],point.y-meterPoint[1],point.z-meterPoint[2])>INSPECTION_REACH){
      setMessage('Подойдите к столу, чтобы положить шумомер.');
      return;
    }

    setLocation('table');
    setGesture(null);
    stop();
    setAudioOn(false);
    setSignal(0);
    setMessage('');
  };
  const stow=()=>{setLocation('inventory');setGesture(null);stop();setAudioOn(false);setSignal(0);};
  const equip=()=>{setLocation('hand');setMessage('');};
  useEffect(()=>{
    if(!active)return;
    const key=event=>{
      if(event.code!=='KeyI'||event.repeat||event.ctrlKey||event.altKey||event.metaKey||event.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
      if(meterLocation==='table'){setMessage('Шумомер лежит на столе. Подойдите и возьмите его.');return;}
      event.preventDefault();
      if(document.pointerLockElement)document.exitPointerLock();
      if(held)stow();else equip();
    };
    window.addEventListener('keydown',key);
    return()=>window.removeEventListener('keydown',key);
  },[active,meterLocation,onInventoryChange]);
  const getObstacles=()=>active&&fridge&&angle.current>.01?[fridgeLeaf(fridge,angle.current)]:[];
  return {held,nearTable,pickup,meterLocation,stow,equip,door,angle,audio,audioOn,avatar,signal,setSignal,message,gesture,toggleAudio,interact,putBack,getObstacles};
}

function MeterModel({overlay=false, signal=0}){
  const bars=[11,27,43,60,79];
  const modelMaterial={depthTest:!overlay,depthWrite:!overlay};
  const raycast=overlay?()=>null:undefined;
  return <group>
    <mesh raycast={raycast} renderOrder={overlay?31:0}>
      <boxGeometry args={[.062,.12,.032]}/><meshStandardMaterial color="#323b40" roughness={.68} {...modelMaterial}/>
    </mesh>
    <mesh position={[0,.026,.017]} raycast={raycast} renderOrder={overlay?32:0}>
      <boxGeometry args={[.049,.037,.003]}/><meshBasicMaterial color="#21433d" {...modelMaterial}/>
    </mesh>
    {bars.map((value,index)=><mesh key={value} position={[(index-2)*.008,.025,.019]} raycast={raycast} renderOrder={overlay?33:0}>
      <boxGeometry args={[.005,.008+index*.004,.002]}/><meshBasicMaterial color={signal>=value?'#a6eaa1':'#425b54'} {...modelMaterial}/>
    </mesh>)}
    <mesh position={[0,.076,0]} raycast={raycast} renderOrder={overlay?31:0}>
      <sphereGeometry args={[.022,14,10]}/><meshStandardMaterial color="#171d20" roughness={1} {...modelMaterial}/>
    </mesh>
    <mesh position={[0,-.022,.018]} raycast={raycast} renderOrder={overlay?32:0}>
      <sphereGeometry args={[.008,10,6]}/><meshBasicMaterial color="#d1a85f" {...modelMaterial}/>
    </mesh>
  </group>;
}

export function MeterOnTable({point}){
  return <group position={[point[0],point[1]-.036,point[2]]} rotation={[-Math.PI/2,0,0]}
    userData={{selectionTarget:{type:'inspection-meter',id:'inspection-meter',label:'Взять шумомер'}}}>
    <mesh><boxGeometry args={[.12,.22,.075]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
    <MeterModel/>
  </group>;
}

export function InspectionFridge({item,control=null,selected=false}){
  const {width,height,depth,thickness,hinge,leafHeight}=fridgeDoorDimensions(item);
  const door=useRef(null);
  const invalidate=useThree(state=>state.invalidate);
  const reduced=useSceneMedia('(prefers-reduced-motion: reduce)');
  const cabinDepth=depth-thickness, trim=Math.min(.045,width*.08);
  const side=selected?'#aba681':'#899497';
  const part=(position,size,color,roughness=.44)=><mesh position={position} castShadow receiveShadow>
    <boxGeometry args={size}/><meshStandardMaterial color={color} roughness={roughness} metalness={.18}/></mesh>;
  const goal=control?.door||0;
  useEffect(()=>{invalidate();},[goal,invalidate]);
  useFrame((_,delta)=>{
    if(!door.current)return;
    const current=-door.current.rotation.y, diff=goal-current;
    const step=Math.min(delta,.045)*3.2;
    const next=reduced||Math.abs(diff)<=step?goal:current+Math.sign(diff)*step;
    door.current.rotation.y=-next;
    if(control)control.angle.current=next;
    if(next!==goal)invalidate();
  });
  const handlePart=control?{selectionTarget:{type:'inspection-fridge',id:item.id,label:goal===0?'Открыть холодильник':'Закрыть холодильник'}}:{};
  return <>
    {part([0,height/2,-depth/2+trim/2],[width,height,trim],side)}
    {part([-width/2+trim/2,height/2,-thickness/2],[trim,height,cabinDepth],side)}
    {part([width/2-trim/2,height/2,-thickness/2],[trim,height,cabinDepth],side)}
    {[trim/2,height-trim/2].map(y=><group key={y}>{part([0,y,-thickness/2],[width-2*trim,trim,cabinDepth],'#c8cecd')}</group>)}
    {[.26,.44,.61,.77].map(y=><group key={y}>{part([0,height*y,-thickness/2],[width-2*trim,.012,cabinDepth*.88],'#b7c7c8',.3)}</group>)}
    <group ref={door} position={hinge} userData={{inspectionFridgeDoor:item.id,...(goal>0?handlePart:{})}}>
      {part([width/2,leafHeight/2,0],[width-.008,leafHeight,thickness],selected?'#a8a48d':'#d1d6d6')}
      <group userData={handlePart}>
        {part([width*.86,leafHeight*.58,thickness/2+.022],[.023,.30,.027],'#313e43')}
        {control&&<mesh position={[width*.86,leafHeight*.58,thickness/2+.035]}>
          <boxGeometry args={[.13,.40,.045]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
        </mesh>}
      </group>
    </group>
  </>;
}

function HandModel({gripping}){
  const skin='#bf8e71';
  const surface=(color)=> <meshStandardMaterial color={color} roughness={.79} depthTest={false} depthWrite={false}/>;
  return <group rotation={[gripping?-.18:-.45,-.17,-.15]}>
    <mesh position={[.018,-.086,.052]} rotation={[1.06,0,-.17]} raycast={()=>null} renderOrder={27}>
      <capsuleGeometry args={[.036,.116,5,10]}/>{surface('#35444b')}
    </mesh>
    <mesh position={[0,-.019,0]} rotation={[.73,0,0]} raycast={()=>null} renderOrder={28}>
      <capsuleGeometry args={[.030,.040,5,12]}/>{surface(skin)}
    </mesh>
    {[-.022,-.007,.008,.022].map((x,index)=><mesh key={x} position={[x,gripping ? .019 : .033,gripping ? -.003 : -.033]}
      rotation={[gripping?-.76:-.76-index*.08,0,(index-1.5)*.10]} raycast={()=>null} renderOrder={29}>
      <capsuleGeometry args={[.008,gripping ? .027 : .039,4,7]}/>{surface(skin)}
    </mesh>)}
    <mesh position={[-.025,.003,.013]} rotation={[.43,0,.64]} raycast={()=>null} renderOrder={30}>
      <capsuleGeometry args={[.011,.029,4,8]}/>{surface('#c69779')}
    </mesh>
  </group>;
}

export function InspectionHands({session,source,offset}){
  const right=useRef(null),left=useRef(null),meter=useRef(null);
  const micPosition=useRef(null);
  const age=useRef(Infinity);
  const {audioOn,audio,avatar,setSignal}=session;
  const [sourceX,sourceY,sourceZ]=source;
  const local=useMemo(()=>new Vector3(),[]),contact=useMemo(()=>new Vector3(),[]);
  const invalidate=useThree(state=>state.invalidate);
  const reduced=useSceneMedia('(prefers-reduced-motion: reduce)');
  useEffect(()=>{
    age.current=session.gesture&&!reduced?0:Infinity;
    invalidate();
  },[session.gesture,reduced,invalidate]);
  useEffect(()=>{
    if(!audioOn)return;
    const sample=()=>{
      const position=micPosition.current;
      if(document.hidden||!position||!audio.current)return;
      const distance=Math.hypot(position.x-sourceX,position.y-sourceY,position.z-sourceZ);
      setSignal(audio.current.update(distance));
    };
    sample();
    const timer=window.setInterval(sample,100);
    return ()=>window.clearInterval(timer);
  },[audioOn,audio,setSignal,sourceX,sourceY,sourceZ]);
  useFrame(({camera},delta)=>{
    const x=camera.position.x+offset.x, y=camera.position.y,z=camera.position.z+offset.z;
    avatar.current={x,y,z};
    if(!right.current||!left.current)return;
    age.current+=Math.min(delta,.05);
    const moving=age.current<.51&&session.gesture?.point;
    const freeHand=!!moving&&session.held&&session.gesture.type==='inspection-fridge';
    right.current.visible=!!moving||session.held;
    left.current.visible=freeHand;
    if(meter.current)meter.current.visible=session.held&&(!moving||session.gesture.type!=='inspection-meter'||age.current>=.18);
    if(!right.current.visible)return;
    const narrow=Math.min(1,camera.aspect/1.1);
    local.set(.17*narrow,-.156,-.63);
    const moveHand=hand=>{
      hand.position.copy(local).applyQuaternion(camera.quaternion).add(camera.position);
      hand.quaternion.copy(camera.quaternion);
    };
    if(freeHand){
      moveHand(right.current);
      local.x=-local.x;
    }
    if(moving){
      contact.fromArray(session.gesture.point);
      camera.worldToLocal(contact);
      const depth=-contact.z;
      if(depth>.1){
        contact.multiplyScalar(.58/depth);
        contact.x=Math.max(-.29*narrow,Math.min(contact.x,.29*narrow));
        contact.y=Math.max(-.20,Math.min(contact.y,.20));
        local.lerp(contact,Math.sin(Math.PI*age.current/.51)*.82);
      }
      invalidate();
    }
    moveHand(freeHand?left.current:right.current);
    if(session.held&&meter.current){
      const point=meter.current.localToWorld(contact.set(0,.075,0));
      micPosition.current={x:point.x+offset.x,y:point.y,z:point.z+offset.z};
    }
  });
  return <>
    <group ref={right} visible={false} userData={{inspectionHands:true}}>
      <HandModel gripping={session.held}/>
      {session.held&&<group ref={meter} position={[-.008,.052,-.015]} rotation={[0,-.12,-.17]} userData={{inspectionHeldMeter:true}}>
        <MeterModel overlay signal={session.signal}/>
      </group>}
    </group>
    <group ref={left} visible={false} scale={[-1,1,1]}><HandModel gripping={false}/></group>
  </>;
}

export function WalkInspectionPanel({active,session,target,onFocus,onClose}){
  const touch=useSceneTouch();
  if(!active)return null;
  if(session.meterLocation==='table')return session.nearTable?<aside className="vw-walk-inspection"><button className="vw-button" onClick={session.pickup}>Взять шумомер · E</button></aside>:session.message?<aside className="vw-walk-inspection" role="status">{session.message}</aside>:null;
  const label=target?.type==='inspection-meter'?'Взять шумомер':target?.type==='inspection-fridge'?target.label:session.held?'Шумомер в руке':'Инвентарь · шумомер · I';
  return <aside className="vw-walk-inspection" aria-label="Инвентарь и шумомер" data-testid="walk-inspection">
    <header><strong><HandIcon size={15}/>{label}</strong><button type="button" className="vw-button" onClick={session.held?session.stow:session.equip}>{session.held?'В инвентарь':'Достать'}</button></header>
    {session.held&&<div className="vw-inspection-signal">
      <span>Сигнал сцены</span>
      <output data-testid="inspection-signal" data-signal={session.signal}>{session.audioOn?session.signal+' %':'—'}</output>
      <meter min={0} max={100} value={session.signal} aria-label="Уровень звукового сигнала сцены"/>
    </div>}
    <div className="vw-inspection-actions">
      {session.held&&<button className="vw-button" type="button" data-testid="inspection-put-back" onClick={session.putBack}>Оставить на столе</button>}
      {session.held&&<button className="vw-button" type="button" data-testid="inspection-audio" aria-pressed={session.audioOn} onClick={session.toggleAudio}>
        {session.audioOn?<VolumeX size={14}/>:<Volume2 size={14}/>}
        {session.audioOn?'Выключить звук':'Включить звук'}
      </button>}
    </div>
    <p>{session.message||(session.held?'Демо-звук холодильника · приблизьтесь для проверки':session.meterLocation==='inventory'?'Шумомер сохранён в инвентаре проекта.':touch?
      'Коснитесь шумомера или ручки дверцы.':'Кликните по прибору или наведите центр и нажмите E.')}</p>
  </aside>;
}
