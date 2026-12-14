import {Box,Layers3,Droplets,ArrowUpRight} from 'lucide-react';
import {projectSurfaceOverview} from './projectSurfaceOverview.js';
import './ProjectSurfaceOverview.css';
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';
function Footprint({room,showers}){
 const xs=room.contour.map(p=>p.x),zs=room.contour.map(p=>p.z),x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,d=Math.max(...zs)-z;
 return <svg viewBox={`${x-.1} ${z-.1} ${w+.2} ${d+.2}`} aria-hidden="true"><polygon points={room.contour.map(p=>`${p.x},${p.z}`).join(' ')}/>{showers.map(({shower:s})=><rect key={s.id} x={s.x} y={s.z} width={s.widthM} height={s.depthM}/>)}</svg>;
}
export default function ProjectSurfaceOverview({project,onOpenFloor,onInspectFloor,onOpenPour}){
 const {rows,legacyTiles,legacyShowers,unplacedShowers,orphanFloorLayouts}=projectSurfaceOverview(project);
 return <section className="pso" data-testid="project-surfaces">
  <div className="pw-intro"><span className="pso-kicker">ОДНА МОДЕЛЬ · 2D / 3D / ВЕДОМОСТЬ</span><h3>Полы и душевые вашего проекта</h3><p>Размеры берём из планировки. Здесь — сводка, а кнопки открывают тот же объект и редактор, что в 3D. Повторно вводить ширину комнаты не нужно.</p><button className="vw-button" onClick={onOpenPour}><Layers3 size={16}/>Общая заливка · несколько комнат</button></div>
  {!rows.length&&<p>Сначала замкните стены в «Планировке»: без распознанного помещения нельзя назначить реальную поверхность.</p>}
  <div className="pso-grid">{rows.map(row=><article className="pso-room" key={row.room.surfaceId} data-surface-id={row.room.surfaceId}>
   <header><Footprint room={row.room} showers={row.showers}/><div><h3>{row.room.name}</h3><small>{fmt(row.room.area)} м² внутри стен</small></div><span className="pso-badge">Объект проекта</span></header>
   <dl><div><dt>Покрытие</dt><dd>{row.covering}</dd></div><div><dt>Площадь покрытия комнаты</dt><dd>{row.areaM2===null?'Не определена':`${fmt(row.areaM2)} м²`}</dd></div>{row.finish?.covering==='tile'&&<div><dt>Формат / шов</dt><dd>{row.finish.tile?`${row.finish.tile.widthMm} × ${row.finish.tile.heightMm} / ${row.finish.tile.jointMm??2} мм`:'Формат не задан'}</dd></div>}<div><dt>Состав пола</dt><dd>{row.finish?.construction?.layers?.length?`${row.finish.construction.layers.length} слоёв`:'Не задан'}</dd></div></dl>
   {row.excludedAreaM2>0&&<p>Душевая {fmt(row.excludedAreaM2)} м² вычтена из пола комнаты — её конструкция считается отдельно.</p>}{row.errors.map(e=><p className="pso-warning" key={e}>{e}</p>)}
   {row.showers.map(({shower:s,checks})=><section className="pso-shower" key={s.id} data-shower-id={s.id}><strong><Droplets size={15}/>{s.name}</strong><span>{fmt(s.widthM)} × {fmt(s.depthM)} м · уклон {fmt(s.slopePercent)} % · перепад {fmt(checks.section.riseMm)} мм</span><small>{checks.connection.message}</small><small>{checks.issues.length?`Требует внимания: ${checks.issues.length} вопросов. Откройте узел для подробностей.`:'В модели нет выявленных вопросов; это не подтверждение монтажа.'}</small></section>)}
   <footer><button className="vw-button" data-action="covering" onClick={()=>onOpenFloor(row.room.surfaceId,'covering')}><Layers3 size={15}/>Покрытие</button><button className="vw-button" data-action="shower" onClick={()=>onOpenFloor(row.room.surfaceId,'shower')}><Droplets size={15}/>{row.showers.length?'Открыть душевую':'Добавить душевую'}</button><button className="vw-button" data-action="inspect" onClick={()=>onInspectFloor(row.room.surfaceId)}><Box size={15}/>В 3D<ArrowUpRight size={12}/></button></footer>
  </article>)}</div>
  <p className="pe-hint">Площадь следует контуру и вычету душевой. Формат плитки — параметр укладки, не обещание точного количества резов или закупки для любого контура. Объёмы слоёв и расход выбранных смесей смотрите в общей заливке и ведомости.</p>
  {(legacyTiles.length+legacyShowers.length>0)&&<details className="pso-archive" data-testid="legacy-finish-calculations"><summary>Старые независимые прикидки · {legacyTiles.length+legacyShowers.length}</summary><p>Сохранены без изменений для совместимости с вашим JSON. У них нет связи с поверхностями: это не размещённые объекты и не объёмы работ проекта. Они не заменяют раскладки комнат и не входят в ведомость реальных душевых.</p><ul>{legacyTiles.map((l,i)=><li key={`tile:${i}`}>Плитка: {l.name||l.id} · прямоугольная прикидка {fmt(l.areaWidthM)} × {fmt(l.areaHeightM)} м</li>)}{legacyShowers.map((s,i)=><li key={`shower:${i}`}>Душевая: {s.name||s.id} · прикидка {fmt(s.widthM)} × {fmt(s.depthM)} м, не размещена</li>)}</ul></details>}
  {(unplacedShowers.length+orphanFloorLayouts.length>0)&&<div className="pso-warning" role="status">Есть записи с утраченной связью с комнатой: {unplacedShowers.length+orphanFloorLayouts.length}. Данные сохранены, но не назначены другим помещениям автоматически. Проверьте их связи в JSON перед удалением.</div>}
 </section>;
}
