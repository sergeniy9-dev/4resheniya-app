import {floorLevels,floorElevationConsequences} from './floorElevation.js';
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';

export default function FloorElevationControls({project,room,rooms,construction,onDatumChange}) {
 const levels=floorLevels(construction),saved=floorLevels(project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId)?.construction);
 const effects=floorElevationConsequences(project,room,construction,rooms);
 const delta=levels.finishedMm-saved.finishedMm;
 const neighbours=[...new Map(effects.doors.flatMap(d=>d.sides).filter(s=>s.surfaceId!==room.surfaceId).map(s=>[s.surfaceId,s])).values()];
 const change=(key,value)=>onDatumChange({...construction.datum,[key]:value});
 return <section className="floor-elevation" data-testid="floor-elevation">
  <h4>Основание и чистовой уровень</h4>
  <p>Отметки в мм от общего проектного нуля квартиры. Ноль не означает верх бетонной плиты; толщина самой плиты здесь не моделируется.</p>
  <label className="floor-inspector__wet"><input type="checkbox" data-testid="floor-anchor-toggle" checked={levels.explicit} onChange={e=>onDatumChange(e.target.checked?{mode:'base-fixed',baseMm:levels.baseMm,source:''}:null)}/> Зафиксировать отметку основания</label>
  {levels.explicit?<>
   <div className="floor-stack-thickness"><span>Верх основания, мм</span><div>
    <button className="vw-button" type="button" aria-label="Понизить основание на 10 мм" onClick={()=>change('baseMm',Math.max(-10000,construction.datum.baseMm-10))}>−</button>
    <input name="baseElevationMm" aria-label="Отметка основания, мм" type="number" step="any" min="-10000" max="10000" value={construction.datum.baseMm} onChange={e=>change('baseMm',e.target.value===''?'':Number(e.target.value))}/>
    <button className="vw-button" type="button" aria-label="Поднять основание на 10 мм" onClick={()=>change('baseMm',Math.min(10000,construction.datum.baseMm+10))}>+</button>
   </div></div>
   <label className="pe-field"><span>Источник отметки · проект / обмер</span><input name="floorDatumSource" maxLength={500} value={construction.datum.source} onChange={e=>change('source',e.target.value)}/></label>
   {!levels.source&&<p className="floor-elevation__warning">Источник не указан. Отметка — эскизная, не подтверждённый обмер.</p>}
   {!!neighbours.length&&<div className="floor-stack-add" aria-label="Выровнять чистовой уровень">{neighbours.map(s=><button type="button" className="vw-button" key={s.surfaceId} onClick={()=>change('baseMm',s.finishedMm-levels.thicknessMm)}>Вровень с {s.name} · {fmt(s.finishedMm)} мм{s.explicit?'':' · условно'}</button>)}</div>}
  </>:<p>Прежний режим: чистый пол остаётся на 0 мм, добавление толщины опускает условное основание. Включение привязки сначала сохранит этот уровень; затем основание будет неподвижным.</p>}
  <dl data-testid="floor-level-summary"><div><dt>Основание</dt><dd>{fmt(levels.baseMm)} мм{!levels.explicit?' · условно':''}</dd></div><div><dt>Все слои</dt><dd>{fmt(levels.thicknessMm)} мм</dd></div><div><dt>Чистый пол</dt><dd>{fmt(levels.finishedMm)} мм</dd></div><div><dt>До верха стен</dt><dd>{fmt(effects.clearRoomHeightMm)} мм</dd></div></dl>
  <p>Черновик{levels.finishedMm===null?': задайте отметку основания для расчёта':Math.abs(delta)>.000001?`: после сохранения уровень изменится на ${delta>0?'+':''}${fmt(delta)} мм`:': чистовой уровень не меняется'}. Мебель, приборы, плинтусы, двери и трассы автоматически не перемещаются.</p>
  {levels.finishedMm!==null&&<details className="floor-stack-calculations" data-testid="floor-level-effects"><summary>Пороги и последствия изменения высоты</summary>
   {effects.doors.length?effects.doors.map(door=>{const side=door.sides.find(s=>s.surfaceId===room.surfaceId);return <article key={door.openingId}><strong>{door.name}</strong><p>Низ проёма относительно пола: {fmt(side.sillOffsetMm)} мм{side.sillOffsetMm<0?' · пол выше нижнего края проёма':''}.</p>{side.clearHeightMm!==null&&<p>Геометрический просвет: {fmt(side.clearHeightMm)} мм.</p>}{door.deltaMm!==null&&<p>Перепад между комнатами: {fmt(Math.abs(door.deltaMm))} мм.{door.sides.some(s=>!s.explicit)?' Соседние отметки частично условные.':''}</p>}</article>}):<p>Не найдены дверные проёмы с определённым примыканием к этой комнате.</p>}
   <p>Габариты полотна, открывание, подвесной потолок и допустимость перепада не проверены.</p>
   {effects.equipment.length>0&&<><h4>Оборудование · по положению центра</h4>{effects.equipment.map(item=><p key={item.id}>{item.name}: низ {fmt(item.bottomOffsetMm)} мм от пола{item.bottomOffsetMm<-.001?' · ниже покрытия, проверить размещение':''}.</p>)}</>}
   {effects.devices.length>0&&<><h4>Приборы · по точке установки</h4>{effects.devices.map(item=><p key={item.id}>{item.name}: {fmt(item.heightMm)} мм от пола.</p>)}</>}
   <p>Трасс с точками в помещении: {effects.routes.length}. Их отметки не меняются; заложение и соединения требуют повторной проверки. Пересечения между точками и монтажные оболочки этим списком не проверяются.</p>
  </details>}
 </section>;
}
