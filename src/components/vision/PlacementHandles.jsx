import {useEffect,useRef,useState} from 'react';
import {Html} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import {Vector3} from 'three';

const axes=['X','Y','Z'];
const colors=['#c55446','#268667','#347bbb'];
const degrees=(x,y)=>Math.atan2(y,x)*180/Math.PI;

export default function PlacementHandles({item,height,rotate,step,onStage,onlyAxis,onBegin,onFinish}) {
  const [travel,setTravel]=useState('');
  const origin=useRef(),svg=useRef(),drag=useRef(),directions=useRef([]);
  const scratch=useRef([new Vector3(),new Vector3(),new Vector3()]);
  useFrame(({camera,size})=>{
    if(rotate||!svg.current||!origin.current)return;
    const [world,center,point]=scratch.current;
    origin.current.getWorldPosition(world);
    const depth=-point.copy(world).applyMatrix4(camera.matrixWorldInverse).z;
    center.copy(world).project(camera);
    axes.forEach((key,i)=>{
      const handle=svg.current.querySelector('[data-axis="'+key+'"]');
      if(!handle)return;
      point.copy(world).setComponent(i,world.getComponent(i)+.01).project(camera);
      const x=(point.x-center.x)*size.width/2,y=(center.y-point.y)*size.height/2;
      const length=Math.hypot(x,y);
      const perspective=camera.isPerspectiveCamera?-camera.matrixWorldInverse.elements[4*i+2]/depth:0;
      directions.current[i]={x,y,length,perspective};
      const angle=Math.round(degrees(x,y)*10)/10;
      const transform='rotate('+angle+')';
      if(handle.getAttribute('transform')!==transform){
        handle.setAttribute('transform',transform);
        handle.querySelector('text').setAttribute('transform','rotate('+(-angle)+' 64 0)');
      }
      handle.style.visibility=length<.075?'hidden':'visible';
    });
  });
  useEffect(()=>{
    const reset=e=>{if(e.key==='Escape'){drag.current=null;setTravel('');}};
    window.addEventListener('keydown',reset);
    return ()=>window.removeEventListener('keydown',reset);
  },[]);
  const start=(event,axis)=>{
    if(event.button!==0||drag.current)return;
    event.preventDefault();event.stopPropagation();
    const rect=svg.current.getBoundingClientRect();
    const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    drag.current={id:event.pointerId,axis,initial:onBegin?.(),x:event.clientX,y:event.clientY,cx,cy,
      direction:directions.current[axis],position:item.position,rotation:item.rotation||0,
      initial:degrees(event.clientX-cx,event.clientY-cy)};
    svg.current.setPointerCapture(event.pointerId);
  };
  const move=event=>{
    const d=drag.current;
    if(!d||event.pointerId!==d.id)return;
    const dx=event.clientX-d.x,dy=event.clientY-d.y;
    if(!d.moved&&Math.hypot(dx,dy)<3)return;
    d.moved=true;
    if(d.axis===-1){
      const x=event.clientX-d.cx,y=event.clientY-d.cy;
      if(Math.hypot(x,y)<12)return;
      const increment=event.shiftKey?15:1;
      const angle=d.rotation+Math.round((degrees(x,y)-d.initial)/increment)*increment;
      onStage(item.id,{rotation:((angle%360)+360)%360});
    }else{
      const {x,y,length,perspective}=d.direction;
      const unit=event.altKey?1:step;
      // Invert the projected 10 mm segment at the grab depth, including perspective.
      const linear=(dx*x+dy*y)*.01/(length*length);
      const divisor=1+perspective*(.01-linear);
      if(divisor<.01)return;
      const mm=Math.round(linear*1000/(divisor*unit))*unit;
      setTravel(axes[d.axis]+' '+(mm>0?'+':'')+mm+' мм');
      d.target=d.position.map((v,i)=>i===d.axis?Number((v+mm/1000).toFixed(6)):v);
      onStage(item.id,{position:d.target});
    }
  };
  const end=event=>{
    const d=drag.current;
    if(d?.id!==event.pointerId)return;
    drag.current=null;
    setTravel('');
    if(event.type==='pointerup'&&d.target&&d.target[d.axis]!==d.position[d.axis]){
      onFinish?.(item.id,d.target,d.initial);
    }
  };
  return <group ref={origin} position={[item.position[0],item.position[1]+height/2,item.position[2]]}>
    <Html center zIndexRange={[14,11]} style={{pointerEvents:'none'}}>
      <svg ref={svg} className="placement-handles" width="172" height="172" viewBox="-86 -86 172 172"
        onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        {rotate?<g>
          <circle r="63" stroke="#142127" strokeWidth="9" fill="none"/>
          <circle r="63" stroke="#f4c778" strokeWidth="4" fill="none"/>
          <g transform={'rotate('+(item.rotation||0)+')'}>
            <circle cx="63" r="9" fill="#ffda91" stroke="#202a30" strokeWidth="3"/>
          </g>
          <rect x="-28" y="-13" width="56" height="26" rx="8" fill="#192428"/>
          <text y="1">{Math.round(item.rotation||0)}°</text>
          <circle data-testid="rotation-ring" r="63" stroke="transparent" strokeWidth="29" fill="none"
            style={{pointerEvents:'stroke'}} onPointerDown={e=>start(e,-1)}/>
        </g>:axes.map((key,i)=>onlyAxis!=null&&onlyAxis!==i?null:<g key={key} data-axis={key} style={{pointerEvents:'all'}} onPointerDown={e=>start(e,i)}>
          <title>{key==='Y'?'Высота':key}</title>
          <path d="M12 0H63" stroke="transparent" strokeWidth="24"/>
          <path d="M12 0H53" stroke={colors[i]} strokeWidth="5"/>
          <path d="M48 -6L55 0L48 6" fill="none" stroke="white" strokeWidth="2"/>
          <circle cx="64" r="13" fill={colors[i]} stroke="#fff" strokeWidth="1.5"/>
          <text x="64">{key}</text>
        </g>)}
        {travel&&<g data-testid="axis-distance">
          <rect x="-47" y="-12" width="94" height="24" rx="8" fill="#192428"/>
          <text y="1">{travel}</text>
        </g>}
      </svg>
    </Html>
  </group>;
}
