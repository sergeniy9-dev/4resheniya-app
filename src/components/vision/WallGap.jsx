import {useState} from 'react';
import {Html,Line} from '@react-three/drei';
import {positionAtGap} from './placementGeometry.js';

export default function WallGap({item,gap,onStage}){
  const [editing,setEditing]=useState(false);
  const {from,to,distance}=gap,y=item.position[1]+.035;
  const mm=Math.round(distance*1000);
  const apply=value=>{
    onStage(item.id,{position:positionAtGap(item,gap,value)});
    setEditing(false);
  };
  return <>
    {mm>0&&<Line points={[[from.x,y,from.z],[to.x,y,to.z]]} color="#276777" depthTest={false} renderOrder={55} lineWidth={1.6} dashed dashSize={.06} gapSize={.025} raycast={()=>null}/>}
    <Html center position={[(from.x+to.x)/2,y,(from.z+to.z)/2]} zIndexRange={editing?[23,22]:[10,9]}>
      {editing?<form className="placement-gap" onSubmit={e=>{e.preventDefault();apply(Number(e.currentTarget.elements.gap.value));}}
        onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')setEditing(false);}}>
        <input aria-label="Зазор до стены, мм" name="gap" type="number" step="1" min="0" required defaultValue={mm} autoFocus onFocus={e=>e.target.select()}/>мм
        <button aria-label="Применить зазор">✓</button>
        <button type="button" onClick={()=>apply(0)}>Вплотную</button>
        <button type="button" aria-label="Закрыть размер" onClick={()=>setEditing(false)}>×</button>
      </form>:<button className="placement-gap" data-wall-gap={gap.wallId} title="Задать расстояние от габарита до грани стены" onClick={()=>setEditing(true)}>{mm} мм</button>}
    </Html>
  </>;
}
