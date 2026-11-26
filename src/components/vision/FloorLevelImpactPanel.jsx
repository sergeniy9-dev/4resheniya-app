import {FloorBindingSection} from './FloorRouteBindingPanel.jsx';
import './FloorLevelImpactPanel.css';
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:2}):'не задано';
const labels={unchanged:'Без изменения',fits:'Помещается · обновить привязку',conflict:'Конфликт габарита',incomplete:'Недостаточно данных',stale:'Прежняя привязка устарела'};
export default function FloorLevelImpactPanel({impact,refreshBindings,onRefresh,onInspect,activeKey=''}) {
  if(!impact)return null;
  return <section className="floor-impact" data-testid="floor-level-impact">
    <h4>Уровни и монтаж · до применения</h4>
    <p>Один ноль проекта. Геометрия пола меняется в черновике; оси трасс и точки подключения остаются на своих отметках.</p>
    <details><summary>Основание → черновой → чистый пол</summary>{impact.levels.map(r=><article key={r.room.surfaceId} className="floor-impact-level"><strong>{r.room.name}</strong>{[['baseMm','Основание'],['roughTopMm','Черновой'],['finishedMm','Чистый']].map(([key,label])=><div key={key}><span>{label}</span><span>{fmt(r.before[key])} → <b>{fmt(r.after[key])} мм</b></span></div>)}{!r.after.explicit&&<small>Прежняя условная привязка: чистый пол на нуле.</small>}{r.after.roughMessage&&<small>{r.after.roughMessage}</small>}</article>)}</details>
    {impact.bindings.length?<>
      <p>{impact.bindings.length} сохранённых привязок в выбранной зоне. Близость трубы к полу сама по себе привязку не создаёт.</p>
      {impact.refreshable>0&&<label className="floor-impact-confirm"><input type="checkbox" data-testid="floor-impact-refresh" checked={refreshBindings} onChange={e=>onRefresh(e.target.checked)}/><span>При сохранении обновить {impact.refreshable} подходящих привязок в том же слое, без перемещения</span></label>}
      {impact.bindings.map(b=><article className="floor-impact-card" key={b.key} data-status={b.status} data-testid="floor-impact-binding" data-route-id={b.routeId}>
        <strong>{b.name} · {b.index>=0?`участок ${b.index+1}`:'участок изменён'}</strong><span className="floor-impact-status">{labels[b.status]}</span>
        <small>{impact.levels.find(r=>r.room.surfaceId===b.surfaceId)?.room.name} · {b.preview?.layer?.material||b.previousLayer?.material||'слой не найден'}</small><p>{b.message}</p>
        {b.preview&&<><div className="floor-impact-gaps"><span>Снизу {fmt(b.preview.bottomGapMm)} мм</span><span>Сверху {fmt(b.preview.topGapMm)} мм</span></div>
          {onInspect&&b.preview.start&&Number.isFinite(b.preview.radiusM)&&b.preview.rows?.length>0&&<button type="button" data-testid="floor-impact-inspect" aria-pressed={activeKey===b.key} onClick={()=>onInspect(activeKey===b.key?null:b)}>Осмотреть габарит в 3D</button>}
          <details><summary>Разрез и причины</summary><FloorBindingSection preview={b.preview}/>{[...b.preview.errors,...b.preview.unknown].map(m=><p key={m}>{m}</p>)}</details></>}
      </article>)}
      {impact.affectedRouteIds.length>0&&<p>При сохранении статус готовности затронутых трасс вернётся в «Запланировано». Старые акты сохранятся как записи, но не подтверждают изменённый монтаж. Конфликтные и прежние устаревшие привязки не обновляются.</p>}
    </>:<p>Явных привязок трасс к слоям здесь нет. Их можно задать через «Связи → Монтаж → Настроить участок». Автоматическое размещение по названию способа прокладки не выполняется.</p>}
    <small>Это геометрия прямого габарита и резерва, не подбор фитингов, технология, проверка несущей способности или разрешение монтажа.</small>
  </section>;
}
