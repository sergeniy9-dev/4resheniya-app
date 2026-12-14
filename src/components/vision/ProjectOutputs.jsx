import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, FileCode2, FileSpreadsheet, Image } from 'lucide-react';
import { assemblyRows, projectReportHtml, projectSvg, quantitiesCsv, reportQuantities } from './projectOutputs.js';
import './ProjectOutputs.css';
import { ceilingSheetSvg, ceilingSheetsHtml, elevationSvg } from './technicalSheets.js';
import ShowerDrainEnvelopeSection from './ShowerDrainEnvelopeSection.jsx';

const fmt = value => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
function download(content, mime, name) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ProjectOutputs({ project, onClose,guide,routeFocusId }) {
  const dialog = useRef(null);
  const focusedRoute = useRef(null);
  const [message, setMessage] = useState('');
  const [wallId, setWallId] = useState(project.geometry.walls[0]?.id || '');
  const [band, setBand] = useState(.5);
  const quantities = reportQuantities(project);
  useEffect(() => {
    if(routeFocusId) focusedRoute.current?.scrollIntoView({block:'center', inline:'nearest'});
  }, [routeFocusId]);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus();
    const keydown = event => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab') return;
      const focusable = dialog.current?.querySelectorAll('button:not([disabled]), a[href], input, select, textarea, [tabindex="0"]');
      if (!focusable?.length) return;
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, [onClose]);

  function exportFile(kind) {
    try {
      if (kind === 'svg') download(projectSvg(project), 'image/svg+xml;charset=utf-8', 'vision-plan.svg');
      if (kind === 'csv') download(quantitiesCsv(project), 'text/csv;charset=utf-8', 'vision-quantities.csv');
      if (kind === 'html') download(projectReportHtml(project), 'text/html;charset=utf-8', 'vision-project-report.html');
      setMessage(kind === 'html' ? 'Отчёт подготовлен для скачивания. Откройте HTML и нажмите Ctrl+P, чтобы сохранить PDF.' : 'Файл подготовлен для скачивания.');
    } catch {
      setMessage('Не удалось подготовить файл. Повторите выгрузку.');
    }
  }

  return <section className="po-dialog" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="po-title">
    <header className="po-header">
      <button className="vw-button" onClick={onClose}><ArrowLeft size={16} />В проект</button>
      <div><h2 id="po-title">Ведомость и отчёт</h2><p>{project.name}</p></div>
      <span>Снимок текущего проекта</span>
    </header>
    <div className="po-scroll">
      {project.equipment?.some(e=>e.assemblyName)&&<section data-testid="assembly-report"><h3>Состав сборок</h3>
        <p>Позиции уже учтены в проекте. Метраж внутренних труб входит в общую длину трасс.</p>
        <div className="po-table-scroll"><table className="po-table"><thead><tr>{['Сборка','Позиция','Производитель / материал','Модель / диаметр','Артикул','Кол-во','Ед.'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{assemblyRows(project).map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div></section>}

      {!!quantities.floorMixPurchase.items.length&&<section data-testid="floor-mix-purchase"><h3>Заливка пола · сухая смесь</h3><p>Расход по источнику выбранного изделия. Запас отдельно, мешки округлены после суммирования комнат. Не масса готового слоя и не подтверждение несущей способности.</p>{quantities.floorMixPurchase.items.map((g,i)=><div key={i}><h4>{g.product.name}</h4><p>{fmt(g.dryKg)} кг без запаса → {fmt(g.requiredKg)} кг с запасом → {g.bags} мешков × {g.product.bagKg} кг. К закупке {fmt(g.purchasedKg)} кг · остаток {fmt(g.remainderKg)} кг.</p><p>Источник: {g.product.source}</p>{g.rooms.map(r=><p key={r.surfaceId+':'+r.layerId}>{r.name}: {fmt(r.areaM2)} м² × {fmt(r.thicknessMm)} мм × {g.product.kgM2Mm} кг/м²/мм = {fmt(r.dryKg)} кг. Запас {r.reservePercent} %.</p>)}</div>)}{quantities.floorMixPurchase.warnings.map(w=><p key={w}>Не определено: {w}</p>)}</section>}
      <section><h3>Монтажные работы · по заданным данным</h3><p>Допустимость штробления не подтверждена. Подрозетники — отдельная введённая ведомость, не автоматический подсчёт 3D-приборов.</p>{quantities.installationWork.warnings.map((w,i)=><p role="alert" key={i}>{w}</p>)}{quantities.installationWork.rows.map((r,i)=><p key={i}>{r.name} · {r.work}: {fmt(r.quantity)} {r.unit}</p>)}</section>
      {!!quantities.wallRouteBindings.length&&<section data-testid="wall-binding-report"><h3>Габариты трасс в стенах</h3><p>Часть общей длины, без повторного количества. Габарит и резерв не подтверждают технологию штробления.</p>{quantities.wallRouteBindings.map(r=><p key={r.routeId+':'+r.sectionIndex}><strong>{r.name}</strong> · {r.status} · {r.message} Наружный габарит {fmt(r.binding.outerDiameterMm)} мм, резерв {fmt(r.binding.clearanceMm)} мм. Источник: {r.binding.source}</p>)}</section>}
      {quantities.wallPreparation.length>0&&<section><h3>Сводная закупка подготовки стен</h3><p>Одинаковые названия, источники и фасовки объединены. Запас уже включён. Округление — после суммирования, а не по каждой стене.</p>{quantities.preparationPurchase.warnings.map((w,i)=><p role="alert" key={i}>Неполный расчёт: {w}</p>)}{quantities.preparationPurchase.items.map((p,i)=><details key={i}><summary>{p.material} · {p.bags} меш. × {p.bagKg} кг</summary><p>Потребность: {fmt(p.requiredKg)} кг · закупка: {fmt(p.purchasedKg)} кг · остаток: {fmt(p.remainderKg)} кг</p>{p.allocations.map((a,j)=><p key={j}>{a.name} · {a.operation}: {fmt(a.kg)} кг</p>)}</details>)}</section>}
      {quantities.wallPreparation.flatMap((r,i)=>r.error?[]:r.quantity.products.map((p,j)=><p key={`prep-${i}-${j}`}><strong>{r.name} · {p.operation}</strong> — {p.material}: {fmt(p.orderedKg)} кг с запасом, {p.bags} меш. по {p.bagKg} кг. Источник: {p.source}</p>))}
      {quantities.wallPreparation.length>0&&<section><h3>Подготовка стен · отдельный расчёт материалов</h3><p>Не добавлен к условной стоимости отделки. Заделка — ручная либо по привязанным штробам. Откосы и совместимость смеси требуют проверки. Для заказа используйте сводную закупку, а не сумму мешков отдельных граней.</p>{quantities.wallPreparation.map((r,i)=><p key={i}><strong>{r.name}</strong> — {r.error||`${fmt(r.quantity.area)} м²; слой ${fmt(r.quantity.layerKg)} кг; заделка ${fmt(r.quantity.fillKg)} кг; суммарно с запасом ${fmt(r.quantity.orderedKg)} кг.`}</p>)}</section>}
      <div className="po-actions" aria-label="Экспорт проекта">
        <button className="vw-button" data-export="svg" onClick={() => exportFile('svg')}><Image size={16} />Скачать SVG</button>
        <button className="vw-button" data-export="csv" onClick={() => exportFile('csv')}><FileSpreadsheet size={16} />Ведомость CSV</button>
        <button className="vw-button vw-button-primary" data-export="html" onClick={() => exportFile('html')}><FileCode2 size={16} />Отчёт HTML</button>
      </div>
      <p className="po-export-help"><Download size={14} />Отчёт содержит план, объёмы и контроль работ. Откройте скачанный HTML и выберите печать → «Сохранить как PDF».</p>
      <p className="po-message" role="status">{message}</p>
      <div className="po-stats">
        <article><span>Пол / потолок, оценка</span><strong>{fmt(quantities.floorArea)} м²</strong><small>{quantities.roomMeasurement.reason ? "Прямоугольная оценка" : "По внутренним граням стен"}</small></article>
        <article><span>Стены · две стороны</span><strong>{fmt(quantities.wallArea)} м²</strong><small>За вычетом проёмов с обеих сторон</small></article>
        <article><span>Все трассы</span><strong>{fmt(quantities.systems.reduce((sum, system) => sum + system.length, 0))} м</strong><small>{quantities.routes.length} трасс, включая скрытые слои</small></article>
        <article><span>Отметки контроля</span><strong>{quantities.review.done} / {quantities.review.total}</strong><small>Заполнено пользователем</small></article>
      </div>
      <p className="po-note">{quantities.floorNote} Стены посчитаны по осям, без откосов, торцов и поправок на пересечения. Трассы — геометрическая длина с подъёмами, без монтажного запаса.</p>
      {!!quantities.raisedFloors.length&&<details><summary>Фальшпол · раскладка по помещениям</summary>
        {quantities.raisedFloors.map(row=><section key={row.surfaceId}><h4>{row.name}</h4>
          {row.error?<p role="alert">{row.error}</p>:<>
            <p>{fmt(row.areaM2)} м² · {row.panels.length} панелей, из них {row.cutCount} с подрезкой · {row.supports.length} опорных точек · {row.hatchCount} люков</p>
            {row.staleHatches.length>0&&<p role="alert">Проверьте люки после изменения контура.</p>}
          </>}
        </section>)}
      </details>}
      {!!quantities.partitionFrames.length&&<details><summary>Каркасы перегородок · геометрическая раскладка</summary>{quantities.partitionFrames.map(f=><section key={f.wallId}><h4>Стена {f.wallId}</h4>{f.quantities&&<p>ПС {fmt(f.quantities.studLengthM)} м · ПН {fmt(f.quantities.trackLengthM)} м · обшивка {fmt(f.quantities.boardAreaM2)} м² · TN25 {f.quantities.screwCount} шт.</p>}{f.warnings.map(w=><p key={w}>{w}</p>)}</section>)}</details>}
      {quantities.partitionFrames.map(f=><p key={`anchors-${f.wallId}`}>Крепление ПН · {f.wallId}: {f.anchorage.quantity===null?'Не определено':`${f.anchorage.quantity} шт. · ${f.anchorage.config.fastener} · лента ${fmt(f.anchorage.tapeLengthM)} м без запаса`}. Несущая способность не проверена.</p>)}
      {quantities.partitionFrames.filter(f=>f.sheathing).map(f=><p key={`cut-${f.wallId}`}>Обшивка {f.wallId}: {f.sheathing.areaM2===null?'Не рассчитана':`${fmt(f.sheathing.areaM2)} м² нетто двух сторон`}. {f.sheathing.warnings.join(' ')}</p>)}
      {quantities.partitionFrames.filter(f=>f.insulation).map(f=><p key={`insulation-${f.wallId}`}>Изоляция {f.wallId} · {f.insulation.config.material}: {f.insulation.quantity?`${fmt(f.insulation.quantity.volumeM3)} м³ · ${fmt(f.insulation.quantity.massKg)} кг`:'Не рассчитана'}. {f.insulation.warnings.join(' ')}</p>)}
      {quantities.partitionFrames.flatMap(f=>f.uaScrews.map(n=><p key={`ua-screws-${f.wallId}:${n.openingId}`}>Обшивка → UA {f.wallId} / {n.openingId}: {n.quantity===null?'Крепёж не определён':`TB25 ${n.quantity} шт. · ${n.config.source}`}. {n.warnings.join(' ')}</p>))}
      {quantities.partitionFrames.flatMap(f=>f.openingNodes.map(n=><p key={`bracket-${f.wallId}:${n.openingId}`}>Крепление UA {n.openingId}: {n.fixing.quantity?`${n.fixing.quantity.brackets} уголка · ${n.fixing.quantity.bolts} болтов · ${n.fixing.quantity.anchors} анкеров. ${n.fixing.warning}`:'Не задано'}</p>))}
      <h3>Помещения</h3>
      {quantities.partitionFrames.flatMap(f=>f.openingNodes.map(n=><p key={`${f.wallId}:${n.openingId}`}>Проём {n.openingId}: {n.quantity?`UA ${fmt(n.quantity.uaLengthM)} м · заготовка перемычки ${fmt(n.quantity.lintelBlankM)} м`:'Узел не рассчитан'}. {n.warnings.join(' ')}</p>))}
      {quantities.roomMeasurement.rooms.length ? <div className="po-table-scroll"><table className="po-table"><thead><tr><th>Помещение</th><th>Площадь</th><th>Периметр</th></tr></thead><tbody>{quantities.roomMeasurement.rooms.map(room => <tr key={room.id}><td>{room.name}</td><td>{fmt(room.area)} м²</td><td>{fmt(room.perimeter)} м</td></tr>)}</tbody></table></div> : <p>{quantities.roomMeasurement.reason || 'Нет замкнутых помещений с полом.'}</p>}
      {!!quantities.wallConstructions.length && <details><summary>Слои стен · объёмы брутто</summary><p>По осям, с вычетом проёмов; без вычета каркаса и инженерии. Не подтверждает монтажную систему.</p>{quantities.wallConstructions.map(w=><section key={w.id}><h4>Стена {w.id} · {fmt(w.areaM2)} м²</h4>{w.rows.map(l=><p key={l.id}>{l.material} · {fmt(l.thicknessMm)} мм · {fmt(l.volumeM3)} м³ · {l.source||'Источник не задан'}</p>)}</section>)}</details>}
      {!!quantities.floorJoints.length && <details><summary>Стыки пола · длина без запаса</summary>{quantities.floorJoints.map(j=><section key={j.openingId}><h4>{j.name} · {j.openingId}</h4><p>{j.product||'Материал не указан'} · {j.lengthM===null?'Длина не определена':`${fmt(j.lengthM)} м`} · {j.widthMm} × {j.heightMm} мм</p><p>{j.source}</p><p>{j.warning}</p></section>)}<p>Не включено в условную стоимость и площадь комнат.</p></details>}
      {!!quantities.showers.length&&<details data-testid="wet-node-quantities"><summary>Узлы душевых · проектные количества</summary>{quantities.showers.map(s=><section key={s.id}><h4>{s.name}</h4>{s.wetNode?<>
        <p>{s.wetNodeReport.status==='error'?'Конфликт геометрии':s.wetNodeReport.status==='unverified'?'Недостаточно данных':'Геометрия задана · монтаж не подтверждён'}. Система: {s.wetNode.material||'не задана'}. Источник: {s.wetNode.source||'не задан'}.</p>
        <div className="po-table-scroll"><table className="po-table po-wet-table"><thead><tr><th>Позиция</th><th>Изделие</th><th>Количество</th></tr></thead><tbody>{[
          ['wallAreaM2','Заходы на стены',s.wetNode.material,'м²'],['bandLengthM','Лента примыкания',s.wetNode.bandProduct,'м'],['cornerCount','Внутренние углы',s.wetNode.cornerProduct,'шт.'],['drainCount','Трап',s.wetNode.drain.product,'шт.'],['collarCount','Манжета',s.wetNode.drain.sealProduct,'шт.']
        ].map(([key,label,product,unit])=>{const value=s.wetNodeReport.quantities[key];return <tr key={key} data-testid={'wet-quantity-'+key} data-value={value??'unknown'}><td>{label}</td><td>{product||'Не задано'}</td><td>{Number.isFinite(value)?`${fmt(value)} ${unit}`:'Не определено'}</td></tr>;})}</tbody></table></div>
        <p>Источник узла трапа: {s.wetNode.drain.source||'не задан'}. Проектный нахлёст: {s.wetNode.drain.minLapMm===null?'не задан':`${fmt(s.wetNode.drain.minLapMm)} мм`}.</p>
        {[...s.wetNodeReport.errors,...s.wetNodeReport.unknown,...s.wetNodeReport.warnings].map(message=><p key={message}>{message}</p>)}
      </>:<p>Примыкания и монтажный узел не описаны; количества не определены.</p>}</section>)}<p>Не добавлено к условной стоимости. Горизонтальный слой гидроизоляции уже входит в сборку душевой и здесь повторно не считается.</p></details>}
      {!!quantities.floorConstructions.length && <details><summary>Слои пола · расчёт по помещениям</summary>{quantities.floorConstructions.map(room=><section key={room.surfaceId}><h4>{room.name}</h4>{room.error?<p>{room.error}</p>:<>
        <p>От общего проектного нуля: основание {room.levels.baseMm===null?'не определено':`${fmt(room.levels.baseMm)} мм`} · чистый пол {fmt(room.levels.finishedMm)} мм. {room.levels.explicit?'Основание зафиксировано.':'Условный чистовой ноль.'} Источник: {room.levels.source||'не задан'}.</p>
        {room.consequences.doors.map(d=>{const side=d.sides.find(s=>s.surfaceId===room.surfaceId);return <p key={d.openingId}>{d.name}: низ проёма от пола {fmt(side.sillOffsetMm)} мм · просвет {side.clearHeightMm===null?'не определён':`${fmt(side.clearHeightMm)} мм`} · перепад {d.deltaMm===null?'не определён':`${fmt(Math.abs(d.deltaMm))} мм`}. Полотно и открывание не проверены.</p>;})}
        <p>Толщина {fmt(room.thicknessMm)} мм · верх основания {fmt(room.bottomMm)} мм от локального чистого пола.</p><div className="po-table-scroll"><table className="po-table"><thead><tr><th>Материал</th><th>Толщина</th><th>Объём брутто</th><th>Масса</th></tr></thead><tbody>{room.rows.map(l=><tr key={l.id}><td>{l.material}<small>{l.source}</small></td><td>{fmt(l.thicknessMm)} мм</td><td>{fmt(l.volumeM3)} м³</td><td>{l.massKg===null?'Не определена':`${fmt(l.massKg)} кг`}</td></tr>)}</tbody></table></div>{room.warnings.map(w=><p key={w}>{w}</p>)}</>}</section>)}</details>}
      {quantities.baseboards.length ? <div className="po-table-scroll"><table className="po-table"><thead><tr><th>Система</th><th>Тип / материал</th><th>Чистая длина</th><th>Заказ</th><th>LED</th></tr></thead><tbody>{quantities.baseboards.map(item => <tr key={item.id}><td>{item.name}</td><td>{item.type}<small>{item.material}</small></td><td>{fmt(item.lengthM)} м</td><td>{fmt(item.orderedM)} м · {item.pieces} шт.</td><td>{item.led ? `${fmt(item.ledPowerW)} Вт` : '—'}</td></tr>)}</tbody></table></div> : <p>Плинтусы не назначены.</p>}
      {!!quantities.showers.some(s=>s.drainEnvelope)&&<details data-testid="drain-envelope-quantities"><summary>Подводки трапов · заложение прямых участков</summary>{quantities.showers.filter(s=>s.drainEnvelope).map(s=><section key={s.id}><h4>{s.name}</h4><p>{s.drainEnvelope.product||'Изделие не задано'} · наружный диаметр {s.drainEnvelope.outerDiameterMm??'неизвестен'} мм. Источник: {s.drainEnvelope.source||'не задан'}.</p><ShowerDrainEnvelopeSection report={s.envelope}/>{s.envelope.warnings.map(m=><p key={m}>{m}</p>)}</section>)}</details>}
      <h3>Объёмы и условные ставки</h3>
      <div className="po-table-scroll" tabIndex={0} role="region" aria-label="Объёмы и условные ставки">
        <table className="po-table"><thead><tr><th>Категория</th><th>Объём</th><th>Материал</th><th>Толщина</th><th>Усл. ставка</th><th>Усл. итог</th></tr></thead>
          <tbody>{quantities.rows.map(row => <tr key={row.id}><td>{row.name}</td><td>{fmt(row.quantity)} {row.unit}</td><td>{row.material || '—'}</td><td>{row.thicknessMm === undefined ? '—' : fmt(row.thicknessMm) + ' мм'}</td><td>{row.rate > 0 ? fmt(row.rate) : 'Не задана'}</td><td>{row.rate > 0 ? fmt(row.total) : '—'}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="po-total"><span>Условный итог по заданным ставкам</span><strong>{fmt(quantities.conditionalTotal)} усл. ед.</strong></div>
      <p className="po-export-help">Условные единицы, без привязки к рублю. Нулевые ставки не заданы. Приборы, запас и отдельные операции не оценены. Категорий с объёмом без ставки: {quantities.unratedCount}. Ставки можно задать в разделе отделки.</p>
      {!!quantities.quantityWarnings.length && <details><summary>Замечания ведомости: {quantities.quantityWarnings.length}</summary><ul>{quantities.quantityWarnings.map((item, i) => <li key={i}>{item.message}</li>)}</ul></details>}
      <h3>Потолочные листы</h3>
      {(project.ceilings || []).map(c => <button className="vw-button" key={c.id} onClick={() => download(ceilingSheetSvg(c, project), 'image/svg+xml;charset=utf-8', 'vision-ceiling.svg')}>SVG · {c.name}</button>)}
      {!!project.ceilings?.length && <details><summary>Схемы потолков, состав и контроль работ</summary><div className="po-technical" dangerouslySetInnerHTML={{ __html: ceilingSheetsHtml(project) }}/></details>}
      <h3>Развёртка инженерии по стене</h3>
      {project.geometry.walls.length > 0 && <>
        <label className="pe-field"><span>Стена (вид от её начала к концу)</span><select aria-label="Стена развёртки" value={wallId} onChange={event => setWallId(event.target.value)}>{project.geometry.walls.map(w => <option key={w.id} value={w.id}>{w.id} · {fmt(Math.hypot(w.x2 - w.x1, w.z2 - w.z1))} м</option>)}</select></label>
        <label className="pe-field"><span>Полоса отбора по обе стороны оси, м: {band}</span><input aria-label="Глубина развёртки" type="range" min=".05" max="2" step=".05" value={band} onChange={event => setBand(Number(event.target.value))}/></label>
        <button className="vw-button" onClick={() => download(elevationSvg(project, wallId, band), 'image/svg+xml;charset=utf-8', 'vision-elevation.svg')}>Скачать развёртку SVG</button>
        <div className="po-plan" data-testid="wall-elevation" dangerouslySetInnerHTML={{ __html: elevationSvg(project, wallId, band) }}/>
        <p className="po-export-help">Приборы и трассы берутся из модели. Внутреннее наполнение щита и сантехнического шкафа пока не моделируется. Давление использует сохранённые настройки инженерного стенда.</p>
      </>}
      <h3>План для выгрузки</h3>
      <div className="po-plan" dangerouslySetInnerHTML={{ __html: projectSvg(project) }} />
      <p className="po-export-help">Все системы показаны вместе. Высоты совмещены в виде сверху. Номера трасс соответствуют строкам ведомости ниже.</p>
      <h3>Трассы проекта</h3>
      {quantities.routes.length ? <div className="po-table-scroll" tabIndex={0} role="region" aria-label="Трассы проекта">
        <table className="po-table"><thead><tr><th>№</th><th>Название / система</th><th>Длина</th><th>Материал</th><th>Монтаж</th><th>Начало → конец</th></tr></thead>
          <tbody>{quantities.routes.map((route, index) => <tr key={route.id}
            ref={route.id===routeFocusId ? focusedRoute : null} data-focused={route.id===routeFocusId || undefined}>
            <td>{index + 1}</td><td>{route.name}<small>{route.systemName}</small></td>
            <td>{fmt(route.length)} м<small>Ø {route.diameterMm === null ? 'не задан' : fmt(route.diameterMm) + ' мм'}</small>{route.waterBends!=null&&<small>Повороты {route.waterBends} · фитинги ≈ {route.waterBends} шт.</small>}</td>
            <td>{route.material || 'Не задан'}</td><td>{route.installation || 'Не задан'}<small>{route.protection}</small></td>
            <td>{route.source || 'Не задано'} → {route.destination || 'Не задано'}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p>Трассы пока не добавлены.</p>}
      <h3>Контроль работ</h3>
      {quantities.review.total ? <ul className="po-review">{quantities.review.items.map(item => <li key={item.id}><strong>{item.status === 'done' ? '☑' : '☐'} {item.title}</strong>{item.note && <p>{item.note}</p>}</li>)}</ul> : <p>Пункты контроля пока не добавлены.</p>}
      <p className="po-note">Отметки контроля не являются актами скрытых работ. Отчёт отражает данные модели; расчёты нагрузок, проверка нормативов и комплект рабочей документации здесь не выполняются.</p>
    </div>
    {guide}
  </section>;
}
