import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bounds, Line, OrbitControls } from '@react-three/drei';
import { WallBindingResult, wallMountNumber } from './WallRouteBindingPanel.jsx';
import WallMountInspectionDialog from './WallMountInspectionDialog.jsx';
import { applyWallRouteRelocations, previewWallRouteRelocations } from './wallRouteRelocation.js';
import { serviceLength } from './servicesModel.js';

const OLD = '#f2ad65', NEXT = '#62d7b4', ANCHOR = '#ebeff0', CONFLICT = '#f07772';

function RouteComparison({row,onClose}) {
  const dialog=useRef(null);
  useEffect(()=>dialog.current.showModal(),[]);
  const {route,candidate,previews,conflicts} = row;
  const first = route.points[0], last = route.points.at(-1);
  const fixed = [first,last].filter((point,index)=>point.every((n,i)=>Math.abs(n-(index===0?candidate.points[0]:candidate.points.at(-1))[i])<1e-7));
  const span=Math.max(.2,serviceLength(candidate)/12);
  return <dialog ref={dialog} className="wall-mount-dialog wall-route-comparison" aria-label="Сравнение трассы в 3D"
    data-testid="wall-route-comparison" onCancel={event=>{event.preventDefault();onClose();}}>
    <header><div><strong>{route.name||route.id}</strong><small>Расположение трассы после изменения стены</small></div>
      <button type="button" className="vw-button" aria-label="Закрыть сравнение" onClick={onClose}>×</button>
    </header>
    <div className="wall-mount-canvas">
      <Canvas frameloop="demand" dpr={[1,1.5]} camera={{position:[6,4,6],fov:43}}>
        <color attach="background" args={['#1c292e']}/>
        <OrbitControls makeDefault/>
        <Bounds fit clip observe margin={1.35}>
          <Line points={route.points} color={OLD} lineWidth={3} dashed dashScale={1/span} dashSize={.13} gapSize={.07}/>
          <Line points={candidate.points} color={NEXT} lineWidth={3}/>
          {fixed.map((point,i)=><mesh key={i} position={point}>
            <sphereGeometry args={[span*.11,12,8]}/><meshBasicMaterial color={ANCHOR}/>
          </mesh>)}
          {conflicts.map(({point},i)=><mesh key={i} position={point}>
            <sphereGeometry args={[span*.15,12,8]}/><meshBasicMaterial color={CONFLICT}/>
          </mesh>)}
          {previews.filter(item=>item.wall&&item.face).map(({wall,face,levels,index})=>{
            const dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,length=Math.hypot(dx,dz);
            const edge=wall.thickness/2*face.side;
            const corner=(u,y)=>[wall.x1+(dx*u-dz*edge)/length,y,wall.z1+(dz*u+dx*edge)/length];
            return <Line key={index} points={[corner(face.from,levels.bottomM),corner(face.to,levels.bottomM),
              corner(face.to,levels.topM),corner(face.from,levels.topM),corner(face.from,levels.bottomM)]}
              color="#80989f" lineWidth={1} transparent opacity={.5}/>;
          })}
        </Bounds>
      </Canvas>
    </div>
    <footer className="wall-route-legend">
      <span style={{color:OLD}}>Пунктир · текущая трасса</span>
      <span style={{color:NEXT}}>Сплошная · предлагаемый путь</span>
      {fixed.length>0&&<span style={{color:ANCHOR}}>Белые точки · сохранённые концы</span>}
      {conflicts.length>0&&<span style={{color:CONFLICT}}>Красные точки · пересечения</span>}
    </footer>
  </dialog>;
}

export default function WallRouteRelocationPanel({project,previous,onApply,onEdit}) {
  const result=useMemo(()=>previewWallRouteRelocations(project,previous),[project,previous]);
  const [active,setActive]=useState(previous[0].routeId);
  const [comparison,setComparison]=useState(false);
  const [inspection,setInspection]=useState(null);
  const [error,setError]=useState('');
  const row=result.rows.find(item=>item.id===active) || result.rows[0];
  const oldLength=row.route&&serviceLength(row.route);
  const newLength=row.candidate&&serviceLength(row.candidate);
  const displacement = (a,b) => Math.round(Math.hypot(a[0]-b[0],a[2]-b[2])*1000);
  const messages = [...new Set([...(row.issues||[]),...(row.conflicts||[]).map(item=>item.message)])];
  const endpointName = side => project.devices.find(item=>item.id===row.route?.[side+'Id'])?.name ||
    project.equipment.find(item=>item.id===row.route?.[side+'Port']?.equipmentId)?.name;
  const endpoints = [endpointName('source'),endpointName('destination')];
  return <section className="wall-binding vw-route-rebuild" data-testid="wall-binding-relocation">
    <h2>Перестроение трасс</h2>
    <p>Черновик планировки и трасс. Изменения вступят в силу после применения.</p>
    {result.rows.length>1&&<label className="vw-field">
      <span>Затронутые трассы</span>
      <select value={row.id} onChange={event=>setActive(event.target.value)}>
        {result.rows.map(item=><option key={item.id} value={item.id}>
          {item.route?.name || item.id}{item.issues?.length||item.conflicts?.length?' · проверить':''}
        </option>)}
      </select>
    </label>}
    <h3>{row.route?.name||row.id}</h3>
    {endpoints.some(Boolean)&&<p>Подключения · {endpoints.map(name=>name||'Свободный конец').join(' → ')}</p>}
    {row.candidate&&<>
      <p data-testid="wall-relocation-length">Длина {wallMountNumber(oldLength)} → {wallMountNumber(newLength)} м
        {Math.abs(newLength-oldLength)>.0001&&<> ({newLength>oldLength?'+':'−'}{wallMountNumber(Math.abs(newLength-oldLength))} м)</>}
      </p>
      {row.changed.size>0?<button className="vw-button" type="button" data-testid="compare-wall-routes"
        onClick={()=>setComparison(true)}>Сравнить трассы в 3D</button>:<p>Координаты трассы подходят. Обновится привязка.</p>}
    </>}
    {messages.length>0&&<ul role="status">{messages.map(message=><li key={message}>{message}</li>)}</ul>}
    {row.previews?.map((preview,index)=><details key={preview.index} open={row.previews.length===1?true:undefined}>
      <summary>Привязка участка {row.anchors[index].index+1}</summary>
      {row.changed.size>0&&<p>Сдвиг начала — {displacement(row.anchors[index].start,preview.start)} мм,
        конца — {displacement(row.anchors[index].end,preview.end)} мм.</p>}
      <WallBindingResult preview={preview} onInspect={()=>setInspection(preview)}/>
    </details>)}
    {result.canApply ? <button type="button" className="vw-button vw-button-primary" data-testid="wall-relocation-apply"
      onClick={()=>{try{onApply(applyWallRouteRelocations(project,previous));}catch(cause){setError(cause.message);}}}>
      Применить планировку и трассы
    </button> : <>
      <p>Сначала проверьте отмеченные трассы. Для ручного редактирования можно применить планировку отдельно.</p>
      {messages.length>0&&<button type="button" className="vw-button" onClick={()=>{
        const index = row.previews?.findIndex(preview=>!preview.canApply);
        try{onEdit(row.anchors[Math.max(index??0,0)]);}catch(cause){setError(cause.message);}
      }}>Применить планировку и открыть трассу</button>}
    </>}
    {error&&<p role="alert">{error}</p>}
    {comparison&&<RouteComparison row={row} onClose={()=>setComparison(false)}/>}
    {inspection&&<WallMountInspectionDialog preview={inspection} onClose={()=>setInspection(null)}/>}
  </section>;
}
