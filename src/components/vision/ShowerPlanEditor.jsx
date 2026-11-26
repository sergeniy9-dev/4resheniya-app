import {useEffect,useRef} from 'react';
import {polygonBounds} from './polygonGeometry.js';
import {showerWithinRoom} from './showerAssembly.js';

const round=(value,step=.01)=>Math.round(value/step)*step;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export default function ShowerPlanEditor({room,draft,onChange}) {
 const svg=useRef(null),gesture=useRef(null),change=useRef(onChange);
 change.current=onChange;
 const bounds=polygonBounds(room.contour),fits=showerWithinRoom(draft,room);
 const margin=Math.max(bounds.width,bounds.depth)*.08;
 const view=[bounds.minX-margin,bounds.minZ-margin,bounds.width+margin*2,bounds.depth+margin*2];
 const unit=Math.max(bounds.width,bounds.depth)/25;
 const cancel=()=>{const active=gesture.current;gesture.current=null;if(active)change.current(active.original);};
 useEffect(()=>{const blur=()=>cancel();window.addEventListener('blur',blur);return()=>window.removeEventListener('blur',blur);},[]);
 const point=event=>{
  const matrix=svg.current?.getScreenCTM();
  if(!matrix)return null;
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  return {x:p.x,z:p.y};
 };
 const start=(event,resize=false)=>{
  if(event.button!==0)return;
  const p=point(event);if(!p)return;
  event.preventDefault();event.stopPropagation();
  svg.current.focus();svg.current.setPointerCapture(event.pointerId);
  gesture.current={pointerId:event.pointerId,start:p,original:{...draft},resize};
 };
 const move=event=>{
  const active=gesture.current;if(!active||active.pointerId!==event.pointerId)return;
  const p=point(event);if(!p)return;
  const step=event.altKey ? .001 : .01,dx=p.x-active.start.x,dz=p.z-active.start.z;
  const patch=active.resize?
   {widthM:clamp(round(active.original.widthM+dx,step),.3,5),depthM:clamp(round(active.original.depthM+dz,step),.3,5)}:
   {x:clamp(round(active.original.x+dx,step),-100,100),z:clamp(round(active.original.z+dz,step),-100,100)};
  onChange({...active.original,...patch});
 };
 const keyboard=(event,resize=false)=>{
  const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},delta=arrows[event.key];
  if(!delta)return;
  event.preventDefault();event.stopPropagation();
  const step=event.altKey ? .001 : event.shiftKey ? .1 : .01;
  const keys=resize?['widthM','depthM']:['x','z'];
  const patch=Object.fromEntries(keys.map((key,i)=>[key,clamp(round(draft[key]+delta[i]*step,step),resize ? .3 : -100,resize ? 5 : 100)]));
  onChange({...draft,...patch});
 };
 return <div className="shower-plan" data-testid="shower-plan" data-fits={fits}>
  <div className="shower-plan__heading"><strong>Зона на плане комнаты</strong><span>{draft.widthM.toFixed(2)} × {draft.depthM.toFixed(2)} м</span></div>
  <svg ref={svg} viewBox={view.join(' ')} tabIndex={0} role="group" aria-label="Редактор зоны душевой на плане" onPointerMove={move} onPointerUp={event=>{if(gesture.current?.pointerId===event.pointerId){gesture.current=null;svg.current.releasePointerCapture(event.pointerId);}}} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={event=>{if(event.key==='Escape'&&gesture.current){event.preventDefault();cancel();}}}>
   <polygon points={room.contour.map(p=>`${p.x},${p.z}`).join(' ')} className="shower-plan__room"/>
   <rect className="shower-plan__zone" x={draft.x} y={draft.z} width={draft.widthM} height={draft.depthM} tabIndex={0} role="button" aria-label="Переместить душевую: перетаскивание или стрелки" data-testid="shower-plan-move" onPointerDown={event=>start(event)} onKeyDown={event=>keyboard(event)}/>
   <line x1={draft.x+.03} x2={draft.x+draft.widthM-.03} y1={draft.z+.035} y2={draft.z+.035} className="shower-plan__drain"/>
   <path d={draft.slopePercent>=0?`M ${draft.x+draft.widthM/2} ${draft.z+draft.depthM*.7} v ${-draft.depthM*.35} l ${-unit*.4} ${unit*.5} m ${unit*.4} ${-unit*.5} l ${unit*.4} ${unit*.5}`:`M ${draft.x+draft.widthM/2} ${draft.z+draft.depthM*.3} v ${draft.depthM*.35} l ${-unit*.4} ${-unit*.5} m ${unit*.4} ${unit*.5} l ${unit*.4} ${-unit*.5}`} className="shower-plan__arrow"/>
   <circle className="shower-plan__handle" cx={draft.x+draft.widthM} cy={draft.z+draft.depthM} r={unit*.6} aria-hidden="true" pointerEvents="none"/>
   <circle className="shower-plan__handle-hit" cx={draft.x+draft.widthM} cy={draft.z+draft.depthM} r={unit*1.8} tabIndex={0} role="button" aria-label="Изменить размер душевой: перетаскивание или стрелки" data-testid="shower-plan-resize" onPointerDown={event=>start(event,true)} onKeyDown={event=>keyboard(event,true)}/>
  </svg>
  <p className="shower-plan__state" role="status">{fits?'Контур в границах комнаты · монтаж ещё не проверен':'Контур выходит за комнату · сохранение недоступно'}</p>
  <small>Тяните зону, за круг — размер. Стрелки: 10 мм, Shift: 100 мм, Alt: 1 мм. Escape отменяет текущий перенос. Белая линия — трап, стрелка — направление уклона.</small>
 </div>;
}
