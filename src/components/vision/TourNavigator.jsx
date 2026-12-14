import {useMemo} from 'react';
import {Box,Footprints,Map} from 'lucide-react';
export default function TourNavigator({rooms,focusRoomId,onRoom,view,onView,compact=false,expanded=false,onToggle,stops=[],activeStopId,onStop,onWaterControls}) {
 const bounds=useMemo(()=>{const points=rooms.flatMap(r=>r.contour||[]);if(!points.length)return null;const xs=points.map(p=>p.x),zs=points.map(p=>p.z);return {x:Math.min(...xs),z:Math.min(...zs),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...zs)-Math.min(...zs)};},[rooms]);
 return <div className={`vw-tour-navigator ${compact?'is-compact':''} ${compact&&expanded?'is-expanded':''}`}>
  <label>{compact?<button className="vw-map-toggle" aria-label="Мини-план" aria-expanded={expanded} onClick={onToggle}><Map size={18}/></button>:<Map size={15}/>}<select aria-label="Обзор помещения в туре" value={focusRoomId} onChange={e=>onRoom(e.target.value)}><option value="">{stops.length?'Вся выставка':'Вся квартира'}</option>{rooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
  {bounds&&(!compact||expanded)&&<svg viewBox={`${bounds.x-.15} ${bounds.z-.15} ${bounds.w+.3} ${bounds.h+.3}`} role="group" aria-label="Мини-план помещений">{rooms.map(r=><polygon key={r.id} points={r.contour.map(p=>`${p.x},${p.z}`).join(' ')} className={focusRoomId===r.id?'active':''} role="button" tabIndex={0} aria-label={`Обзор: ${r.name}`} onClick={()=>onRoom(r.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onRoom(r.id);}}}><title>{r.name}</title></polygon>)}</svg>}
  <div><button aria-pressed={view!=='walk'} onClick={()=>onView('top')}><Box size={14}/>Обзор</button><button aria-pressed={view==='walk'} onClick={()=>onView('walk')}><Footprints size={14}/>Прогулка</button></div>
  {stops.length>0&&(!compact||expanded)&&<div className="vw-tour-stops" aria-label="Маршрут показа">{stops.map(stop=><button key={stop.id}
    type="button" data-testid={'exhibition-stop-'+stop.id} aria-pressed={view==='walk'&&focusRoomId===stop.roomId&&
      (activeStopId?activeStopId===stop.id:!stop.detail)}
    onClick={()=>onStop(stop)}>{stop.label}</button>)}</div>}
  {onWaterControls&&<div className="vw-tour-stops"><button type="button" data-testid="water-stand-controls" onClick={onWaterControls}>Краны щита</button></div>}
 </div>;
}
