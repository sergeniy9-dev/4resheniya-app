import {useState} from 'react';
import {editWall} from './planGeometry.js';
import {FRAME_SOURCE,partitionFrameLayout} from './partitionFrame.js';
import PartitionAnchorageEditor from './PartitionAnchorageEditor.jsx';
import PartitionOpeningEditor from './PartitionOpeningEditor.jsx';
import {partitionSheathing} from './partitionSheathing.js';
import PartitionInsulationEditor from './PartitionInsulationEditor.jsx';
export default function PartitionFrameEditor({wall,geometry,apply}) {
  const [profile,setProfile]=useState(wall.frameAssembly?.profileMm||75);
  const [sheetHeight,setSheetHeight]=useState(wall.frameAssembly?.sheetHeightMm||3000);
  const layout=wall.frameAssembly?partitionFrameLayout(wall,geometry.height,geometry.openings):null;
  const cut=wall.frameAssembly?partitionSheathing(wall,geometry.height,geometry.openings):null;
  if(wall.type!=='partition'||wall.material!=='gkl')return null;
  return <details className="pe-form"><summary>Каркас ПН/ПС · однослойная обшивка</summary>
    <p className="pe-hint">Геометрическая раскладка по принципу С111, не подтверждение применимости системы. Только сплошные стены без поперечных стыков. Шаг стоек 600 мм, шурупов не более 250 мм; TN25, лист 12,5 мм с каждой стороны.</p>
    <label className="pe-field"><span>Профиль, мм</span><select value={profile} onChange={e=>setProfile(Number(e.target.value))}>{[50,75,100].map(n=><option key={n}>{n}</option>)}</select></label>
    <label className="pe-field"><span>Длина листа, мм</span><select value={sheetHeight} onChange={e=>setSheetHeight(Number(e.target.value))}>{[2500,3000,4000].map(n=><option key={n}>{n}</option>)}</select></label>
    <button className="vw-button" disabled={!!wall.construction} onClick={()=>apply(()=>editWall(geometry,wall.id,{thickness:(profile+25)/1000,frameAssembly:{...wall.frameAssembly,system:'c111-layout-v1',profileMm:profile,sheetHeightMm:sheetHeight}}))}>Применить каркас и толщину {profile+25} мм</button>
    {wall.construction&&<p>Сначала уберите отдельный послойный состав: две модели одной стены одновременно не назначаются.</p>}
    {wall.frameAssembly&&<button className="vw-button" onClick={()=>apply(()=>editWall(geometry,wall.id,{frameAssembly:undefined}))}>Убрать каркас (толщина останется)</button>}
    {layout&&<><p>Состояние: {layout.status==='layout'?'Раскладка рассчитана':'Неполный расчёт'}</p>{layout.quantities&&<p>ПС: {layout.quantities.studCount} шт. / {layout.quantities.studLengthM.toFixed(2)} м · ПН: {layout.quantities.trackLengthM.toFixed(2)} м · обшивка: {layout.quantities.boardAreaM2.toFixed(2)} м² · TN25: {layout.quantities.screwCount} шт.</p>}{layout.warnings.map(w=><p key={w} className="pe-hint">{w}</p>)}</>}
    {layout?.status==='layout'&&<svg aria-label="Раскладка ПС и шурупов первой стороны" role="img" viewBox={`0 0 ${layout.length} ${geometry.height}`} style={{width:'100%',background:'#12212a'}}>
      {layout.studs.map(s=><line key={s.id} x1={s.z+layout.length/2} x2={s.z+layout.length/2} y1="0" y2={geometry.height} stroke="#8196a4" strokeWidth=".02"/>)}
      {layout.sheets.filter(s=>s.side===-1).map(s=><rect key={s.id} x={s.fromMm/1000} y={geometry.height-s.topMm/1000} width={(s.toMm-s.fromMm)/1000} height={(s.topMm-s.bottomMm)/1000} fill="none" stroke="#c7bfa8" strokeWidth=".008"/>)}
      {layout.screws.filter(s=>s.side===-1).map(s=><circle key={s.id} cx={s.point[2]+layout.length/2} cy={geometry.height-s.point[1]} r=".012" fill="#64e4b1"/>)}
    </svg>}
    {cut&&<section><h4>Обшивка вокруг двери</h4><p>{cut.areaM2===null?'Схема не рассчитана':`Площадь нетто двух сторон: ${cut.areaM2.toFixed(2)} м². Крепёж обшивки не рассчитан.`}</p>{cut.warnings.map(w=><p key={w} className="pe-hint">{w}</p>)}{[-1,1].map(side=><svg key={side} aria-label={`Раскрой обшивки: сторона ${side}`} role="img" viewBox={`0 0 ${Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1)} ${geometry.height}`} style={{width:'100%',background:'#12212a'}}>{cut.pieces.filter(p=>p.side===side).map(p=><rect key={p.id} x={p.fromMm/1000} y={geometry.height-p.topMm/1000} width={(p.toMm-p.fromMm)/1000} height={(p.topMm-p.bottomMm)/1000} fill="#b2bfca" stroke="#12212a" strokeWidth=".006"/>)}</svg>)}</section>}
    <p className="pe-hint">Включите «Сквозь стены», наведите перекрестие на стену: крепёж подсветится группой. Позиции крепления и лента ПН считаются отдельно ниже. Раскрой закупочных листов, боковые примыкания и крепления навесных нагрузок пока не рассчитаны.</p>
    <a href={FRAME_SOURCE} target="_blank" rel="noreferrer">Документация КНАУФ · каталог 2026, стр. 80</a>
    {wall.frameAssembly&&<PartitionAnchorageEditor wall={wall} geometry={geometry} apply={apply}/>}
    {wall.frameAssembly&&<PartitionOpeningEditor wall={wall} geometry={geometry} apply={apply}/>}
    {wall.frameAssembly&&<PartitionInsulationEditor wall={wall} geometry={geometry} apply={apply}/>}
  </details>;
}
