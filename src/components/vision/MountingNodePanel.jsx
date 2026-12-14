import {useMemo, useState} from 'react';
import {Search, Layers3, ArrowRight, Eye} from 'lucide-react';
import {mountingNodes, filterMountingNodes, MOUNTING_STATES} from './mountingNodes.js';
import {floorMountInspection} from './floorMountInspection.js';
import {wallMountInspection} from './wallMountInspection.js';
import MountingInspectionDialog from './MountingInspectionDialog.jsx';
import './MountingNodePanel.css';

const fmt = n => Number.isFinite(n) ? n.toLocaleString('ru-RU', {maximumFractionDigits: 2}) : 'Не задано';
const connectionNames = {connected: 'Ссылка и координаты совпадают', declared: 'Ссылка задана · проверить геометрию', invalid: 'Ошибка связи', free: 'Подключение не задано'};
const workNames = {planned: 'Запланировано', ready: 'Готов к освидетельствованию', accepted: 'Принят / зафиксирован', 'not-required': 'Не требуется'};
export default function MountingNodePanel({project, context, disabled, onProperties, onEditInstallation, onSceneReady}) {
  const nodes = useMemo(() => mountingNodes(project, context), [context, project]);
  const [query, setQuery] = useState(''), [systemId, setSystemId] = useState(''), [state, setState] = useState('');
  const [selectedId, setSelectedId] = useState(null), [inspectId, setInspectId] = useState(null), [limit, setLimit] = useState(40);
  const filtered = filterMountingNodes(nodes, {query, systemId, state});
  const selected = filtered.find(n => n.id === selectedId);
  const inspecting = nodes.find(n => n.id === inspectId);
  const canInspect = n => n?.index >= 0 && n.report && (n.kind === 'floor' ? floorMountInspection(n.report) : n.kind === 'wall' ? wallMountInspection(n.report) : null);
  const changeFilter = (setter, value) => {setter(value); setLimit(40);};
  return <section className="mn-panel" data-testid="mounting-nodes" aria-label="Монтаж под отделкой">
    <header className="mn-intro"><Layers3 size={22}/><div><h3>Найти под отделкой</h3><p>Выберите участок. Его слои, габарит и подключения — из того же проекта.</p></div></header>
    <label className="mn-search"><Search size={16}/><input aria-label="Поиск монтажных узлов" placeholder="Трасса, комната, объект…" value={query} onChange={e => changeFilter(setQuery, e.target.value)}/></label>
    <div className="mn-filters"><label>Система<select aria-label="Система монтажных узлов" value={systemId} onChange={e => changeFilter(setSystemId, e.target.value)}><option value="">Все системы</option>{context.systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Что проверить<select aria-label="Состояние монтажных узлов" value={state} onChange={e => changeFilter(setState, e.target.value)}><option value="">Все состояния</option>{Object.entries(MOUNTING_STATES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label></div>
    {disabled && <p role="status" className="mn-note">Сначала примените или отмените черновик расстановки. Поиск не сбрасывает его.</p>}
    <div className="mn-count" role="status">{filtered.length} участков из {nodes.length} · в том числе скрытые фильтрами 3D</div>
    <div className="mn-list" aria-label="Участки монтажа">{filtered.slice(0, limit).map(n => <button type="button" key={n.id} data-mount-node={n.id} data-state={n.state} aria-pressed={n.id === selected?.id} onClick={() => setSelectedId(n.id)}><i style={{background: n.color}}/><span><strong>{n.name} · {n.index < 0 ? 'старая запись' : `участок ${n.index + 1}`}</strong><small>{n.systemName} · {n.lengthM === null ? 'старые точки, не текущий метраж' : `${fmt(n.lengthM)} м`}</small><small>{n.hostName}</small><em>{n.stateName}</em></span><ArrowRight size={14}/></button>)}</div>
    {!filtered.length && <p className="mn-note">{nodes.length ? 'Ничего не найдено. Измените поиск или фильтры.' : 'Трасс пока нет. Разместите оборудование и создайте линию в «Сетях», затем задайте монтаж её участка.'}</p>}
    {filtered.length > limit && <button type="button" className="vw-button" onClick={() => setLimit(v => v + 40)}>Показать ещё 40</button>}
    {selected ? <article className="mn-card" data-testid="mounting-node-card" data-state={selected.state}>
      <header><small>ОДИН УЧАСТОК · ОДНА МОДЕЛЬ</small><h3>{selected.name}</h3><span className="mn-state">{selected.stateName}</span></header>
      <p>{selected.message}</p>
      <dl><dt>Конструкция</dt><dd>{selected.hostName}</dd><dt>Слой</dt><dd>{selected.layerName}</dd><dt>Монтаж</dt><dd>{selected.methodName}</dd><dt>Наружный габарит / резерв на сторону</dt><dd>{fmt(selected.outerDiameterMm)} / {fmt(selected.clearanceMm)} мм</dd><dt>Ось от нуля проекта</dt><dd>{fmt(selected.start[1] * 1000)} → {fmt(selected.end[1] * 1000)} мм</dd><dt>Источник решения</dt><dd>{selected.sourceText || 'Не задан'}</dd></dl>
      {selected.index < 0 && <p className="mn-note">Точки записи больше не совпадают с трассой. Она не назначена первому или соседнему участку. Откройте линию и явно выберите новую геометрию.</p>}
      <div className="mn-actions"><button className="vw-button" type="button" data-testid="mount-node-inspect" disabled={disabled || !canInspect(selected)} onClick={() => setInspectId(selected.id)}><Eye size={14}/>Раскрыть узел в 3D</button><button className="vw-button vw-button-primary" type="button" data-testid="mount-node-edit" disabled={disabled} onClick={() => onEditInstallation(selected.target)}>{selected.index < 0 ? 'Открыть трассу · выбрать участок' : 'Редактировать этот участок'}<ArrowRight size={14}/></button><button className="vw-button" type="button" data-testid="mount-node-route" disabled={disabled} onClick={() => onProperties(selected.target)}>Линия в основном 3D</button>{selected.host && <button className="vw-button" type="button" data-testid="mount-node-host" disabled={disabled} onClick={() => onProperties({...selected.host.target, layerId: selected.host.layerId, editConstruction: true})}>Изменить конструкцию</button>}</div>
      {!canInspect(selected) && <p className="mn-note">Для послойного 3D нужны актуальные точки и явная привязка с наружным габаритом. По одному описанию «в полу / стене» узел не строится.</p>}
      <section className="mn-connections"><h4>Подключение всей линии</h4>{[['Начало', selected.source], ['Конец', selected.destination]].map(([label, end]) => <div key={label} data-state={end.status}><small>{label} · {connectionNames[end.status]}</small><strong>{end.label}</strong><p>{end.message}</p>{end.target && <button className="vw-button" type="button" disabled={disabled} onClick={() => onProperties(end.target)}>Выбрать объект</button>}</div>)}</section>
      <details className="mn-work"><summary>Журнал скрытых работ · {workNames[selected.workStatus] || selected.workStatus}</summary><p>{selected.workAct ? `Реквизит акта: ${selected.workAct}` : 'Реквизит акта не задан.'}</p><p>Это запись всей линии. Она не заменяет актуальную проверку участка, испытания или подписанный акт.</p></details>
      <footer>Геометрия ≠ готовый монтаж. Фитинги, крепления, сервисные зоны и нормы этим просмотром не подтверждаются.</footer>
    </article> : !!filtered.length && <p className="mn-note">Нажмите на участок, чтобы увидеть его узел. Просмотр ничего не сохраняет и не меняет в ведомости.</p>}
    {inspecting && canInspect(inspecting) && <MountingInspectionDialog node={inspecting} onClose={() => setInspectId(null)} onSceneReady={onSceneReady}/>}
  </section>;
}
