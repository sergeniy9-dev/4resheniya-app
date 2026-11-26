import {useEffect,useRef} from 'react';
import {useThree} from '@react-three/fiber';
import {Plane,Vector2,Vector3,Raycaster} from 'three';
import {equipmentDimensions} from './equipmentModel.js';

// Mouse displacement is projected onto a horizontal plane through the grabbed
// surface. Keeping that height and the grab offset prevents jumping to the centre.
export default function EquipmentMove3D({enabled,startRef,offset,onPreview,onCommit,onActive,onBegin,onCancel,draftItem}) {
  const {camera,gl,controls}=useThree();
  const callbacks=useRef({onPreview,onCommit,onActive,offset,onBegin,onCancel});
  callbacks.current={onPreview,onCommit,onActive,offset,onBegin,onCancel,draftItem};
  useEffect(()=>{
    const canvas=gl.domElement,raycaster=new Raycaster(),active={current:null};
    let suppressClick=false;
    const end=(commit=false)=>{
      const drag=active.current;if(!drag)return;
      active.current=null;
      suppressClick=drag.moved;
      if(canvas.hasPointerCapture(drag.pointerId))canvas.releasePointerCapture(drag.pointerId);
      if(controls)controls.enabled=drag.controlsEnabled;
      canvas.removeAttribute('data-equipment-moving');
      callbacks.current.onActive?.(false);
      if(commit && drag.moved && drag.position && drag.position.some((v,i)=>Math.abs(v-drag.item.position[i])>=.001))callbacks.current.onCommit?.(drag.item.id,drag.position);
      if(!commit)callbacks.current.onCancel?.(drag.initialDraft);
    };
    startRef.current=(event,item)=>{
      if(!enabled || event.button!==0 || active.current)return;
      event.stopPropagation();
      suppressClick=false;
      const o=callbacks.current.offset;
      const plane=new Plane(new Vector3(0,1,0),-event.point.y);
      active.current={item,plane,pointerId:event.pointerId,client:[event.clientX,event.clientY],grab:[event.point.x-(item.position[0]-o.x),event.point.z-(item.position[2]-o.z)],controlsEnabled:controls?.enabled,moved:false,position:null,initialDraft:callbacks.current.onBegin?.()};
      if(controls)controls.enabled=false;
      canvas.setPointerCapture(event.pointerId);
      canvas.setAttribute('data-equipment-moving','true');
      callbacks.current.onActive?.(true);
    };
    const move=event=>{
      const drag=active.current;if(!drag || event.pointerId!==drag.pointerId)return;
      if(!drag.moved && Math.hypot(event.clientX-drag.client[0],event.clientY-drag.client[1])<4)return;
      const rect=canvas.getBoundingClientRect();
      raycaster.setFromCamera(new Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);
      const hit=raycaster.ray.intersectPlane(drag.plane,new Vector3());if(!hit)return;
      const o=callbacks.current.offset,snap=event.altKey ? .001 : .01;
      const position=[Math.round((hit.x+o.x-drag.grab[0])/snap)*snap,drag.item.position[1],Math.round((hit.z+o.z-drag.grab[1])/snap)*snap];
      drag.moved=true;
      const accepted=callbacks.current.onPreview?.(drag.item.id,position);
      if(accepted)drag.position=accepted;
      event.preventDefault();
    };
    // A selected invalid proposal must remain draggable even inside another body/wall.
    // Pick its plan envelope before ordinary scene occlusion can select the obstacle.
    const pickDraft=event=>{
      const item=callbacks.current.draftItem;
      if(!enabled||!item||event.button!==0||active.current)return;
      const rect=canvas.getBoundingClientRect(),o=callbacks.current.offset,size=equipmentDimensions(item);
      raycaster.setFromCamera(new Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);
      const hit=raycaster.ray.intersectPlane(new Plane(new Vector3(0,1,0),-(item.position[1]+size[1])),new Vector3());
      if(!hit)return;
      const dx=hit.x+o.x-item.position[0],dz=hit.z+o.z-item.position[2],angle=item.rotation*Math.PI/180;
      if(Math.abs(dx*Math.cos(angle)+dz*Math.sin(angle))>size[0]/2||Math.abs(-dx*Math.sin(angle)+dz*Math.cos(angle))>size[2]/2)return;
      startRef.current?.({button:event.button,point:hit,pointerId:event.pointerId,clientX:event.clientX,clientY:event.clientY,stopPropagation:()=>event.stopPropagation()},item);
      event.stopImmediatePropagation();event.preventDefault();
    };
    const up=event=>{if(event.pointerId===active.current?.pointerId)end(true);};
    const lost=event=>{if(event.pointerId===active.current?.pointerId)end(false);};
    const cancel=()=>end(false),key=event=>{if(event.key==='Escape'&&active.current){event.preventDefault();event.stopImmediatePropagation();end(false);}};
    const click=event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}};
    const resetClick=()=>{suppressClick=false;};
    canvas.addEventListener('pointerdown',resetClick,true);
    canvas.addEventListener('pointerdown',pickDraft,true);
    canvas.addEventListener('click',click,true);
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',cancel);window.addEventListener('keydown',key,true);window.addEventListener('blur',cancel);
    canvas.addEventListener('lostpointercapture',lost);
    return()=>{end(false);startRef.current=null;canvas.removeEventListener('pointerdown',resetClick,true);canvas.removeEventListener('pointerdown',pickDraft,true);canvas.removeEventListener('click',click,true);canvas.removeEventListener('lostpointercapture',lost);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',cancel);window.removeEventListener('keydown',key,true);window.removeEventListener('blur',cancel);};
  },[enabled,camera,gl,controls,startRef]);
  return null;
}
