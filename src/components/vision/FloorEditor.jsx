import { useMemo, useState } from 'react';
import { ArrowLeft, Layers3 } from 'lucide-react';
import FloorInspector from './FloorInspector.jsx';
import FloorPourEditor from './FloorPourEditor.jsx';
import BaseboardPanel from './BaseboardPanel.jsx';
import RoomFinishPreview from './RoomFinishPreview.jsx';
import PlanOpenings2D from './PlanOpenings2D.jsx';
import { floorHeatingPath } from './floorHeating.js';
import { floorSurfaces } from './surfaceCommands.js';
import { planBounds } from './planGeometry.js';
import {baseboardSegments} from './baseboardModel.js';
import './FloorEditor.css';

const points = contour => contour.map(point => `${point.x},${point.z}`).join(' ');

export default function FloorEditor({ plan, project, onChange, onClose,onSceneReady,saveStatus,saveWarning,initialSurfaceId='',initialMode='pour',initialSection='',guide,onOpenLevelIssue }) {
  const rooms = useMemo(() => floorSurfaces(project), [project]);
  const [surfaceId, setSurfaceId] = useState(rooms.some(r=>r.surfaceId===initialSurfaceId)?initialSurfaceId:rooms[0]?.surfaceId || '');
  const [showHeating, setShowHeating] = useState(true);
  const [pourOpen,setPourOpen]=useState(initialMode==='pour');
  const bounds = planBounds(plan);
  const pad = .8;
  const selected = rooms.find(room => room.surfaceId === surfaceId);

  if(pourOpen)return <FloorPourEditor project={project} onChange={onChange} onClose={onClose} onRoomEditor={()=>setPourOpen(false)} onSceneReady={onSceneReady} saveStatus={saveStatus} saveWarning={saveWarning} guide={guide} onOpenLevelIssue={onOpenLevelIssue}/>;

  return <section className="pe-dialog fe-dialog" role="dialog" aria-modal="true" aria-labelledby="fe-title" onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
    <header className="pe-header"><div><span>4SOLUTIONS VISION · КОНСТРУКЦИИ</span><h2 id="fe-title">Полы и покрытия</h2></div><button className="vw-button" data-testid="open-floor-pour" onClick={()=>setPourOpen(true)}><Layers3 size={15}/>Общая заливка · 3D</button><button className="vw-button" onClick={onClose}><ArrowLeft size={15}/>В проект</button></header>
    <div className="pe-toolbar"><div className="pe-tools"><button className="active"><Layers3 size={15}/>Выбор помещения</button></div><label className="pe-ortho"><input type="checkbox" checked={showHeating} onChange={event => setShowHeating(event.target.checked)}/>Показывать тёплый пол</label><span>Единая геометрия проекта · {plan.walls.length} стен · {plan.openings.length} проёмов</span></div>
    <div className="pe-body">
      <div className="pe-drawing"><div className="pe-drawing-heading"><span>Контур пола определяется планировкой. Здесь задаются конструкция, покрытие и раскладка.</span></div>
        <svg className="pe-svg fe-svg" viewBox={`${-pad} ${-pad} ${bounds.width + pad * 2} ${bounds.depth + pad * 2}`} aria-label="План полов">
          <defs><pattern id="fe-grid" width=".5" height=".5" patternUnits="userSpaceOnUse"><path d="M .5 0 L 0 0 0 .5" fill="none" stroke="#ccd8da" strokeWidth=".012"/></pattern></defs>
          <rect x={-pad} y={-pad} width={bounds.width + pad * 2} height={bounds.depth + pad * 2} fill="url(#fe-grid)"/>
          {rooms.map(room => { const finish = project.surfaceFinishes?.find(item => item.surfaceId === room.surfaceId); const active = room.surfaceId === surfaceId; return <g key={room.surfaceId} className="fe-room" data-active={active || undefined} onClick={() => setSurfaceId(room.surfaceId)}><polygon points={points(room.contour)} fill={active?'#d0bd95':finish?.covering === 'tile' ? '#c9b794' : finish?.covering === 'board' ? '#a77b50' : '#aab1ae'} stroke="#718990" strokeWidth=".025"/><text x={room.label[0]} y={room.label[1]} textAnchor="middle"><tspan x={room.label[0]}>{room.name}</tspan><tspan x={room.label[0]} dy=".22">{room.area.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} м²</tspan></text></g>; })}
          {showHeating && (project.floorHeatingZones || []).map(zone => { const room = rooms.find(candidate => candidate.id === zone.roomId || candidate.surfaceId === zone.surfaceId); if (!room) return null; const path = floorHeatingPath(room, zone); return path.points?.length > 1 ? <polyline key={zone.id} className="fe-heating" points={path.points.map(point => `${point[0]},${point[2]}`).join(' ')}/> : null; })}
          {plan.walls.map(wall => <line key={wall.id} x1={wall.x1} y1={wall.z1} x2={wall.x2} y2={wall.z2} stroke="#71878e" strokeWidth={wall.thickness || .12} pointerEvents="none"/>)}
          <PlanOpenings2D walls={plan.walls} openings={plan.openings}/>
          {(project.baseboards||[]).flatMap(item=>baseboardSegments(project,item).map((segment,index)=><line key={item.id+':'+index} data-testid="floor-baseboard-segment" data-baseboard-id={item.id} x1={segment.start[0]} y1={segment.start[1]} x2={segment.end[0]} y2={segment.end[1]} stroke={selected?.id===item.roomId?'#b98432':'#756b5c'} strokeWidth=".04" pointerEvents="none"/>))}
        </svg>
        <footer><strong>{rooms.length} помещений · {plan.openings.length} проёмов</strong><span>Заливка — выбор комнаты. Тонкие линии вдоль стен — плинтус, с вычетом проёмов.</span></footer>
      </div>
      <aside className="pe-properties">{selected && <RoomFinishPreview key={selected.surfaceId} project={project} room={selected}/>}<div className="pe-property-scroll">{selected ? <><FloorInspector project={project} surfaceId={selected.surfaceId} onChange={onChange} showHeating={showHeating} onShowHeating={setShowHeating} openShower={initialSection==='shower'&&selected.surfaceId===initialSurfaceId} onOpenLevelIssue={onOpenLevelIssue}/><BaseboardPanel project={project} room={selected} onChange={onChange}/></> : <div className="pe-placeholder"><Layers3 size={26}/><h3>Выберите помещение</h3><p>После выбора здесь появятся покрытие, плитка, слои основания, тёплый пол и плинтус.</p></div>}</div></aside>
    </div>
    {guide}
  </section>;
}
