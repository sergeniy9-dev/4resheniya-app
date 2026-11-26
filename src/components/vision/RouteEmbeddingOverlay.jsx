import {useMemo} from 'react';
import {Line} from '@react-three/drei';
import {INSTALLATION_METHODS,installationSectionIndex} from './routeInstallation.js';
import {wallEmbedding} from './routeEmbedding.js';
import {embeddingSection} from './embeddingSection.js';

// Inspection overlay uses model coordinates; never offsets a route to imply embedment.
export function embeddingSegments(route) {
  return route.points.slice(0,-1).map((start,index)=>{
    const end=route.points[index+1];
    const section=(route.installationSections||[]).find(s=>installationSectionIndex(route,s)===index);
    return {index,start,end,section,length:Math.hypot(...end.map((v,i)=>v-start[i]))};
  }).filter(s=>s.length>1e-7);
}

export function EmbeddingControls({route,plan,finishes,enabled,onToggle,index,onIndex,cutaway,onCutaway,inline=false}) {
  const segments=useMemo(()=>embeddingSegments(route),[route]);
  const selected=segments.find(s=>s.index===index);
  const embedding=selected?wallEmbedding(plan,selected.start,selected.end):null;
  const section=selected?embeddingSection(plan,finishes,selected):null;
  const sectionScale=section?280/(section.substrateMm+section.plasterMm):1;
  return <section style={{position:inline?'relative':'absolute',left:inline?'auto':16,bottom:inline?'auto':70,zIndex:5,background:'#18272fee',color:'#edf4f5',padding:12,borderRadius:8,maxWidth:inline?'100%':'min(360px, calc(100% - 32px))',maxHeight:inline?'none':'50%',overflowY:'auto',marginBottom:inline?16:0}} aria-label="Просмотр заложения">
    <strong>{route.name||'Выбранная трасса'}</strong>
    <div><button className="vw-button" aria-pressed={enabled} onClick={onToggle}>{enabled?'Скрыть подсветку':'Показать заложение'}</button></div>
    {enabled&&<>
      <label>Участок <select aria-label="Участок заложения" value={selected?.index??''} onChange={e=>onIndex(Number(e.target.value))}><option value="" disabled>Выберите участок</option>{segments.map(s=><option key={s.index} value={s.index}>{s.index+1} · {s.length.toFixed(2)} м</option>)}</select></label>
      {section&&<div><svg viewBox="0 0 320 90" role="img" aria-label="Поперечный разрез основания и штукатурки"><rect x="20" y="10" width={section.substrateMm*sectionScale} height="40" fill="#87949a"/><rect x={20+section.substrateMm*sectionScale} y="10" width={section.plasterMm*sectionScale} height="40" fill="#e1cfa9"/>{section.inside&&<line x1={20+section.axisMm*sectionScale} x2={20+section.axisMm*sectionScale} y1="5" y2="55" stroke="#42d5bb" strokeWidth="2"/>}<text x="20" y="75" fill="white" fontSize="11">Основание {section.substrateMm} мм · штукатурка {section.plasterMm} мм</text></svg><small>{section.inside?'Зелёная линия — фактическая ось трассы.':'Ось трассы вне показанных слоёв.'} Поперечный разрез в масштабе; диаметр изделия и финиш не показаны. До поверхности штукатурки: {(section.substrateMm+section.plasterMm-section.axisMm).toFixed(1)} мм.</small></div>}
      <label style={{display:'block',marginTop:8}}><input type="checkbox" checked={cutaway} disabled={embedding?.status!=='inside-wall'} onChange={e=>onCutaway(e.target.checked)}/> Раскрыть стену вокруг участка</label>
      {cutaway&&embedding?.status==='inside-wall'&&<small>Смотровое окно проходит через толщину стены. Это только визуальный вырез, не размер штробы; слои отделки отдельно пока не раскрываются.</small>}
      {selected&&<p>Отметки: {selected.start[1].toFixed(3)} → {selected.end[1].toFixed(3)} м.<br/>{selected.section?`${INSTALLATION_METHODS[selected.section.method]} · заданная глубина: ${selected.section.depthMm??'не указана'} мм`:'Способ и глубина участка не заданы.'}</p>}
      {selected&&<p>{embedding.status==='inside-wall'?`Ось участка внутри стены ${embedding.wallId}. До ближайшей грани: ${embedding.depthsMm.map(d=>d.toFixed(1)).join(' → ')} мм. Это расстояние до оси, без учёта радиуса и отделки.`:embedding.status==='ambiguous'?'Участок попадает в несколько стен: требуется явная привязка.':'Заложение в сплошной объём стены не подтверждено. Для пола и потолка нужна привязка к слоям.'}</p>}
      <small>Подсветка показывает реальные координаты сквозь поверхности и не является разрешением штробления. Бирюзовый — есть описание монтажа, жёлтый — оно не задано; цвет не означает нормативное соответствие.</small>
    </>}
  </section>;
}

export default function RouteEmbeddingOverlay({route,index}) {
  const segments=useMemo(()=>embeddingSegments(route),[route]);
  return <group raycast={()=>null} userData={{routeEmbeddingRouteId:route.id,index}}>{segments.map(s=><Line key={s.index} points={[s.start,s.end]} color={s.index===index?'#ffffff':s.section?'#52dcc1':'#efba60'} lineWidth={s.index===index?4:2} transparent opacity={s.index===index?1:.65} depthTest={false} depthWrite={false} renderOrder={1000} raycast={()=>null}/>)}</group>;
}
