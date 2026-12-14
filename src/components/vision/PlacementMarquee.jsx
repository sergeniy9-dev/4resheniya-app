import {useRef,useState} from 'react';
import {Html} from '@react-three/drei';
import {useThree} from '@react-three/fiber';
import {Vector3} from 'three';
import {equipmentDimensions} from './equipmentModel.js';

export default function PlacementMarquee({equipment,onDone}){
  const {size,camera}=useThree();
  const origin=useRef(),press=useRef();
  const [box,setBox]=useState(null);
  const rect=e=>{
    const r=e.currentTarget.getBoundingClientRect();
    const x=e.clientX-r.left,y=e.clientY-r.top;
    return {left:Math.min(press.current.x,x),top:Math.min(press.current.y,y),
      width:Math.abs(x-press.current.x),height:Math.abs(y-press.current.y)};
  };
  const finish=e=>{
    if(press.current?.id!==e.pointerId)return;
    const b=rect(e);
    press.current=null;
    const point=new Vector3();
    const ids=equipment.filter(item=>{
      point.fromArray(item.position);
      point.y+=equipmentDimensions(item)[1]/2;
      point.applyMatrix4(origin.current.matrixWorld).project(camera);
      const x=(1+point.x)*size.width/2,y=(1-point.y)*size.height/2;
      return Math.abs(point.z)<=1&&x>=b.left&&x<=b.left+b.width&&y>=b.top&&y<=b.top+b.height;
    }).map(item=>item.id);
    onDone(ids,e.shiftKey);
  };
  return <group ref={origin}>
    <Html calculatePosition={()=>[0,0]} zIndexRange={[24,24]}>
      <div data-testid="placement-marquee" style={{width:size.width,height:size.height,cursor:'crosshair',touchAction:'none',overflow:'hidden',position:'relative'}}
        onPointerDown={e=>{
          if(e.button!==0||press.current)return;
          const r=e.currentTarget.getBoundingClientRect();
          press.current={x:e.clientX-r.left,y:e.clientY-r.top,id:e.pointerId};
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e=>{if(press.current?.id===e.pointerId)setBox(rect(e));}}
        onPointerCancel={()=>{press.current=null;setBox(null);}} onPointerUp={finish}>
        {box&&<div style={{...box,position:'absolute',background:'#e7be692b',border:'2px solid #e8ba63',pointerEvents:'none'}}/>}
      </div>
    </Html>
  </group>;
}
