import { isEditingTarget, isDeleteKey, isRedoShortcut, isUndoShortcut } from './editorKeyboard.js';
import { useElementDrag } from './useElementDrag';
import DragPreview from './DragPreview.jsx';
import DrawingUnderlay from './DrawingUnderlay.jsx';
import PlanNavigation from './PlanNavigation.jsx';
import InteractionFeedback from './InteractionFeedback.jsx';
import {
  findNearestSvgTarget,
  INTERACTION_STATUS,
  interactionResult,
} from './interactionCore.js';
import { usePlanViewport } from './usePlanViewport';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, MousePointer2, Plus, Redo2, Trash2, Undo2, Workflow, X } from 'lucide-react';
import WorkspaceScene from './WorkspaceScene';
import RouteReviewPanel from './RouteReviewPanel.jsx';
import RouteInstallationPanel from './RouteInstallationPanel.jsx';
import WaterNetworkControls from './WaterNetworkControls.jsx';
import WaterAssemblyEditor from './WaterAssemblyEditor.jsx';
import FixtureConnectionPanel, { FixtureConnectionOverlay, connectionEndpointKey } from './FixtureConnectionPanel.jsx';
import { fixtureConnectionOptions, planFixtureConnection } from './fixtureConnections.js';
import {waterValveSceneStates} from './waterNetwork.js';
import EquipmentPlanOverlay from './EquipmentPlanOverlay.jsx';
import EquipmentElevationControls,{useEquipmentElevationDraft} from './EquipmentElevationControls.jsx';
import {resolveObjectElevation} from './objectElevation.js';
import { EQUIPMENT_TYPES, constrainEquipmentPosition, createEquipment, editEquipment, equipmentDimensions, equipmentPortConnectionState, equipmentPorts, isWaterManifold, removeEquipment, replaceBathtubWithCorner } from './equipmentModel.js';
import { planBounds } from './planGeometry';
import { snapMeters } from './planCoordinates.js';
import {MIN_ROUTE_Y_M} from './engineeringDatum.js';
import { SERVICE_SYSTEMS, applyServiceSegmentRepair, connectServiceEndpoint, createServiceRoute, editServiceRoute, insertServicePoint, isServiceRoute, moveServicePoint, moveServiceSegment, removeServicePoint, removeServiceRoute, serviceIssues, serviceLength, serviceRouteMetrics, serviceSystem, slopeSegments } from './servicesModel';
import { electricalRouteSegmentDiagnostics, suggestElectricalRouteSegmentRepair } from './electricalModel.js';
import {
  isHydraulicWaterRoute,
} from './hydraulicModel.js';
import './ServicesEditor.css';
import { DEFAULT_SUPPLY, projectHydraulicStates } from './hydraulicProject.js';
import { assembleWaterProtection, disassembleWaterProtection, resetLeakProtection, triggerLeakProtection, waterProtectionStatus } from './waterProtectionModel.js';

// MEP_ROUTE_BUILDER_V1
// 10 mm is an interaction snap for MEP plan routing.
// Model coordinates remain millimetre-capable.
const MEP_ROUTE_SNAP_MM = 10;
const fmt = value => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const VISIBLE = Object.fromEntries(SERVICE_SYSTEMS.map(system => [system.id, true]));
const INSTALLATION_OPTIONS = ['', 'В стяжке пола', 'В конструкции пола', 'В штробе стены', 'В стеновой полости', 'За подвесным потолком', 'В монтажной полости', 'В коробе', 'В технической шахте', 'Открыто по поверхности'];
const historyState = ({ routes, equipment, devices, finishes }) => ({ routes, equipment, devices, finishes });
function Field({ name, label, value, numeric = false, min = 0, max = 100, required = false }) {
  return <label className="pe-field"><span>{label}</span><input name={name} aria-label={label} defaultValue={value} type={numeric ? 'number' : 'text'} min={min} max={max} step="any" maxLength={160} required={required} /></label>;
}
function SlopeInfo({ route }) {
  if (route.kind !== 'pipe-sewer') return null;
  const pumped=route.purpose==='condensate-pumped';
  const labels = { flat: 'без перепада', uphill: 'подъём', downhill: 'снижение', vertical: 'вертикаль', zero: 'нулевой отрезок' };
  return <div className="se-slopes"><h3>{route.purpose?.startsWith('condensate')?'Перепады дренажа':'Перепады канализации'}</h3>
    <p className="pe-hint">Измерение от точки 1 к концу трассы. Плюс — снижение, минус — подъём. Проценты рассчитаны по горизонтальной проекции.</p>
    <table><thead><tr><th>Участок</th><th>Перепад</th><th>Уклон</th></tr></thead><tbody>{slopeSegments(route).map(segment => <tr key={segment.index} data-slope-status={pumped?'measured':segment.status}>
      <td>{segment.index + 1} → {segment.index + 2}<small>{labels[segment.status]}</small></td>
      <td>{fmt(segment.drop * 1000)} мм</td><td>{segment.slopePct === null ? '—' : fmt(segment.slopePct) + ' %'}</td>
    </tr>)}</tbody></table><p className="pe-hint">{pumped?'Для насосного дренажа это только измерение геометрии: подъём не оценивается как ошибка самотёка. Подбор насоса и напора не выполнен.':'Требуемый уклон и гидравлический расчёт здесь не определяются.'}</p>
  </div>;
}


function HydraulicLab({
  route,
  state,
  supplyPressureBar,
  valveOpening,
  onSupplyPressure,
  onValveOpening,
}) {
  if (
    !isHydraulicWaterRoute(
      route
    ) ||
    !state
  ) {
    return null;
  }

  if(state.mode==='network-topology')return <section className="se-hydraulic-lab" data-hydraulic-route={route.id} data-water-state={state.status}><h3>Связность воды · не расчёт напора</h3><strong>{state.status==='available'?'Есть открытый путь к вводу':state.status==='isolated'?'Ветвь отсечена':state.status==='no-supply'?'Нет давления на вводах':'Подача не определена'}</strong><p>{state.message}</p><small>Давление вдоль трубы, расход и остаточное давление неизвестны. Управляйте вводом, краном или выходом коллектора. Ползунок тестовой ветви эту сеть не подменяет.</small></section>;
  const statusLabel = {
    solved:
      'Расчёт выполнен',

    closed:
      'Клапан закрыт',

    capped:
      'Достигнут предел расчёта',

    'insufficient-pressure':
      'Недостаточно давления',
  }[
    state.status
  ] || state.status;


  const flow =
    Number.isFinite(
      state.flowLMin
    )
      ? state.flowLMin
      : 0;

  const velocity =
    Number.isFinite(
      state.velocityMS
    )
      ? state.velocityMS
      : 0;

  const afterValve =
    Number.isFinite(
      state.pressureAfterValveBar
    )
      ? state.pressureAfterValveBar
      : supplyPressureBar;

  const beforeTerminal =
    Number.isFinite(
      state.pressureBeforeTerminalBar
    )
      ? state.pressureBeforeTerminalBar
      : afterValve;


  return (
    <section
      className="se-hydraulic-lab"
      data-hydraulic-route={
        route.id
      }
    >
      <div className="se-hydraulic-head">
        <div>
          <span>
            ДЕМОНСТРАТОР ОТДЕЛЬНОЙ ВЕТВИ · не расчёт сети
          </span>

          <h3>
            Гидравлика · {
              route.kind ===
                'pipe-cws'
                ? 'ХВС'
                : 'ГВС'
            }
          </h3>
        </div>

        <strong>
          {statusLabel}
        </strong>
      </div>


      <label className="se-hydraulic-control">
        <span>
          Входное давление
        </span>

        <div>
          <input
            type="range"
            min="0"
            max="6"
            step=".05"
            value={
              supplyPressureBar
            }
            onChange={
              event =>
                onSupplyPressure(
                  Number(
                    event.target.value
                  )
                )
            }
          />

          <output>
            {fmt(
              supplyPressureBar
            )} bar
          </output>
        </div>
      </label>


      <label className="se-hydraulic-control">
        <span>
          Открытие клапана
        </span>

        <div>
          <input
            type="range"
            min="0"
            max="1"
            step=".01"
            value={
              valveOpening
            }
            onChange={
              event =>
                onValveOpening(
                  Number(
                    event.target.value
                  )
                )
            }
          />

          <output>
            {Math.round(
              valveOpening *
              100
            )} %
          </output>
        </div>
      </label>


      <div className="se-hydraulic-values">
        <div>
          <span>
            Расход
          </span>

          <strong>
            {fmt(flow)}
            {' '}
            л/мин
          </strong>
        </div>

        <div>
          <span>
            Скорость
          </span>

          <strong>
            {fmt(velocity)}
            {' '}
            м/с
          </strong>
        </div>

        <div>
          <span>
            После клапана
          </span>

          <strong>
            {fmt(afterValve)}
            {' '}
            bar
          </strong>
        </div>

        <div>
          <span>
            Перед потребителем
          </span>

          <strong>
            {fmt(beforeTerminal)}
            {' '}
            bar
          </strong>
        </div>
      </div>


      <div className="se-hydraulic-losses">
        <span>
          Потери в трубе
          {' '}
          <strong>
            {fmt(
              state.losses
                ?.pipeFrictionLossBar ||
              0
            )}
            {' '}
            bar
          </strong>
        </span>

        <span>
          Потери на клапане
          {' '}
          <strong>
            {fmt(
              state.losses
                ?.valveLossBar ||
              0
            )}
            {' '}
            bar
          </strong>
        </span>
      </div>


      <p className="pe-hint">
        Это интерактивный инженерный стенд.
        Входное давление и характеристика
        клапана сейчас являются тестовыми
        проектными данными, а не нормативным
        назначением. Скорость частиц в 3D
        берётся из рассчитанной скорости воды.
      </p>
    </section>
  );
}


function RouteProperties({ route, project, apply, onMove, selectedSegment, onPreviewRepair, onFloorPreview, hydraulicState, supplyPressureBar, valveOpening, onSupplyPressure, onValveOpening }) {
  const system = serviceSystem(route);
  const issues = serviceIssues(route);
  const metrics = serviceRouteMetrics(route);
  const segmentStart = selectedSegment === null ? null : route.points[selectedSegment];
  const segmentEnd = selectedSegment === null ? null : route.points[selectedSegment + 1];
  const horizontal = segmentStart && segmentEnd && Math.abs(segmentEnd[0] - segmentStart[0]) >= Math.abs(segmentEnd[2] - segmentStart[2]);
  const segmentDiagnostics = selectedSegment === null ? null : electricalRouteSegmentDiagnostics(project, route, selectedSegment);
  return <>
    <RouteReviewPanel project={project} route={route}/>
    <RouteInstallationPanel project={project} route={route} selectedSegment={selectedSegment} apply={apply} onFloorPreview={onFloorPreview} onEdit={patch=>editServiceRoute(project,route.id,patch)}/>
    <p className="pe-hint">Пересечение стены требует проверки проходки, но само по себе не доказывает ошибку монтажа. Толщина конструкций, разрешение штробления и инженерные зазоры этой проверкой не подтверждаются.</p>
    <div className="se-summary"><span style={{ color: system.color }}>{system.label}</span><h3>{route.name}</h3><strong>{fmt(serviceLength(route))} м</strong><small>{metrics.segments} участков · {metrics.bends} поворотов · ориентировочно {metrics.estimatedFittings} фитингов</small>{metrics.sewerTargetSlopePct !== null && <small>Проектный ориентир уклона: {fmt(metrics.sewerTargetSlopePct)} %</small>}</div>
    <form className="pe-form se-route-form" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const patch = Object.fromEntries(['name', 'source', 'destination', 'material', 'installation', 'protection', 'covering', 'hiddenWorkStatus', 'hiddenWorkAct'].map(key => [key, data.get(key)]));
      if(ROUTE_PURPOSES[route.kind])patch.purpose=data.get('purpose');
      if (data.get('diameterMm') !== '') patch.diameterMm = Number(data.get('diameterMm'));
      patch.mountingDepthMm = Number(data.get('mountingDepthMm') || 0);
      apply(() => editServiceRoute(project, route.id, patch));
    }}>
      <Field name="name" label="Название трассы" value={route.name} />
      {ROUTE_PURPOSES[route.kind]&&<label className="pe-field"><span>Назначение системы</span><select name="purpose" defaultValue={route.purpose||''}><option value="">Не определено</option>{ROUTE_PURPOSES[route.kind].map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
      <div className="pe-fields-grid"><Field name="source" label="Начало" value={route.source} /><Field name="destination" label="Конец" value={route.destination} /></div>
      <Field name="material" label={route.kind === 'cable-data' ? 'Марка кабеля' : 'Материал / изделие'} value={route.material} />
      <Field name="diameterMm" label={route.kind === 'cable-data' ? 'Диаметр трассы / оболочки, мм' : 'Диаметр трассы, мм'} numeric min={5} max={500} value={route.diameterMm ?? ''} required={route.origin === 'service'} />
      <label className="pe-field"><span>Монтажная среда</span><select name="installation" defaultValue={route.installation}>{route.installation && !INSTALLATION_OPTIONS.includes(route.installation) && <option value={route.installation}>{route.installation}</option>}{INSTALLATION_OPTIONS.map(value => <option key={value} value={value}>{value || 'Не выбрана'}</option>)}</select></label>
      <div className="pe-fields-grid"><Field name="covering" label="Чем закрыта трасса" value={route.covering} /><Field numeric name="mountingDepthMm" label="Глубина от чистовой поверхности, мм" min={0} max={2000} value={route.mountingDepthMm ?? 0} /></div>
      <label className="pe-field"><span>Акт скрытых работ</span><select name="hiddenWorkStatus" defaultValue={route.hiddenWorkStatus}><option value="not-required">Не требуется</option><option value="planned">Запланирован</option><option value="ready">Готов к освидетельствованию</option><option value="accepted">Принят / зафиксирован</option></select></label>
      <Field name="hiddenWorkAct" label="Номер / дата / ссылка на локальный акт" value={route.hiddenWorkAct} />
      <Field name="protection" label="Изоляция / оболочка / решение" value={route.protection} />
      <button type="submit" className="vw-button vw-button-primary">Применить свойства</button>
    </form>
    <p className="pe-hint">Глубина считается от указанной чистовой поверхности. Статус в модели — журнал проекта, а не официальный подписанный акт.</p>
    {issues.length > 0 && <div className="se-issues" role="status"><strong>Проверьте исходные данные</strong>{issues.map(issue => <p key={issue}>{issue}</p>)}</div>}
    {segmentStart && segmentEnd && <form className="pe-form" onSubmit={event => { event.preventDefault(); const coordinate = Number(new FormData(event.currentTarget).get('segmentCoordinate')); const midpoint = { x: (segmentStart[0] + segmentEnd[0]) / 2, z: (segmentStart[2] + segmentEnd[2]) / 2 }; apply(() => moveServiceSegment(project, route.id, selectedSegment, horizontal ? { ...midpoint, z: coordinate } : { ...midpoint, x: coordinate })); }}><h3>Выбранный участок</h3><div className="se-summary"><strong>{fmt(Math.hypot(segmentEnd[0] - segmentStart[0], segmentEnd[2] - segmentStart[2]))} м</strong><small>{horizontal ? 'Горизонтальный' : 'Вертикальный'}</small></div>{segmentDiagnostics?.wallDistance && <p className="pe-hint">До ближайшей параллельной стены: {fmt(segmentDiagnostics.wallDistance.distance)} м</p>}{segmentDiagnostics?.conflicts.length > 0 && <><div className="pe-error">Пересечение стены вне проёма: {segmentDiagnostics.conflicts.map(wall => wall.id).join(', ')}</div><button type="button" className="vw-button" onClick={() => onPreviewRepair(selectedSegment)}>Показать локальный обход</button></>}<Field numeric name="segmentCoordinate" label={horizontal ? 'Координата Z, м' : 'Координата X, м'} value={horizontal ? segmentStart[2] : segmentStart[0]} min={-100} max={100} /><button className="vw-button vw-button-primary" type="submit">Применить точное положение</button></form>}
    <HydraulicLab
      route={route}
      state={hydraulicState}
      supplyPressureBar={supplyPressureBar}
      valveOpening={valveOpening}
      onSupplyPressure={onSupplyPressure}
      onValveOpening={onValveOpening}
    />

    <SlopeInfo route={route} />
    <button className="pe-delete se-delete-route" onClick={() => apply(() => removeServiceRoute(project, route.id))}><Trash2 size={14} />Удалить трассу</button>
    <section className="se-points"><h3>Геометрия трассы</h3><p className="pe-hint">Выберите кружок на плане, затем новое место. Высота точки сохранится. Точные координаты и высоту можно задать ниже.</p>
      {route.points.map((point, index) => <div className="se-point" key={index} data-service-point-row={index}>
        <div className="se-point-heading"><button onClick={() => onMove(index)}>Точка {index + 1} · на плане ↗</button><button aria-label={'Удалить точку ' + (index + 1)} disabled={route.points.length <= 2} onClick={() => apply(() => removeServicePoint(project, route.id, index))}><Trash2 size={12} /></button></div>
        <form onSubmit={event => {
          event.preventDefault(); const data = new FormData(event.currentTarget);
          apply(() => moveServicePoint(project, route.id, index, ['x', 'y', 'z'].map(axis => Number(data.get(axis)))));
        }}>
          <div className="se-point-coordinates"><Field numeric required name="x" label="X, м" value={point[0]} /><Field numeric required name="z" label="Z, м" value={point[2]} /><Field numeric required name="y" label="Высота, м" value={point[1]} min={MIN_ROUTE_Y_M} max={project.geometry.height} /></div>
          <button type="submit" className="vw-button">Применить точку {index + 1}</button>
        </form>
        {index < route.points.length - 1 && <button className="se-insert-point" disabled={route.points.length >= 200} onClick={() => apply(() => insertServicePoint(project, route.id, index))}><Plus size={12} />Точка в середине следующего отрезка</button>}
      </div>)}
    </section>
  </>;
}
export default function ServicesEditor({ plan, project, onChange, onClose, onSwitchEditor, onOpenShower, onOpenRouteReport, initialSelection = null,guide,onSceneReady,closeLabel='В проект',levelContext,initialView }) {
  const [assemblyOpen,setAssemblyOpen]=useState(Boolean(initialSelection?.waterAssembly));
  const [planLabels,setPlanLabels]=useState(true);
  const [planPorts,setPlanPorts]=useState(false);
  const [widePlan,setWidePlan]=useState(false);
  const [tool, setTool] = useState('select');
  const [kind, setKind] = useState('pipe-cws');
  const [newPurpose,setNewPurpose]=useState('');
  const [equipmentCategory, setEquipmentCategory] = useState('all');
  const [equipmentSearch, setEquipmentSearch] = useState('');
  const [equipmentTypeChoice, setEquipmentTypeChoice] = useState('water-manifold');
  const [height, setHeight] = useState('0.2');
  const [ortho, setOrtho] = useState(true);
  const [draft, setDraft] = useState([]);
  const [draftPreview, setDraftPreview] = useState(null);
  const [fixtureDraft, setFixtureDraft] = useState(null);
  const [selection, setSelection] = useState(initialSelection);
  const [movingPoint, setMovingPoint] = useState(null);
  const [selectedSegment, setSelectedSegment] = useState(() => initialSelection?.type==='route'&&Number.isInteger(initialSelection.segmentIndex)&&initialSelection.segmentIndex>=0&&project.routes.find(r=>r.id===initialSelection.id)?.points[initialSelection.segmentIndex+1]?initialSelection.segmentIndex:null);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [repairPreview, setRepairPreview] = useState(null);
  const [embeddingTarget,setEmbeddingTarget]=useState(null);
  const [floorBindingPreview,setFloorBindingPreview]=useState(null);
  const [visibleSystems, setVisibleSystems] = useState(VISIBLE);
  const [error, setError] = useState('');
  const [history, setHistory] = useState({ past: [], future: [] });
  const endpointSnap = useRef(null);

  /*
   * Hydraulic Lab v1 is deliberately local
   * editor state. It does not yet mutate the
   * construction project or workspace schema.
   *
   * CWS and HWS have independent inlet
   * pressures. Each branch has its own valve.
   */
  const hydraulicSupplyPressure = project.hydraulics?.supply || DEFAULT_SUPPLY;
  const hydraulicValveOpening = project.hydraulics?.valves || {};
  const setHydraulicSupplyPressure = update => onChange({ hydraulics: {
    ...project.hydraulics,
    supply: update(hydraulicSupplyPressure), valves: hydraulicValveOpening,
  } });
  const setHydraulicValveOpening = update => onChange({ hydraulics: {
    ...project.hydraulics,
    supply: hydraulicSupplyPressure, valves: update(hydraulicValveOpening),
  } });
  const bounds = planBounds(plan);
  const svg = useRef(null), dialog = useRef(null);
  const elementDrag = useElementDrag(
    svg,
    {
      snapMm:
        MEP_ROUTE_SNAP_MM,
    }
  );
  const equipmentDragPreview = useMemo(() => {
    const id=elementDrag.preview?.shape?.equipmentId;
    const item=(project.equipment || []).find(e=>e.id===id);
    if(!item) return null;
    const point=elementDrag.preview.point;
    try {
      return editEquipment(project,id,{position:[point.x,item.position[1],point.z]});
    } catch { return null; }
  },[project,elementDrag.preview]);
  const elevationDraft=useEquipmentElevationDraft(project,selection?.type==='equipment'?selection.id:null,operation=>applyEquipment(operation));
  const displayedProject=equipmentDragPreview || elevationDraft.preview?.project || project;
  const elevationScenePreview=elevationDraft.preview?{...elevationDraft.preview,project:{...elevationDraft.preview.project,routes:elevationDraft.preview.project.routes.filter(isServiceRoute),devices:[]}}:null;
  const viewport = usePlanViewport(svg, plan, project.routes, project.devices, [], initialView);
  const allRoutes = displayedProject.routes.filter(isServiceRoute);
  const catalogItems = Object.entries(EQUIPMENT_TYPES).filter(([, spec]) => (equipmentCategory === 'all' || spec.category === equipmentCategory) && spec.label.toLocaleLowerCase('ru').includes(equipmentSearch.trim().toLocaleLowerCase('ru')));
  const routes = allRoutes.filter(item => visibleSystems[serviceSystem(item)?.id] !== false);
  const route = selection?.type === 'route' ? allRoutes.find(item => item.id === selection.id) : null;
  const equipmentItem = selection?.type === 'equipment' ? (project.equipment || []).find(item => item.id === selection.id) : null;
  const protectionRole = equipmentItem ? waterProtectionStatus(project.waterProtection, equipmentItem.id) : null;
  const selectedSystem = SERVICE_SYSTEMS.find(system => system.kind === kind);
  const fixtureKind = fixtureDraft?.kind;
  const fixtureOptions = useMemo(() => fixtureKind ? fixtureConnectionOptions(project, fixtureKind) : null, [project, fixtureKind]);
  const fixtureSource = fixtureOptions?.sources.find(port => connectionEndpointKey(port) === fixtureDraft.sourceKey);
  const fixtureDestination = fixtureOptions?.destinations.find(port => connectionEndpointKey(port) === fixtureDraft.destinationKey);
  const replacingId = fixtureKind === 'pipe-sewer' ? fixtureSource?.routeId : fixtureDestination?.routeId;
  const replacingFixtureRoute = replacingId ? project.routes.find(item => item.id === replacingId) : null;
  const fixtureFields = fixtureDraft && {
    ...fixtureDraft,
    diameter: fixtureDraft.diameter ?? replacingFixtureRoute?.diameterMm ?? (fixtureKind === 'pipe-sewer' ? 50 : 16),
    material: fixtureDraft.material ?? replacingFixtureRoute?.material ?? '',
    installation: fixtureDraft.installation ?? replacingFixtureRoute?.installation ??
      (fixtureKind === 'pipe-sewer' ? 'В конструкции пола' : 'Открыто по поверхности'),
  };
  const fixtureColor = SERVICE_SYSTEMS.find(system => system.kind === fixtureKind)?.color;
  const buildFixtureConnection = () => planFixtureConnection(project, {
    id: fixtureDraft.id, kind: fixtureKind, source: JSON.parse(fixtureDraft.sourceKey),
    destination: JSON.parse(fixtureDraft.destinationKey), bends: fixtureDraft.bends,
    diameterMm: Number(fixtureFields.diameter), material: fixtureFields.material,
    installation: fixtureFields.installation, replaceId: replacingId,
  });
  let fixturePreview = null;
  if (fixtureSource && fixtureDestination) {
    try { fixturePreview = buildFixtureConnection(); }
    catch (cause) { fixturePreview = { error: cause.message }; }
  }
  const sceneRoutes = fixturePreview?.route
    ? [...routes.filter(item => item.id !== fixturePreview.route.id), fixturePreview.route]
    : routes;

  const hydraulicStates = useMemo(() => projectHydraulicStates(project), [project]);
  const waterValveStates = useMemo(() => waterValveSceneStates(project), [project]);


  const routeSupplyPressure =
    route &&
    isHydraulicWaterRoute(
      route
    )
      ? hydraulicSupplyPressure[
          route.kind
        ] ??
        3
      : 0;


  const routeValveOpening =
    route &&
    isHydraulicWaterRoute(
      route
    )
      ? hydraulicValveOpening[
          route.id
        ] ??
        1
      : 0;


  const setRouteSupplyPressure =
    value => {
      if (
        !route ||
        !isHydraulicWaterRoute(
          route
        )
      ) {
        return;
      }

      setHydraulicSupplyPressure(
        current => ({
          ...current,

          [route.kind]:
            Math.max(
              0,
              Math.min(
                6,
                value
              )
            ),
        })
      );
    };


  const setRouteValveOpening =
    value => {
      if (
        !route ||
        !isHydraulicWaterRoute(
          route
        )
      ) {
        return;
      }

      setHydraulicValveOpening(
        current => ({
          ...current,

          [route.id]:
            Math.max(
              0,
              Math.min(
                1,
                value
              )
            ),
        })
      );
    };
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.querySelector('button').focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  const cancel = () => {
    setDraft([]);
    setDraftPreview(null);
    setFixtureDraft(null);
    setMovingPoint(null);
    setTool('select');
    setError('');
  };
  const apply = operation => {
    try {
      const next = operation();
      onChange({ routes: next.routes, ...(next.finishes !== project.finishes ? { finishes: next.finishes } : {}) });
      setHistory(current => ({ past: [...current.past, historyState(project)].slice(-50), future: [] }));
      setError(''); return true;
    } catch (cause) { setError(cause.message); return false; }
  };
  const applyEquipment = operation => {
    try {
      const next = operation();
      onChange({ equipment: next.equipment, devices: next.devices, routes: next.routes });
      setHistory(current => ({ past: [...current.past, historyState(project)].slice(-50), future: [] }));
      setError(''); return true;
    } catch (cause) { setError(cause.message); return false; }
  };
  const undo = () => {
    if (!history.past.length) return;
    onChange(history.past.at(-1));
    setHistory({ past: history.past.slice(0, -1), future: [historyState(project), ...history.future] });
    cancel();
  };
  const redo = () => {
    if (!history.future.length) return;
    onChange(history.future[0]);
    setHistory({ past: [...history.past, historyState(project)].slice(-50), future: history.future.slice(1) });
    cancel();
  };
  const finish = () => {
    const id = 'service-route-' + crypto.randomUUID();
    if (apply(() => createServiceRoute(project, kind, draft, id,{purpose:newPurpose,orthogonal:ortho}))) { cancel(); setSelection({ type: 'route', id }); }
  };
  const beginFixtureConnection = (itemId = '') => {
    cancel();
    setSelection(null);
    setSelectedPoint(null);
    setSelectedSegment(null);
    setRepairPreview(null);
    setFloorBindingPreview(null);
    setTool('connect-fixture');
    let system = 'pipe-cws';
    let sourceKey = '', destinationKey = '';
    if (itemId) {
      for (const candidate of ['pipe-cws', 'pipe-hws', 'pipe-sewer']) {
        const { sources, destinations } = fixtureConnectionOptions(project, candidate);
        const source = sources.find(endpoint => endpoint.equipmentId === itemId);
        const destination = destinations.find(endpoint => endpoint.equipmentId === itemId);
        if (!source && !destination) continue;
        sourceKey = connectionEndpointKey(source);
        destinationKey = connectionEndpointKey(destination);
        system = candidate;
        break;
      }
    }
    setFixtureDraft({
      id: 'service-route-' + crypto.randomUUID(), kind: system,
      sourceKey, destinationKey, bends: [], elevation: height,
    });
  };
  const editFixtureDraft = patch => {
    setFixtureDraft(current => ({ ...current, ...patch }));
    setError('');
  };
  const changeFixtureKind = nextKind => {
    const options = fixtureConnectionOptions(project, nextKind);
    const sameItem = (endpoint, previous) => previous &&
      (previous.showerId ? endpoint.showerId === previous.showerId : endpoint.equipmentId === previous.equipmentId);
    const crossingSystems = (nextKind === 'pipe-sewer') !== (fixtureKind === 'pipe-sewer');
    editFixtureDraft({
      kind: nextKind,
      sourceKey: connectionEndpointKey(options.sources.find(endpoint => sameItem(endpoint, crossingSystems ? fixtureDestination : fixtureSource))),
      destinationKey: connectionEndpointKey(options.destinations.find(endpoint => sameItem(endpoint, crossingSystems ? fixtureSource : fixtureDestination))),
      bends: [], diameter: undefined, installation: undefined, material: undefined,
    });
  };
  const finishFixtureConnection = () => {
    if (!fixturePreview?.route) return;
    if (!apply(() => buildFixtureConnection().project)) return;
    setVisibleSystems(current => ({ ...current, [serviceSystem(fixturePreview.route).id]: true }));
    const id = fixturePreview.route.id;
    cancel();
    setSelection({ type: 'route', id });
  };
  const pointAt = event => {
    const point =
      svg.current.createSVGPoint();

    point.x =
      event.clientX;

    point.y =
      event.clientY;

    const result =
      point.matrixTransform(
        svg.current
          .getScreenCTM()
          .inverse()
      );

    return [
      snapMeters(
        result.x,
        MEP_ROUTE_SNAP_MM
      ),

      snapMeters(
        result.y,
        MEP_ROUTE_SNAP_MM
      ),
    ];
  };

  const serviceSnapTargets = [
    ...routes.flatMap(
      item =>
        item.points.map(
          (point, pointIndex) => ({
            id:
              item.id +
              ':' +
              pointIndex,

            routeId:
              item.id,

            pointIndex,

            kind:
              item.kind,

            point,
          })
        )
    ),
    ...(project.equipment || []).flatMap(item => equipmentPorts(item).flatMap(port => {
      const system = SERVICE_SYSTEMS.find(candidate => candidate.id === port.system);
      return system ? [{
        id: item.id + ':' + port.id,
        equipmentId: item.id,
        portId: port.id,
        portLabel: port.label,
        kind: system.kind,
        point: port.point,
      }] : [];
    })),
  ];

  const draftInteractionAt =
    event => {
      const [rawX, rawZ] =
        pointAt(event);

      let y =
        Number(height);

      const heightValid =
        height.trim() !== '' &&
        Number.isFinite(y) &&
        y >= MIN_ROUTE_Y_M &&
        y <= plan.height;

      const candidate =
        findNearestSvgTarget({
          svg:
            svg.current,

          event,

          targets:
            serviceSnapTargets.filter(
              target =>
                target.kind ===
                kind
            ),

          getPoint:
            target => [
              target.point[0],
              target.point[2],
            ],

          maxDistancePx:
            24,

          evaluate:
            target =>
              interactionResult(
                INTERACTION_STATUS.VALID,
                {
                  label: target.equipmentId
                    ? 'ПОРТ · ' + target.portLabel
                    : 'ПРИВЯЗАТЬ',

                  commitAllowed:
                    true,

                  targetId:
                    target.id,

                  target,
                }
              ),
        });

      let x =
        candidate
          ? candidate.point.x
          : rawX;

      let z =
        candidate
          ? candidate.point.z
          : rawZ;

      if (candidate?.target?.equipmentId) {
        y = candidate.target.point[1];
      }

      const previous =
        draft.at(-1);

      /*
       * Route-point snap wins over orthogonal assistance.
       * Otherwise keep the next horizontal segment on X or Z.
       */
      if (
        !candidate &&
        ortho &&
        previous
      ) {
        const dx =
          Math.abs(
            x -
            previous[0]
          );

        const dz =
          Math.abs(
            z -
            previous[2]
          );

        if (dx >= dz) {
          z =
            previous[2];
        } else {
          x =
            previous[0];
        }
      }

      const duplicate =
        Boolean(
          previous &&
          heightValid &&
          Math.abs(
            previous[0] - x
          ) < 0.0005 &&
          Math.abs(
            previous[1] - y
          ) < 0.0005 &&
          Math.abs(
            previous[2] - z
          ) < 0.0005
        );

      let feedback;

      if (!heightValid) {
        feedback =
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'НЕЛЬЗЯ',

              reason:
                'Высота точки вне допустимого диапазона помещения.',

              commitAllowed:
                false,
            }
          );
      } else if (duplicate) {
        feedback =
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'СОВПАДЕНИЕ',

              reason:
                'Эта точка совпадает с предыдущей.',

              commitAllowed:
                false,
            }
          );
      } else if (candidate) {
        feedback =
          candidate.feedback;
      } else {
        feedback =
          interactionResult(
            INTERACTION_STATUS.VALID,
            {
              label:
                'ДОБАВИТЬ ТОЧКУ',

              commitAllowed:
                true,
            }
          );
      }

      return {
        x,
        y,
        z,

        target:
          candidate
            ? {
                x:
                  candidate.point.x,

                z:
                  candidate.point.z,
              }
            : {
                x,
                z,
              },

        snapped:
          Boolean(candidate),

        feedback,
      };
    };

  const updateDraftPreview =
    event => {
      if (
        tool !== 'draw'
      ) {
        return;
      }

      setDraftPreview(
        draftInteractionAt(
          event
        )
      );
    };
  const appendVerticalPoint =
    () => {
      const previous =
        draft.at(-1);

      if (!previous) {
        setError(
          'Сначала поставьте точку трассы на плане.'
        );
        return;
      }

      const y =
        Number(height);

      if (
        height.trim() === '' ||
        !Number.isFinite(y) ||
        y < MIN_ROUTE_Y_M ||
        y > plan.height
      ) {
        setError(
          'Высота вертикального участка вне допустимого диапазона помещения.'
        );
        return;
      }

      const preciseY =
        Math.round(
          y * 1000
        ) / 1000;

      if (
        Math.abs(
          preciseY -
          previous[1]
        ) <
        0.0005
      ) {
        setError(
          'Для вертикального участка задайте другую высоту.'
        );
        return;
      }

      if (
        draft.length >=
        200
      ) {
        setError(
          'Допускается до 200 точек. Завершите трассу.'
        );
        return;
      }

      setDraft(
        current => [
          ...current,

          [
            previous[0],
            preciseY,
            previous[2],
          ],
        ]
      );

      setDraftPreview(
        null
      );

      setError('');
    };


  const clickPlan = event => {
    if (tool === 'connect-fixture') {
      if (!fixtureSource || !fixtureDestination) return;
      if (fixtureDraft.bends.length >= 64) { setError('Допускается до 64 точек пути.'); return; }
      const [x, z] = pointAt(event);
      const elevation = Number(fixtureDraft.elevation);
      if (fixtureKind !== 'pipe-sewer' &&
        (!fixtureDraft.elevation.trim() || !Number.isFinite(elevation) || elevation < MIN_ROUTE_Y_M || elevation > plan.height)) {
        setError('Задайте допустимую высоту точки.');
        return;
      }
      const bend = fixtureKind === 'pipe-sewer' ? [x, z] : [x, elevation, z];
      editFixtureDraft({ bends: [...fixtureDraft.bends, bend] });
      return;
    }
    if (tool === 'select') {
      setSelection(null);
      return;
    }

    if (tool === 'draw') {
      const next =
        draftInteractionAt(
          event
        );

      setDraftPreview(
        next
      );

      if (
        !next.feedback
          .commitAllowed
      ) {
        setError(
          next.feedback.reason ||
          'Эту точку нельзя добавить.'
        );
        return;
      }

      if (
        draft.length >= 200
      ) {
        setError(
          'Допускается до 200 точек. Завершите трассу.'
        );
        return;
      }

      const point = [
        next.x,
        next.y,
        next.z,
      ];

      setDraft(
        current => [
          ...current,
          point,
        ]
      );

      setError('');
      return;
    }

    if (tool === 'place-equipment') {
      const [x, z] = pointAt(event);
      const elevations = { 'water-manifold': .72, 'shutoff-cws': .72, 'shutoff-hws': .98, 'leak-controller': 1.25, 'leak-sensor': 0, 'radiator-wall': .12, 'radiator-floor': 0, 'convector-trench': 0,'air-terminal-supply':Math.max(0,plan.height-.3),'air-terminal-exhaust':Math.max(0,plan.height-.3),'air-conditioner':Math.max(0,plan.height-.6),'shower-mixer':1.05,'sewer-riser-multi':-.35 };
      const id = 'equipment-' + crypto.randomUUID();
      const reference=['air-terminal-supply','air-terminal-exhaust','air-conditioner'].includes(equipmentTypeChoice)?'project':'floor';
      if (applyEquipment(() => createEquipment(project, equipmentTypeChoice, resolveObjectElevation(project,[x,0,z],(elevations[equipmentTypeChoice]??0)*1000,reference), id))) {
        setSelection({ type: 'equipment', id });
        setTool('select');
      }
      return;
    }

    if (
      tool === 'move-point' &&
      route &&
      movingPoint !== null
    ) {
      const [x, z] =
        pointAt(event);

      if (
        apply(
          () =>
            moveServicePoint(
              project,
              route.id,
              movingPoint,
              [
                x,
                route.points[
                  movingPoint
                ][1],
                z,
              ]
            )
        )
      ) {
        cancel();
      }
    }
  };
  const pickRoute = item => { cancel(); setSelection({ type: 'route', id: item.id }); };
  const movePoint = index => { setMovingPoint(index); setTool('move-point'); setError(''); };
  const keyDown = event => {
    if(assemblyOpen && isDeleteKey(event) && !isEditingTarget(event.target)) {
      event.preventDefault();event.stopPropagation();return;
    }
    if (event.key === 'Escape') {
      event.stopPropagation(); event.preventDefault();
      if(elevationDraft.preview){elevationDraft.cancel();return;}
      if (tool !== 'select' || draft.length) cancel(); else onClose();
    }
    const editing =
      isEditingTarget(
        event.target
      );

    if (
      !editing &&
      isDeleteKey(event) &&
      selection?.type === 'equipment'
    ) {
      event.preventDefault();
      event.stopPropagation();
      elementDrag.cancel();
      if (applyEquipment(() => removeEquipment(project, selection.id))) {
        setSelection(null);
        setTool('select');
      }
      return;
    }

    if (
      !editing &&
      isDeleteKey(event) &&
      selection?.type === 'route'
    ) {
      event.preventDefault();
      event.stopPropagation();

      elementDrag.cancel();

      if (selectedPoint !== null ? apply(() => removeServicePoint(project, selection.id, selectedPoint)) : apply(
          () =>
            removeServiceRoute(
              project,
              selection.id
            )
        )
      ) {
        if (selectedPoint === null) setSelection(null);
        setSelectedPoint(null);
        setMovingPoint(null);
        setTool('select');
      }

      return;
    }

    if (!editing && (isUndoShortcut(event) || isRedoShortcut(event))) {
      event.preventDefault(); if (isRedoShortcut(event)) redo(); else undo();
    }
    if (event.key === 'Tab') {
      const targets = [...dialog.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')].filter(node => node.getClientRects().length);
      if (event.shiftKey && document.activeElement === targets[0]) { event.preventDefault(); targets.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === targets.at(-1)) { event.preventDefault(); targets[0]?.focus(); }
    }
  };
  return <section className={"pe-dialog se-dialog"+(widePlan?" se-wide-plan":"")} role="dialog" aria-modal="true" aria-labelledby="se-title" ref={dialog} onKeyDown={keyDown}>
    <header className="pe-header"><div><span>4SOLUTIONS VISION · ЕДИНОЕ ПРОСТРАНСТВО</span><h2 id="se-title">Инженерия проекта</h2>{levelContext&&<span className="pe-level-context">{levelContext}</span>}</div><nav className="pe-engineering-tabs" aria-label="Раздел инженерии"><button onClick={()=>onSwitchEditor()}>ЭОМ и СКС</button><button className="active" aria-pressed="true">Вода, ОВ и отопление</button></nav><button className="vw-button" onClick={onClose}><ArrowLeft size={15} />{closeLabel}</button></header>
    {assemblyOpen?<WaterAssemblyEditor project={project} onChange={onChange} apply={applyEquipment} onClose={()=>setAssemblyOpen(false)} onInspect={next=>{setSelection(next);setAssemblyOpen(false);}} undo={undo} redo={redo} canUndo={!!history.past.length} canRedo={!!history.future.length}/>:<><div className="pe-toolbar">
      <div className="pe-tools"><button data-service-tool="select" className={tool === 'select' ? 'active' : ''} aria-pressed={tool === 'select'} onClick={cancel}><MousePointer2 size={15} />Выбор</button><button data-testid="fixture-connect" className={fixtureDraft ? 'active' : ''} aria-pressed={Boolean(fixtureDraft)} onClick={() => fixtureDraft ? cancel() : beginFixtureConnection()}><Workflow size={15} />Подключить прибор</button><button data-service-tool="draw" className={tool === 'draw' ? 'active' : ''} aria-pressed={tool === 'draw'} onClick={() => { cancel(); setSelection(null); setTool('draw'); }}>Рисовать трассу</button><button data-service-tool="equipment" className={tool === 'place-equipment' ? 'active' : ''} aria-pressed={tool === 'place-equipment'} onClick={() => { cancel(); setSelection(null); setTool('place-equipment'); }}><Plus size={15}/>Оборудование</button>
        <button data-service-tool="undo" aria-label="Отменить инженерную трассу" disabled={!history.past.length} onClick={undo}><Undo2 size={15} /></button><button data-service-tool="redo" aria-label="Повторить инженерную трассу" disabled={!history.future.length} onClick={redo}><Redo2 size={15} /></button></div>
      {!fixtureDraft&&<label className="se-toolbar-field">Система новой трассы<select data-testid="service-kind" value={kind} onChange={event => {setKind(event.target.value);setNewPurpose('');}}>{SERVICE_SYSTEMS.map(system => <option key={system.kind} value={system.kind}>{system.label}</option>)}</select></label>}
      {project.equipment.some(e=>e.type==='water-cabinet-back')&&<button className="vw-button vw-button-primary" onClick={()=>{cancel();setAssemblyOpen(true);}}>Щит воды · монтаж спереди</button>}
      {tool==='draw'&&ROUTE_PURPOSES[kind]&&<label className="se-toolbar-field">Назначение новой трассы<select aria-label="Назначение новой трассы" value={newPurpose} onChange={e=>setNewPurpose(e.target.value)}><option value="">Не определено</option>{ROUTE_PURPOSES[kind].map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
      {tool === 'place-equipment' && <div className="se-equipment-catalog">
        <label>Найти оборудование<input type="search" value={equipmentSearch} onChange={event => setEquipmentSearch(event.target.value)} placeholder="Умывальник, радиатор, датчик…" /></label>
        <label>Раздел каталога<select value={equipmentCategory} onChange={event => setEquipmentCategory(event.target.value)}><option value="all">Всё оборудование и предметы</option>{[...new Set(Object.values(EQUIPMENT_TYPES).map(spec => spec.category))].sort().map(category => <option key={category} value={category}>{({plumbing:'Сантехника',heating:'Отопление',safety:'Защита',climate:'Климат',appliance:'Бытовая техника',furniture:'Мебель',lighting:'Освещение',decor:'Декор',kitchen:'Кухня',textile:'Текстиль',plants:'Растения',mirror:'Зеркала',casework:'Корпусная мебель',tableware:'Посуда'})[category] || category}</option>)}</select></label>
        <div className="se-catalog-results" aria-label="Каталог оборудования">{catalogItems.map(([id, spec]) => <button type="button" key={id} aria-pressed={equipmentTypeChoice === id} onClick={() => setEquipmentTypeChoice(id)}><strong>{spec.label}</strong><small>{Math.round(spec.size[0]*1000)} × {Math.round(spec.size[2]*1000)} мм · {({plumbing:'Сантехника',heating:'Отопление',safety:'Защита',climate:'Климат',appliance:'Бытовая техника',furniture:'Мебель'})[spec.category] || 'Предмет каталога'}</small></button>)}</div>
        <p role="status" className="pe-hint">{!catalogItems.length && 'Ничего не найдено. Измените запрос. '}Выбрано: {EQUIPMENT_TYPES[equipmentTypeChoice]?.label}. Нажмите внутри помещения для размещения.</p>
      </div>}
      {!fixtureDraft&&<><label className="se-toolbar-field" title="Отметка от общего нуля проекта">Отметка следующей точки, м<input data-testid="service-height" aria-label="Высота следующей точки, м" type="number" min={MIN_ROUTE_Y_M} max={plan.height} step="any" value={height} onChange={event => setHeight(event.target.value)} /></label>

      <label className="pe-ortho">
        <input
          type="checkbox"
          checked={ortho}
          onChange={
            event =>
              setOrtho(
                event.target.checked
              )
          }
        />
        Ортогонально
      </label></>}
      <div className="pe-tools" aria-label="Видимость инженерных систем">{SERVICE_SYSTEMS.map(system => <button key={system.id} aria-pressed={visibleSystems[system.id] !== false} className={visibleSystems[system.id] !== false ? 'active' : ''} onClick={() => setVisibleSystems(current => ({ ...current, [system.id]: current[system.id] === false }))}><i style={{ width: 8, height: 8, borderRadius: '50%', background: system.color }} />{system.label}</button>)}</div>

      <span>
        План: {MEP_ROUTE_SNAP_MM} мм · высота: 1 мм
      </span>
    </div>
    {fixtureFields&&<FixtureConnectionPanel draft={fixtureFields} options={fixtureOptions} preview={fixturePreview}
      replacing={replacingFixtureRoute} height={plan.height} installationOptions={INSTALLATION_OPTIONS}
      onKind={changeFixtureKind} onChange={editFixtureDraft} onConfirm={finishFixtureConnection}
      onCancel={cancel} onOpenShower={onOpenShower}/>}
    <div className="pe-body"><div className="pe-drawing">
      <div className="pe-drawing-heading"><span>{fixtureDraft ? 'Выберите два порта. Щёлкните на плане, чтобы добавить поворот.' : tool === 'draw' ? 'Нажимайте точки пути. Ортогональный режим ведёт участок по X/Z; для стояка или опуска задайте новую высоту и нажмите «Вертикаль».' : tool === 'place-equipment' ? 'Выберите тип и нажмите внутри помещения. После размещения объект можно перетащить и повернуть.' : tool === 'move-point' ? 'Нажмите новое место выбранной точки. Её высота сохранится.' : 'Выберите трассу или оборудование: элементы можно перетаскивать'}</span><div className="se-map-actions">
        <button aria-pressed={planLabels} onClick={()=>setPlanLabels(!planLabels)}>Подписи</button>
        <button aria-pressed={planPorts} onClick={()=>setPlanPorts(!planPorts)}>Порты</button>
        <button aria-pressed={widePlan} onClick={()=>setWidePlan(!widePlan)}>{widePlan?'Инспектор':'Только план'}</button>
      </div><PlanNavigation viewport={viewport} label="инженерный план" /></div>
      {tool === 'draw' && <div className="se-draft"><strong>{selectedSystem.label}</strong><span>Точек: {draft.length}</span><button className="se-finish" disabled={draft.length < 2} onClick={finish}><Check size={13} />Завершить трассу</button><button disabled={!draft.length} onClick={appendVerticalPoint}>Вертикаль → {height || '—'} м</button><button disabled={!draft.length} onClick={() => { setDraft(current => current.slice(0, -1)); setDraftPreview(null); }}>Назад точку</button><button onClick={cancel}>Отменить</button></div>}
      <svg
        className={
          'pe-svg se-svg tool-' +
          tool
        }
        ref={svg}
        {...viewport.svgProps}
        {...elementDrag.handlers}

        onPointerDownCapture={event => {
          elementDrag.handlers
            .onPointerDownCapture(
              event
            );

          viewport.svgProps
            .onPointerDownCapture(
              event
            );
        }}

        onPointerMove={event => {
          elementDrag.handlers
            .onPointerMove(
              event
            );

          updateDraftPreview(
            event
          );
        }}

        onPointerLeave={() => {
          if (
            tool === 'draw'
          ) {
            setDraftPreview(
              null
            );
          }
        }}

        onClickCapture={event => {
          viewport.svgProps
            .onClickCapture(
              event
            );

          if (
            !event
              .isPropagationStopped()
          ) {
            elementDrag.handlers
              .onClickCapture(
                event
              );
          }
        }}

        onLostPointerCapture={event => {
          viewport.svgProps
            .onLostPointerCapture(
              event
            );

          elementDrag.handlers
            .onLostPointerCapture(
              event
            );
        }}

        aria-label="План инженерных трасс"
        onClick={clickPlan}
      >
        <defs><pattern id="se-grid" width=".5" height=".5" patternUnits="userSpaceOnUse"><path d="M .5 0 L 0 0 0 .5" fill="none" stroke="#c4d2d7" strokeWidth=".008" /></pattern></defs>
        <rect {...viewport.gridProps} fill="url(#se-grid)" />< DrawingUnderlay value={plan.underlay} /><rect width={bounds.width} height={bounds.depth} fill="#dae5e8" opacity=".35" pointerEvents="none" />
        {(project.finishes?.showerAssemblies||[]).map(shower => <rect key={shower.id} data-service-shower={shower.id}
          x={shower.x} y={shower.z} width={shower.widthM} height={shower.depthM}
          fill="#c1dad8" stroke="#688c91" strokeWidth=".025" pointerEvents="none"/>)}
        <g pointerEvents="none">{plan.walls.map(wall => <line key={wall.id} x1={wall.x1} y1={wall.z1} x2={wall.x2} y2={wall.z2} stroke="#879ca5" strokeWidth={wall.thickness} />)}{plan.openings.map(opening => {
          const wall = plan.walls.find(item => item.id === opening.wallId);
          if (!wall) return null;
          const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1), dx = (wall.x2 - wall.x1) / length, dz = (wall.z2 - wall.z1) / length;
          return <line key={opening.id} x1={wall.x1 + dx * opening.position} y1={wall.z1 + dz * opening.position} x2={wall.x1 + dx * (opening.position + opening.width)} y2={wall.z1 + dz * (opening.position + opening.width)} stroke="#edf3f4" strokeWidth={wall.thickness + .025} />;
        })}</g>
        {routes.map(item => <g key={item.id} data-service-route={item.id} opacity={replacingFixtureRoute?.id===item.id ? .32 : 1} onClick={event => { if (tool !== 'select') return; event.stopPropagation(); pickRoute(item); }}>
          <polyline points={item.points.map(point => point[0] + ',' + point[2]).join(' ')} fill="none" stroke={serviceSystem(item).color} strokeWidth={route?.id === item.id ? '.075' : '.05'} />
          <polyline points={item.points.map(point => point[0] + ',' + point[2]).join(' ')} fill="none" stroke="transparent" strokeWidth=".2" />
          <circle cx={item.points[0][0]} cy={item.points[0][2]} r=".055" fill={serviceSystem(item).color} />
        </g>)}
        {route && tool !== 'draw' && route.points.slice(1, -2).map((point, offset) => {
          const segmentIndex = offset + 1, next = route.points[segmentIndex + 1];
          if (!next) return null;
          const midpoint = { x: (point[0] + next[0]) / 2, z: (point[2] + next[2]) / 2 };
          const diagnostics = electricalRouteSegmentDiagnostics(project, route, segmentIndex);
          return <g key={'segment-' + segmentIndex}><line pointerEvents="none" x1={point[0]} y1={point[2]} x2={next[0]} y2={next[2]} stroke={diagnostics.conflicts.length ? '#c94f4f' : selectedSegment === segmentIndex ? '#d7a84b' : 'transparent'} strokeWidth={diagnostics.conflicts.length || selectedSegment === segmentIndex ? '.08' : '0'} strokeDasharray={diagnostics.conflicts.length ? '.12 .06' : undefined} /><line x1={point[0]} y1={point[2]} x2={next[0]} y2={next[2]} stroke="transparent" strokeWidth=".16" style={{ cursor: Math.abs(point[0] - next[0]) >= Math.abs(point[2] - next[2]) ? 'ns-resize' : 'ew-resize' }} onDoubleClick={event => { event.stopPropagation(); if (apply(() => insertServicePoint(project, route.id, segmentIndex, pointAt(event)))) { setSelectedSegment(null); setSelectedPoint(segmentIndex + 1); } }} onPointerDown={event => { setSelectedSegment(segmentIndex); setSelectedPoint(null); elementDrag.start(event, midpoint, target => apply(() => moveServiceSegment(project, route.id, segmentIndex, target))); }} />{selectedSegment === segmentIndex && <text pointerEvents="none" x={midpoint.x} y={midpoint.z - .1} textAnchor="middle" className="pe-dimension">{fmt(Math.hypot(next[0] - point[0], next[2] - point[2]))} м</text>}</g>;
        })}
        {route && tool !== 'draw' && route.points.map((point, index) => <g key={index} onClick={event => { event.stopPropagation(); if (index > 0 && index < route.points.length - 1) setSelectedPoint(index); }}>
          <circle data-service-point={index} onPointerDown={event=>{if(tool==='select')elementDrag.start(event,{x:point[0],z:point[2]},p=>{
            const snap = endpointSnap.current;
            endpointSnap.current = null;
            if (snap && !snap.valid) { setError('Этот порт относится к другой инженерной системе.'); return; }
            apply(() => snap ? connectServiceEndpoint(project,route.id,index,snap.port) : moveServicePoint(project,route.id,index,[p.x,point[1],p.z]));setMovingPoint(null);setTool('select');
          }, (index === 0 || index === route.points.length - 1) ? { transform: candidate => {
            const ports = (project.equipment || []).flatMap(item => equipmentPorts(item));
            const nearest = ports.map(port => ({ port, distance: Math.hypot(port.point[0]-candidate.x, port.point[2]-candidate.z) })).sort((a,b)=>a.distance-b.distance)[0];
            if (!nearest || nearest.distance > .32) { endpointSnap.current = null; return { point: candidate }; }
            const valid = SERVICE_SYSTEMS.find(system => system.kind === route.kind)?.id === nearest.port.system;
            endpointSnap.current = { ...nearest, valid };
            return { point: valid ? { x: nearest.port.point[0], z: nearest.port.point[2] } : candidate, snap: { target: { x: nearest.port.point[0], z: nearest.port.point[2] }, feedback: interactionResult(valid ? INTERACTION_STATUS.VALID : INTERACTION_STATUS.INVALID) } };
          }} : undefined);}} cx={point[0]} cy={point[2]} r=".085" fill={movingPoint === index ? '#c0693a' : '#fff7df'} stroke={serviceSystem(route).color} strokeWidth=".025" onClick={event => { if (tool === 'move-point') return; event.stopPropagation(); movePoint(index); }} />
          <text x={point[0] + .12} y={point[2] - .1} className="pe-dimension">{index + 1} · {fmt(point[1])} м</text>
        </g>)}
        {draft.length > 0 && <g pointerEvents="none"><polyline points={draft.map(point => point[0] + ',' + point[2]).join(' ')} fill="none" stroke={selectedSystem.color} strokeWidth=".065" strokeDasharray=".12 .06" />{draft.map((point, index) => <g key={index}><circle cx={point[0]} cy={point[2]} r=".065" fill={selectedSystem.color} /><text x={point[0] + .1} y={point[2] - .1} className="pe-dimension">{index + 1} · {fmt(point[1])} м</text></g>)}</g>}
        {repairPreview && <polyline pointerEvents="none" points={repairPreview.points.map(point => point[0] + ',' + point[2]).join(' ')} fill="none" stroke="#4aa77b" strokeWidth=".07" strokeDasharray=".14 .07" />}
        {tool === 'draw' &&
          draftPreview &&
          <InteractionFeedback
            source={
              draft.length
                ? {
                    x:
                      draft.at(-1)[0],

                    z:
                      draft.at(-1)[2],
                  }
                : {
                    x:
                      draftPreview.x,

                    z:
                      draftPreview.z,
                  }
            }

            end={{
              x:
                draftPreview.x,

              z:
                draftPreview.z,
            }}

            target={
              draftPreview.target
            }

            feedback={
              draftPreview.feedback
            }

            sourceRadius={
              0.11
            }

            targetRadius={
              0.15
            }

            showGuide={
              draft.length > 0
            }

            showLabel
          />}

        <EquipmentPlanOverlay
          showLabels={planLabels} compact={!planPorts} equipment={displayedProject.equipment || []} routes={displayedProject.routes || []} selection={selection}
          interactive={tool === 'select'}
          onSelect={item => { cancel(); setSelection({ type: 'equipment', id: item.id }); }}
          onPointerDown={(event, item) => {
            if (tool !== 'select' || event.button !== 0) return;
            setSelection({type:'equipment',id:item.id});
            elementDrag.start(event, { x: item.position[0], z: item.position[2] }, point => {
              if (applyEquipment(() => editEquipment(project, item.id, { position: [point.x, item.position[1], point.z] }))) setSelection({ type: 'equipment', id: item.id });
            }, { equipmentId:item.id, transform: point => {
              const constrained = constrainEquipmentPosition(project, item, [point.x, item.position[1], point.z]);
              return { point: { x: constrained[0], z: constrained[2] } };
            }});
          }}
        />
        {equipmentDragPreview && <g opacity=".3" pointerEvents="none" data-testid="equipment-drag-origin"><EquipmentPlanOverlay equipment={(project.equipment || []).filter(e=>e.id===elementDrag.preview.shape.equipmentId)} systems={[]} interactive={false}/></g>}
        {equipmentDragPreview && <g pointerEvents="none" data-testid="equipment-drag-preview"><text x={elementDrag.preview.point.x} y={elementDrag.preview.point.z-.15} className="pe-dimension">Предпросмотр · отпустите для применения</text></g>}
        {fixtureOptions&&<FixtureConnectionOverlay source={fixtureSource} destination={fixtureDestination}
          preview={fixturePreview} options={fixtureOptions} color={fixtureColor} onPick={editFixtureDraft}/>}
        <DragPreview value={elementDrag.preview} />
      </svg><footer>{routes.length} трасс · {fmt(routes.reduce((sum, item) => sum + serviceLength(item), 0))} м<span>Новая трасса сохранится после завершения</span></footer>
    </div><aside className="pe-properties">
      <div className="pe-preview"><WorkspaceScene onSceneReady={onSceneReady} floorBindingPreview={floorBindingPreview} embeddingControlsTarget={embeddingTarget} equipmentPreview={elevationScenePreview} editProject={project} plan={plan} routes={sceneRoutes} finishes={displayedProject.finishes} devices={[]} equipment={displayedProject.equipment || []} baseboards={project.baseboards || []} equipmentPortsVisible visibleSystems={fixturePreview?.route ? {...visibleSystems,[serviceSystem(fixturePreview.route).id]:true} : visibleSystems} wallsVisible xray flow={false} waterValveStates={waterValveStates} hydraulicStates={hydraulicStates} selection={fixturePreview?.route ? {type:'route',id:fixturePreview.route.id} : selection} onSelect={next=>{if(!fixtureDraft)setSelection(next);}} view="orbit" reset={0} location="apartment" isolated /><span>{fixturePreview?.route ? 'Предпросмотр подключения · 3D' : elevationDraft.preview ? 'Предпросмотр высоты · 3D' : equipmentDragPreview ? 'Предпросмотр перемещения · 3D' : 'Инженерные трассы · 3D'}</span></div>
      <div className="pe-property-scroll">
        <div ref={setEmbeddingTarget} data-testid="service-embedding-controls"/>
        {error && <div className="pe-error" role="alert">{error}<button aria-label="Закрыть ошибку инженерной трассы" onClick={() => setError('')}><X size={14} /></button></div>}
        {route&&onOpenRouteReport&&['pipe-cws','pipe-hws','pipe-sewer'].includes(route.kind)&&
          <button className="vw-button se-route-report" onClick={()=>onOpenRouteReport(route.id)}>Трасса в ведомости</button>}
        {equipmentItem ? <section className="se-equipment-properties">
          <span className="pe-eyebrow">ОБОРУДОВАНИЕ</span>
          <h3>{equipmentItem.name}</h3>
          <button className="vw-button" data-testid="focus-equipment-plan" onClick={()=>viewport.focusAt(equipmentItem.position[0],equipmentItem.position[2],Math.max(1.7,...equipmentDimensions(equipmentItem).map(n=>n*2.3)))}>Приблизить на плане</button>
          {equipmentPorts(equipmentItem).some(port => ['cws','hws','sewer'].includes(port.system))&&
            <button className="vw-button" onClick={()=>beginFixtureConnection(equipmentItem.id)}>Подключить к сети</button>}
          <EquipmentElevationControls key={equipmentItem.id} project={project} item={elevationDraft.preview?.item||equipmentItem} onPreview={elevationDraft.stage} preview={elevationDraft.preview} onConfirm={elevationDraft.confirm} onCancel={elevationDraft.cancel}/>
          <WaterNetworkControls project={project} item={equipmentItem} onChange={onChange}/>
          {['bathtub','bathtub-corner'].includes(equipmentItem.type) && <><button className="vw-button" onClick={() => applyEquipment(() => replaceBathtubWithCorner(project,equipmentItem.id))}>Поставить угловую ванну 180 × 180 см</button><small>Ближайший подходящий угол помещения. Проверьте доступ и соседнее оборудование; уклоны труб после переноса требуют проверки.</small></>}
          <p className="pe-hint">Перетащите объект на плане. Совпавшие с портами концы трасс перемещаются вместе с ним.</p>
          <form className="pe-form" key={JSON.stringify(equipmentItem)} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); applyEquipment(() => editEquipment(project, equipmentItem.id, { name: String(data.get('name')), manufacturer: String(data.get('manufacturer')), model: String(data.get('model')), article: String(data.get('article')), installationNote: String(data.get('installationNote')), rotation: Number(data.get('rotation')), position: [equipmentItem.position[0], Number(data.get('elevation')), equipmentItem.position[2]], size: ['width','height','depth'].map(key => Number(data.get(key))) })); }}>
            <Field name="name" label="Название в проекте" value={equipmentItem.name}/>
            <div className="pe-fields-grid"><Field name="manufacturer" label="Производитель" value={equipmentItem.manufacturer}/><Field name="model" label="Модель" value={equipmentItem.model}/></div>
            <Field name="article" label="Артикул" value={equipmentItem.article}/>
            <div className="pe-fields-grid"><Field numeric name="width" label="Ширина, м" min={.01} max={20} value={equipmentDimensions(equipmentItem)[0]}/><Field numeric name="depth" label="Глубина, м" min={.01} max={20} value={equipmentDimensions(equipmentItem)[2]}/></div>
            <div className="pe-fields-grid"><Field numeric name="height" label="Высота, м" min={.01} max={plan.height} value={equipmentDimensions(equipmentItem)[1]}/><Field numeric name="elevation" label="Отметка низа от нуля проекта, м" min={MIN_ROUTE_Y_M} max={plan.height} value={equipmentItem.position[1]}/></div>
            <Field numeric name="rotation" label="Поворот, °" min={-36000} max={36000} value={equipmentItem.rotation}/>
            <Field name="installationNote" label="Монтажное примечание" value={equipmentItem.installationNote}/>
            <button className="vw-button vw-button-primary" type="submit">Применить параметры</button>
          </form>
          {isWaterManifold(equipmentItem.type) && <div className="se-summary"><span>Коллекторные контуры</span><strong>{equipmentPorts(equipmentItem).filter(port => !port.id.endsWith('-in') && equipmentPortConnectionState(equipmentItem, port, project.routes || []) === 'connected').length} / {equipmentPorts(equipmentItem).filter(port => !port.id.endsWith('-in')).length}</strong><small>Подключено выходов · свободные выходы считаются резервом</small></div>}
          <div className="se-port-list"><h3>Порты</h3>{equipmentPorts(equipmentItem).map(port => {
            const state = equipmentPortConnectionState(equipmentItem, port, project.routes || []);
            return <section key={port.id}><div data-state={state}><i style={{ background: SERVICE_SYSTEMS.find(system => system.id === port.system)?.color || '#e3b55f' }} /><span>{port.label}</span><strong>{state === 'connected' ? 'Связь задана' : state === 'invalid' ? 'Ошибка связи' : state === 'nearby' ? 'Рядом · нет связи' : port.label.toLowerCase().includes('резерв') ? 'Резерв' : 'Не подключено'}</strong></div>
              {state !== 'connected' && <select aria-label={`Подключить ${port.label}`} value="" onChange={event => {
                if(!event.target.value) return;
                const [routeId,end]=JSON.parse(event.target.value);
                applyEquipment(() => connectServiceEndpoint(project,routeId,end,port));
              }}><option value="">Выбрать конец существующей подводки…</option>{(project.routes || []).filter(r=>r.kind===({cws:'pipe-cws',hws:'pipe-hws',sewer:'pipe-sewer',heating:'pipe-heating',vent:'vent',data:'cable-data'}[port.system])).flatMap(r=>[0,r.points.length-1].filter(end=>!(end===0?r.sourcePort:r.destinationPort)).map(end=><option key={`${r.id}-${end}`} value={JSON.stringify([r.id,end])}>{r.name} · {end===0?'начало':'конец'}</option>))}</select>}
            </section>;
          })}</div>
          {['water-manifold', 'shutoff-cws', 'shutoff-hws', 'leak-controller', 'leak-sensor'].includes(equipmentItem.type) && <div className="se-issues"><strong>Защита от протечек</strong>{protectionRole ? <><p>{protectionRole.role}. Состояние: {project.waterProtection.state === 'armed' ? 'на охране' : project.waterProtection.state === 'closed' ? 'краны перекрыты' : project.waterProtection.state}.</p>{equipmentItem.type === 'leak-sensor' && <button className="vw-button" onClick={() => onChange(triggerLeakProtection(project, equipmentItem.id))}>Имитировать протечку</button>}{project.waterProtection.state !== 'armed' && <button className="vw-button" onClick={() => onChange(resetLeakProtection(project))}>Сбросить после осмотра</button>}<button className="vw-button" onClick={() => onChange(disassembleWaterProtection(project))}>Разобрать логическую связь</button></> : <><p>Объект ещё не включён в общий комплект автоматики.</p><button className="vw-button vw-button-primary" onClick={() => onChange(assembleWaterProtection(project))}>Собрать систему из размещённых элементов</button></>}</div>}
          <button className="pe-delete" onClick={() => { if (applyEquipment(() => removeEquipment(project, equipmentItem.id))) setSelection(null); }}><Trash2 size={14}/>Удалить оборудование</button>
        </section> : route ? <RouteProperties
          key={JSON.stringify(route)}
          route={route}
          project={project}
          apply={apply}
          selectedSegment={selectedSegment}
          onFloorPreview={setFloorBindingPreview}
          onPreviewRepair={segmentIndex => { try { setRepairPreview({ routeId: route.id, segmentIndex, points: suggestElectricalRouteSegmentRepair(project, route, segmentIndex) }); setError(''); } catch (cause) { setError(cause.message); } }}
          onMove={movePoint}
          hydraulicState={
            hydraulicStates[
              route.id
            ] ||
            null
          }
          supplyPressureBar={
            routeSupplyPressure
          }
          valveOpening={
            routeValveOpening
          }
          onSupplyPressure={
            setRouteSupplyPressure
          }
          onValveOpening={
            setRouteValveOpening
          }
        /> : <div className="pe-placeholder"><Workflow size={27} /><h3>Проложите трассу на плане</h3><p>Выберите систему и нажмите «Рисовать трассу». Задайте высоту следующей точки, отмечайте путь и завершите трассу. Затем заполните материал, диаметр и подписи концов.</p><p>Стартовые линии доступны для изменения и удаления. Здесь показаны все неэлектрические системы проекта.</p></div>}{route && repairPreview?.routeId === route.id && <div className="ee-connection"><strong>Предварительный обход</strong><span>Зелёный пунктир изменит только конфликтный участок.</span><button className="vw-button vw-button-primary" onClick={() => { if (apply(() => applyServiceSegmentRepair(project, route.id, repairPreview.segmentIndex, repairPreview.points))) { setRepairPreview(null); setSelectedSegment(null); } }}>Применить обход</button><button className="vw-button" onClick={() => setRepairPreview(null)}>Отменить</button></div>}
        <section className="se-route-list"><h3>Оборудование в проекте · {(project.equipment || []).length}</h3>{(project.equipment || []).map(item => <button key={item.id} className={equipmentItem?.id === item.id ? 'active' : ''} onClick={() => { cancel(); setSelection({type:'equipment',id:item.id}); }}><span>{item.name || EQUIPMENT_TYPES[item.type]?.label}<small>{EQUIPMENT_TYPES[item.type]?.label} · {Math.round(equipmentDimensions(item)[0]*1000)} × {Math.round(equipmentDimensions(item)[2]*1000)} мм</small></span></button>)}{!project.equipment?.length && <p className="pe-hint">Добавьте предмет через «Оборудование» и выберите место на плане.</p>}</section>
        <section className="se-route-list"><h3>Трассы на плане</h3>{routes.map(item => <button key={item.id} data-service-list-route={item.id} className={route?.id === item.id ? 'active' : ''} onClick={() => pickRoute(item)}><i style={{ background: serviceSystem(item).color }} /><span>{item.name}<small>{serviceSystem(item).label} · {fmt(serviceLength(item))} м</small></span></button>)}{!routes.length && <p className="pe-hint">{allRoutes.length ? 'Все системы скрыты фильтрами.' : 'Трассы ещё не созданы.'}</p>}</section>
        <p className="pe-hint">Для ХВС и ГВС доступен стендовый расчёт отдельной ветки с тестовыми характеристиками клапана и потребителя. Подача и открытие клапанов сохраняются в проекте. Общая сеть, тепловая мощность, воздухообмен и соответствие нормам здесь не рассчитываются.</p>
      </div>
    </aside></div></>}
    {guide}
  </section>;
}
import {ROUTE_PURPOSES} from './engineeringSystems.js';
