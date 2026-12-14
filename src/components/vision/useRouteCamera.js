import {useEffect,useRef,useState} from 'react';
import {OrthographicCamera,Vector3} from 'three';

// The scene and projected ports must use the same camera, including during a drag.
export function useRouteCamera(scene,lens,dialog,geometry,maxX,maxZ,aim){
  const [view,setView]=useState(null);
  const rig=useRef(null),drag=useRef(null);
  function paint(){
    const r=rig.current;
    if(!r)return;
    const {state,camera,mode,focus,span,yaw,pitch}=r;
    const rect=state.gl.domElement.getBoundingClientRect();
    const aspect=rect.width/rect.height;
    let active=camera;
    camera.up.set(0,1,0);
    if(mode==='top'){
      const half=span/2;
      active=new OrthographicCamera(-half*aspect,half*aspect,half,-half,.01,500);
      active.up.set(0,0,-1);
      active.position.set(focus.x,geometry.height+15,focus.z);
      active.lookAt(focus.x,0,focus.z);
    }else{
      camera.fov=mode==='eye'?68:45;
      camera.aspect=aspect;camera.zoom=1;camera.updateProjectionMatrix();
      const direction=new Vector3(Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
      if(mode==='eye'){
        camera.position.copy(focus);camera.lookAt(focus.clone().add(direction));
      }else{
        camera.position.copy(focus).addScaledVector(direction,-span);
        camera.lookAt(focus);
      }
    }
    active.updateMatrixWorld();lens.current=active;
    state.invalidate();aim(null);setView({mode,camera:active,rect});
  }
  function preset(mode,point,rotation){
    const r=rig.current;if(!r)return;
    const {width,height,left}=r.state.gl.domElement.getBoundingClientRect();
    const inset=innerWidth-left-width>=310?0:Math.min(width*.35,Math.max(0,316-left));
    const xs=geometry.walls.flatMap(w=>[w.x1,w.x2]),zs=geometry.walls.flatMap(w=>[w.z1,w.z2]);
    const cx=(Math.min(...xs)+Math.max(...xs)-maxX)/2,cz=(Math.min(...zs)+Math.max(...zs)-maxZ)/2;
    const size=Math.max((Math.max(...xs)-Math.min(...xs))*height/(width-inset),Math.max(...zs)-Math.min(...zs));
    r.mode=mode;r.yaw=0;r.pitch=.85;r.span=size*(mode==='top'?1.3:1.9);
    r.focus.set(cx-r.span*inset/height/2,.6,cz);
    if(mode==='eye'){
      const [x,y,z]=point?[point[0]-maxX/2,point[1],point[2]-maxZ/2]:[cx,.7,cz];
      const a=Number.isFinite(rotation)?rotation*Math.PI/180:Math.atan2(x-cx,cz-z);
      r.yaw=a;r.pitch=Math.atan2(1.58-y,1.65);
      r.focus.set(x-1.65*Math.sin(a),1.58,z+1.65*Math.cos(a));
    }
    paint();
  }
  useEffect(()=>{
    const el=dialog.current;el.showModal();
    let frame;
    function open(){
      const state=scene.current?.get();
      if(!state){frame=requestAnimationFrame(open);return;}
      const camera=state.camera.clone();
      rig.current={state,camera,focus:new Vector3()};
      preset('top');
    }
    open();window.addEventListener('resize',paint);
    const wheel=e=>{
      if(e.target.closest('section')||!rig.current)return;
      e.preventDefault();
      const r=rig.current,scale=Math.exp(Math.max(-.25,Math.min(.25,e.deltaY*.0015)));
      if(r.mode==='eye')move(0,scale<1?.22:-.22);
      else{
        const next=Math.max(.45,Math.min(300,r.span*scale));
        if(r.mode==='top'){
          const box=r.state.gl.domElement.getBoundingClientRect();
          r.focus.x+=(e.clientX-box.left-box.width/2)*(r.span-next)/box.height;
          r.focus.z+=(e.clientY-box.top-box.height/2)*(r.span-next)/box.height;
        }
        r.span=next;paint();
      }
    };
    el.addEventListener('wheel',wheel,{passive:false});
    return ()=>{
      cancelAnimationFrame(frame);window.removeEventListener('resize',paint);el.removeEventListener('wheel',wheel);
      lens.current=null;
      rig.current?.state.invalidate();
      el.close();
    };
  },[]);
  function move(right,forward){
    const r=rig.current;
    r.focus.x+=right*Math.cos(r.yaw)+forward*Math.sin(r.yaw);
    r.focus.z+=right*Math.sin(r.yaw)-forward*Math.cos(r.yaw);paint();
  }
  function key(e){
    if(e.target.matches('input,select')||!rig.current)return;
    const vector={KeyW:[0,1],KeyS:[0,-1],KeyA:[-1,0],KeyD:[1,0]}[e.code];
    if(vector){e.preventDefault();move(vector[0]*.15,vector[1]*.15);}
  }
  function begin(e){
    if(e.target.closest('section')||![1,2].includes(e.button))return false;
    e.preventDefault();dialog.current.setPointerCapture(e.pointerId);
    drag.current={x:e.clientX,y:e.clientY,pan:e.button===1};return true;
  }
  function motion(e){
    const d=drag.current,r=rig.current;
    if(!d||!r)return false;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    d.x=e.clientX;d.y=e.clientY;
    if(r.mode==='top'||d.pan){
      const k=(r.mode==='eye'?3:r.span)/r.state.gl.domElement.clientHeight;
      move(-dx*k,dy*k);
    }else{
      r.yaw+=dx*.005;r.pitch=Math.min(1.55,Math.max(r.mode==='eye'?-1.45:.04,r.pitch+dy*.005));paint();
    }
    return true;
  }
  return {view,preset,key,begin,motion,stop:()=>{drag.current=null;}};
}
