import WallGap from './WallGap.jsx';
import {wallGaps} from './placementGeometry.js';
import PlacementHandles from './PlacementHandles.jsx';
import {useMemo,useState} from 'react';
import {Html} from '@react-three/drei';
import {Vector3} from 'three';
import {Copy,CircleDashed,Check,Minus,Move3d,Plus,RotateCcw,RotateCw,X} from 'lucide-react';
import {equipmentDimensions} from './equipmentModel.js';
import './PlacementTools.css';

const mm=n=>Math.round(n*1000);
const axes=['X','Y','Z'];

export default function PlacementTools({onBegin,onFinish,geometry,onCopy,item,count,preview,onStage,onConfirm,onCancel}) {
  const [mode,setMode]=useState('');
  const offset=mode==='offset';
  const rotate=mode==='rotate'&&count===1;
  const [axis,setAxis]=useState(0);
  const [onlyAxis,setOnlyAxis]=useState(null);
  const [step,setStep]=useState(10);
  const [width,height,depth]=equipmentDimensions(item);
  const angle=item.rotation||0;
  const gaps=useMemo(()=>count===1&&geometry?wallGaps(geometry,item):[],[count,geometry,item]);
  // Anchor to the projected silhouette, including the back corners in an oblique view.
  const project=useMemo(()=>{
    const corners=[];
    for(const x of [-width/2,width/2])for(const y of [0,height])for(const z of [-depth/2,depth/2]){
      corners.push(new Vector3(x,y,z).applyAxisAngle(new Vector3(0,1,0),-angle*Math.PI/180));
    }
    const point=new Vector3();
    return (object,camera,size)=>{
      let top=Infinity,bottom=-Infinity,left=Infinity,right=-Infinity;
      for(const corner of corners){
        point.copy(corner).applyMatrix4(object.matrixWorld).project(camera);
        const x=(1+point.x)*size.width/2,y=(1-point.y)*size.height/2;
        top=Math.min(top,y);bottom=Math.max(bottom,y);
        left=Math.min(left,x);right=Math.max(right,x);
      }
      if(offset||rotate){
        const center=(top+bottom)/2;
        top=Math.min(top,center-84);
        bottom=Math.max(bottom,center+84);
      }
      const h=offset?120:72;
      if(right<0||left>size.width||bottom<0||top>size.height||size.width<300)return [-2000,-2000];
      const x=Math.max(150,Math.min(size.width-150,(left+right)/2));
      if(top>130+h)return [x,top-h-12];
      if(bottom+h+12<size.height-120)return [x,bottom+12];
      if(right+300<size.width)return [right+150,Math.max(120,Math.min(top,size.height-h-120))];
      if(left>300)return [left-150,Math.max(120,Math.min(top,size.height-h-120))];
      return [-2000,-2000];
    };
  },[width,height,depth,angle,offset,rotate]);
  const turn=sign=>onStage(item.id,{rotation:(angle+sign*90+360)%360});
  const move=sign=>{
    setOnlyAxis(axis);
    onStage(item.id,{position:item.position.map((v,i)=>axis===i?Number((v+sign*step/1000).toFixed(6)):v)});
  };
  return <>
    {!rotate&&gaps.map(gap=><WallGap key={gap.wallId} gap={gap} item={item} onStage={onStage}/>)}
    {(offset||rotate)&&<PlacementHandles onBegin={onBegin} onFinish={onFinish} onlyAxis={onlyAxis} key={mode} item={item} height={height} rotate={rotate} step={step} onStage={onStage}/>}
    <Html position={item.position} calculatePosition={project} zIndexRange={[19,15]} eps={.1}>
    <div role="group" aria-label="Быстрая расстановка" className="placement-tools" data-testid="placement-tools"
      onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
      <div className="pt-caption">{count>1?'Выбрано предметов — '+count:
        <>{mm(width)} × {mm(depth)} × {mm(height)} мм <span>{Number(angle.toFixed(2))}°</span></>}</div>
      <div className="pt-row">
        <button aria-pressed={offset} onClick={()=>setMode(offset?'':'offset')}><Move3d/>Сдвиг</button>
        {count===1&&<>
          <button aria-label="На 90° влево" title="На 90° влево" onClick={()=>turn(-1)}><RotateCcw/></button>
          <button className="pt-ring" aria-label="Свободный поворот" title="Тяните кольцо · Shift — шаг 15°" aria-pressed={rotate} onClick={()=>setMode(rotate?'':'rotate')}><CircleDashed/></button>
          <button aria-label="На 90° вправо" title="На 90° вправо" onClick={()=>turn(1)}><RotateCw/></button>
        </>}
        {!preview&&<button title={count===1?'Копировать без подключений · Ctrl + D':'Копировать с внутренними трассами · Ctrl + D'} aria-label={count===1?'Копировать предмет':'Копировать группу'} onClick={onCopy}><Copy/></button>}
        {preview&&<>
          <button aria-label="Отменить размещение" title="Отменить" onClick={onCancel}><X/></button>
          <button className="pt-ok" aria-label="Подтвердить размещение" title={preview.valid?'Разместить':preview.message} disabled={!preview.valid} onClick={onConfirm}><Check/></button>
        </>}
      </div>
      {offset&&<div className="pt-row">
        <select aria-label="Направление сдвига" value={onlyAxis??"all"} onChange={e=>{
            const key=e.target.value;
            setOnlyAxis(key==='all'?null:Number(key));
            if(key!=='all')setAxis(Number(key));
          }}>
          <option value="all">Все · {axes[axis]}</option>
          {axes.map((key,i)=><option value={i} key={key}>{i===1?'Высота':key}</option>)}
        </select>
        <button aria-label="Сдвинуть назад" onClick={()=>move(-1)}><Minus/></button>
        <select aria-label="Шаг сдвига" value={step} onChange={e=>setStep(Number(e.target.value))}>
          {[1,5,10,50,100].map(n=><option key={n} value={n}>{n} мм</option>)}
        </select>
        <button aria-label="Сдвинуть вперёд" onClick={()=>move(1)}><Plus/></button>
      </div>}
    </div>
  </Html></>;
}
