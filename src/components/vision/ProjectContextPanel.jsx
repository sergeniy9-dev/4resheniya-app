import {useEffect, useMemo, useRef, useState} from 'react';
import {Link2, Layers3, Workflow, ArrowRight, Eye} from 'lucide-react';
import {projectContext, selectedProjectContext} from './projectContext.js';
import MountingNodePanel from './MountingNodePanel.jsx';
import DrainageNodePanel from './DrainageNodePanel.jsx';
import './ProjectContextPanel.css';

const fmt = n => n.toLocaleString('ru-RU', {maximumFractionDigits: 2});
const labels = {connected: 'Связь задана', declared: 'Ссылка задана', invalid: 'Ошибка связи', free: 'Нет связи', nearby: 'Рядом · без связи'};
const waterLabels = {available: 'Открытый путь от ввода', isolated: 'Путь перекрыт', 'no-supply': 'На вводе нет подачи', unverified: 'Подача не проверена'};
const installationLabels = {recorded: 'Записано · не приёмка', stale: 'Устарело', conflict: 'Конфликт геометрии', incomplete: 'Недостаточно данных', missing: 'Не задано'};

export default function ProjectContextPanel({project, rooms, selection, onNavigate, onProperties, onEditInstallation, onShowSystem, onRestoreView, viewIsolated, disabled, findRequest=0, onSceneReady}) {
  const context = useMemo(() => projectContext(project, rooms), [rooms, project.geometry, project.equipment, project.devices, project.routes, project.finishes, project.surfaceFinishes, project.hydraulics, project.waterProtection]);
  const selected = selectedProjectContext(context, selection);
  const [mode, setMode] = useState('object');
  useEffect(()=>{if(findRequest)setMode('find');},[findRequest]);
  const [installationScope, setInstallationScope] = useState('object');
  const [systemId, setSystemId] = useState(() => selected?.systemId || context.routes.find(r => selected?.routeIds.includes(r.id))?.systemId || selected?.ports?.[0]?.system || 'cws');
  const panel=useRef(null);
  useEffect(()=>{const content=panel.current?.closest('.vw-inspector-content');if(content)content.scrollTop=0;},[mode,selection?.type,selection?.id]);
  const system = context.systems.find(s => s.id === systemId) || context.systems[0];
  const linked = context.routes.filter(r => selected?.routeIds.includes(r.id));
  const roomNames = ids => ids.map(id => context.rooms.find(r => r.surfaceId === id)?.name).filter(Boolean).join(' · ') || 'Вне внутренних контуров комнат';
  const navigate = target => {if(target){onNavigate(target);setMode('object');}};
  const objectButton = (item, key = item.id) => <button key={key} type="button" className="pc-link" data-context-object={item.id} disabled={disabled} onClick={() => navigate({type: item.type, id: item.id})}><span><strong>{item.name}</strong><small>{roomNames(item.roomIds)}{item.routeIds.length ? ` · ${item.routeIds.length} линий` : ' · линии не заданы'}</small></span><ArrowRight size={14}/></button>;
  const routeButton = row => <button key={row.id} type="button" className="pc-link" data-context-route={row.id} disabled={disabled} onClick={() => navigate({type: 'route', id: row.id})}><span><strong>{row.name}</strong><small>{context.systems.find(s => s.id === row.systemId)?.name || 'Неизвестная система'} · {fmt(row.lengthM)} м</small><small>{roomNames(row.roomIds)}</small>{[row.source, row.destination].some(e => e.status === 'invalid') && <em className="pc-badge" data-state="invalid">Ошибка связи</em>}</span><ArrowRight size={14}/></button>;
  const endpoint = (row, end, label) => {
    const value = row[end];
    return <article className="pc-endpoint" data-context-end={end} data-state={value.status}><small>{label}</small><strong>{value.label}</strong><span className="pc-badge" data-state={value.status}>{labels[value.status]}</span><p>{value.message}</p>{value.target && <button className="vw-button" disabled={disabled} onClick={() => navigate(value.target)}>Выбрать объект <ArrowRight size={12}/></button>}</article>;
  };
  const installationObject = selected && installationScope === 'object';
  const routeIds = new Set((mode === 'system' || mode === 'installation' && !installationObject || !selected ? system.routes : linked).map(r => r.id));
  const sections = context.installations.filter(s => routeIds.has(s.routeId));
  const methods = [...Object.entries(context.installationMethods), [null, 'Монтаж не задан']];

  return <section ref={panel} className="pc-panel" data-testid="project-context" data-context-mode={mode} aria-label="Связи в едином проекте">
    <header className="pc-heading"><Link2 size={22}/><div><small>ОДИН ПРОЕКТ · РАЗНЫЕ ВИДЫ</small><h2>Связи в проекте</h2></div></header>
    <div className="pc-modes pc-modes-find" role="group" aria-label="Вид связей проекта">{[['object', 'Объект', Link2], ['system', 'Система', Workflow], ['installation', 'Монтаж', Layers3], ['find', 'Под отделкой', Eye]].map(([id, name, Icon]) => <button key={id} type="button" data-context-mode-button={id} aria-pressed={mode === id} onClick={() => {if(id==='installation')setInstallationScope(mode==='system'?'system':'object');setMode(id);}}><Icon size={14}/>{name}</button>)}</div>
    {disabled && <p className="pc-note" role="status">Сначала примените или отмените черновик расстановки. Переходы не сбрасывают его.</p>}
    {viewIsolated && <button className="pc-restore" data-testid="context-restore-view" disabled={disabled} onClick={onRestoreView}>Вернуть прежний вид</button>}
    {mode === 'find' && <MountingNodePanel project={project} context={context} disabled={disabled} onProperties={onProperties} onEditInstallation={onEditInstallation} onSceneReady={onSceneReady}/>}
    {mode === 'object' && <>
      {selected ? <>
        <div className="pc-selection" data-context-selected={selected.id}><small>Выбранный объект</small><h3>{selected.name}</h3><p>{roomNames(selected.roomIds)}</p><button className="vw-button" data-testid="context-properties" disabled={disabled} onClick={() => onProperties(selection)}>Свойства и редактирование <ArrowRight size={13}/></button></div>
        {selected.owner && <div className="pc-section"><h3>Прибор принадлежит оборудованию</h3>{objectButton(selected.owner)}</div>}
        <DrainageNodePanel project={project} selection={selection} disabled={disabled} onNavigate={navigate} onSceneReady={onSceneReady}/>
        {selected.type === 'route' && <div className="pc-section"><h3>Откуда → куда</h3>{endpoint(selected, 'source', 'Начало')}{endpoint(selected, 'destination', 'Конец')}{selected.water && <div className="pc-note" data-context-water={selected.water.status}><strong>{waterLabels[selected.water.status]}</strong><p>{selected.water.message}</p><small>Расход и напор в ветви не рассчитаны.</small></div>}</div>}
        {selected.ports?.length > 0 && <div className="pc-section"><h3>Порты и реальные подводки</h3>{selected.ports.map(port => <article className="pc-port" key={port.id} data-context-port={port.id} data-state={port.status}><header><strong>{port.label}</strong><span className="pc-badge" data-state={port.status}>{labels[port.status]}</span></header><small>{context.systems.find(s => s.id === port.system)?.name || port.system}</small>{port.separate && <p>Питание / СКС — через приборы электрической модели, не по близости.</p>}{port.deviceIds.map(id => objectButton(context.devices.find(d => d.id === id), `device-${id}`))}{port.routeIds.map(id => routeButton(context.routes.find(r => r.id === id)))}</article>)}</div>}
        {!selected.ports?.length && selected.type !== 'route' && <p className="pc-note">{selected.type === 'floor' ? 'Здесь только явно привязанные к слоям участка трубы/кабели и ссылки трапа. Проходящая рядом линия не становится частью пола.' : 'Объект без инженерных портов не получает вымышленные подключения.'}</p>}
        <div className="pc-section"><h3>{selected.type === 'route' ? 'Та же линия в общей системе' : 'Связанные линии'} <span>{linked.length}</span></h3>{!linked.length && <p className="pc-muted">Явные связи с трассами не записаны.</p>}{linked.filter(r=>selected.type!=='equipment'||!selected.ports.some(p=>p.routeIds.includes(r.id))).map(routeButton)}{context.systems.filter(s => linked.some(r => r.systemId === s.id) || selected.ports?.some(p => p.system === s.id) || selected.systemId === s.id).map(s => <button className="pc-system-link" key={s.id} data-context-open-system={s.id} onClick={() => {setSystemId(s.id); setMode('system');}}><i style={{background: s.color}}/><span>{s.name} · весь проект</span><ArrowRight size={13}/></button>)}</div>
      </> : <div className="pc-note"><strong>Выберите прибор, трассу или пол в 3D</strong><p>{selection ? 'У этого элемента пока нет единой карточки связей. Геометрическое соседство не заменяет связь.' : 'Или откройте «Система», чтобы начать со всей сети, независимо от комнаты.'}</p><button className="vw-button" onClick={() => setMode('system')}>Открыть систему</button></div>}
    </>}
    {mode === 'installation' && selected && <div className="pc-modes" role="group" aria-label="Область монтажа">{[['object','Этот объект'],['system','Вся система']].map(([id,name])=><button key={id} data-context-scope={id} aria-pressed={installationScope===id} onClick={()=>setInstallationScope(id)}>{name}</button>)}</div>}
    {(mode === 'system' || mode === 'installation' && !installationObject) && <label className="pc-system-select">Система всего проекта<select aria-label="Система в связях проекта" value={system.id} onChange={e => setSystemId(e.target.value)}>{context.systems.map(s => <option key={s.id} value={s.id}>{s.name} · {s.routes.length} трасс</option>)}</select></label>}
    {mode === 'system' && <>
      <div className="pc-system-summary" data-context-system={system.id} style={{'--pc-system': system.color}}><h3>{system.name}</h3><strong>{fmt(system.lengthM)} <small>м · геометрия трасс</small></strong><p>{system.routes.length} трасс · {system.roomIds.length} помещений в плане</p><small>{roomNames(system.roomIds)}</small></div>
      <button className="vw-button pc-show" data-testid="context-show-system" disabled={disabled || !system.routes.length} onClick={() => onShowSystem(system.id)}><Eye size={15}/>Показать систему в 3D</button>
      <p className="pc-muted">Только фильтр просмотра: все трассы выбранной системы, включая несвязанные. Комнаты не разделяют сеть; длина каждой линии учитывается один раз.</p>
      <div className="pc-section"><h3>Линии системы</h3>{system.routes.length ? system.routes.map(routeButton) : <p className="pc-muted">В этой системе ещё нет трасс.</p>}</div>
      <details className="pc-section" open><summary>Оборудование и приборы <span>{system.objects.length + system.devices.filter(d => !d.owner).length}</span></summary><p className="pc-muted">Объекты с портами этой системы, в том числе без подключений.</p>{system.objects.map(e => objectButton(e))}{system.devices.filter(d => !d.owner).map(d => objectButton(d))}</details>
    </>}
    {mode === 'installation' && <>
      <div className="pc-selection"><small>Монтажный контекст</small><h3>{installationObject ? selected.name : system.name}</h3><p>{routeIds.size} линий · способы по сохранённым участкам</p>{installationObject&&<button className="vw-button" data-testid="context-installation-properties" disabled={disabled} onClick={() => onProperties(selection)}>Настроить в свойствах объекта</button>}</div>
      <p className="pc-muted">Структурированные записи, не этапы приёмки. Текстовое описание всей линии не назначает монтаж каждому сегменту автоматически.</p>
      {!sections.length && <p className="pc-note">Нет связанных участков. Выберите трассу либо перейдите к системе.</p>}
      {methods.filter(([method]) => sections.some(s => s.method === method)).map(([method, name]) => {
        const group = sections.filter(s => s.method === method), length = group.filter(s => s.index >= 0).reduce((sum, s) => sum + s.lengthM, 0);
        return <details key={method || 'missing'} className="pc-section pc-installations" open={!!selected}><summary>{name} <span>{fmt(length)} м</span></summary>{group.map(s => <article key={`${s.routeId}-${s.recordIndex ?? `missing-${s.index}`}`} data-context-section={`${s.routeId}:${s.index}`} data-state={s.status}><header><strong>{context.routes.find(r => r.id === s.routeId)?.name} · {s.index < 0 ? 'старая геометрия' : `участок ${s.index + 1}`}</strong><span className="pc-badge" data-state={s.status}>{installationLabels[s.status]}</span></header><p>{s.message}</p>{s.host && <button className="pc-link" disabled={disabled} onClick={() => navigate({...s.host.target, layerId: s.host.layerId, editConstruction: true})}><span>{s.host.name} · сохранённый слой {s.host.layerId}</span><ArrowRight size={12}/></button>}<button className="vw-button" data-context-edit-section={s.routeId} disabled={disabled} onClick={() => onEditInstallation({type: 'route', id: s.routeId, segmentIndex: s.index >= 0 ? s.index : undefined})}>Настроить участок <ArrowRight size={12}/></button></article>)}</details>;
      })}
    </>}
    <footer className="pc-note"><strong>Связь ≠ готовый инженерный расчёт</strong><p>Те же объекты, координаты и записи, что в редакторах и ведомости. Близость, наличие порта и отсутствие ошибок не подтверждают технологию, испытания или нормы.</p></footer>
  </section>;
}
