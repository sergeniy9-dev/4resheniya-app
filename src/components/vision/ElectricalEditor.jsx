import { isEditingTarget, isDeleteKey, isRedoShortcut, isUndoShortcut } from './editorKeyboard.js';
import { placeWallDevice } from './devicePlacement.js';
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
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Power, Lightbulb, Box, MousePointer2, Plug, Plus, Redo2, Thermometer, Trash2, Undo2, Workflow, X } from 'lucide-react';
import WorkspaceScene from './WorkspaceScene';
import CabinetControls from './CabinetControls.jsx';
import RouteReviewPanel from './RouteReviewPanel.jsx';
import RouteInstallationPanel from './RouteInstallationPanel.jsx';
import DeviceBoxEditor from './DeviceBoxEditor.jsx';
import {BOX_DEVICE_TYPES} from './deviceBox.js';
import EquipmentPlanOverlay from './EquipmentPlanOverlay.jsx';
import EquipmentElevationControls,{useEquipmentElevationDraft} from './EquipmentElevationControls.jsx';
import {resolveObjectElevation} from './objectElevation.js';
import { EQUIPMENT_TYPES, constrainEquipmentPosition, createEquipment, editEquipment, equipmentDimensions, equipmentPortConnectionState, equipmentPorts, removeEquipment } from './equipmentModel.js';
import { baseboardElectricalPort } from './baseboardModel.js';
import SwitchControls, { LightStatus } from './SwitchControls';
import { planBounds } from './planGeometry';
import {MIN_ROUTE_Y_M} from './engineeringDatum.js';
import { addDevice, applyElectricalRouteSegmentRepair, autoRouteElectricalRoute, cableSpecLabel, CONDUCTOR_MATERIALS, lightingState, circuitFor, electricalRouteSegmentDiagnostics, insertRoutePoint, isElectricalRoute, moveRoutePoint, moveRouteSegment, connectionIssues, createElectricalRoute, DEVICE_TYPES, editDevice, editElectricalRoute, reconnectRoute, rebindElectricalRouteEndpoint, removeDevice, removeElectricalRoute, removeRoutePoint, setElectricalRouteMode, suggestElectricalRouteSegmentRepair, canFeedFrom, canReceiveFeed } from './electricalModel';
import { routeIssues, routeLength } from './workspaceModel';
import ElectricalCircuitPanel from './ElectricalCircuitPanel.jsx';
import {
  createElectricalCircuit,
  electricalCircuitForFloorHeatingZone,
  electricalCircuitForRoute,
} from './electricalCircuitModel.js';

import {
  ELECTRIC_HEATING_TYPES,
} from './floorHeating.js';

import ElectricalHeatingPanel from './ElectricalHeatingPanel.jsx';
import ElectricalHeatingOverlay from './ElectricalHeatingOverlay.jsx';

const fmt = n => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const ELECTRICAL_INSTALLATION_OPTIONS = ['', 'В стяжке пола', 'В конструкции пола', 'В штробе стены', 'В стеновой полости', 'За подвесным потолком', 'В монтажной полости', 'В коробе', 'В технической шахте', 'Открыто по поверхности'];
const identity = prefix => prefix + '-' + crypto.randomUUID();
function Field({ label, name, value, numeric = false, min = 0, max = 100,readOnly=false }) {
  return <label className="pe-field"><span>{label}</span><input name={name} aria-label={label} type={numeric ? 'number' : 'text'} defaultValue={value} min={min} max={max} step="any" maxLength={160} required={numeric} readOnly={readOnly}/></label>;
}
function DeviceForm({ device, project, apply, onMove,onEquipment }) {
  const linked = project.routes.filter(route => route.sourceId === device.id || route.destinationId === device.id);
  const cabinet=['panel','data-panel'].includes(device.type);
  return <>
    <form className="pe-form" onSubmit={event => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      apply(() => editDevice(project, device.id, { name: data.get('name'), point: ['x', 'y', 'z'].map(axis => Number(data.get(axis))), rotation: Number(data.get('rotation')) * Math.PI / 180,
        ...(cabinet?{massKg:data.get('massKg')===''?null:Number(data.get('massKg'))}:{}),
        ...(['socket', 'light'].includes(device.type) ? { load: { ratedPowerW: Number(data.get('ratedPowerW')), demandFactor: Number(data.get('demandFactor')) } } : {}) }));
    }}><h3>{device.equipmentId?'Порт оборудования':DEVICE_TYPES[device.type]} · {device.name}</h3>
      {device.equipmentId&&<p className="pe-hint">Это электрический вывод предмета, а не отдельная розетка в закупке. Его координаты и поворот меняются вместе с оборудованием.</p>}
      <Field label="Название прибора" name="name" value={device.name} />
      <div className="pe-fields-grid"><Field numeric label="Прибор X, м" name="x" value={device.point[0]} readOnly={!!device.equipmentId}/><Field numeric label="Прибор Z, м" name="z" value={device.point[2]} readOnly={!!device.equipmentId}/></div>
      <Field numeric label="Высота прибора, м" name="y" value={device.point[1]} min={device.equipmentId?MIN_ROUTE_Y_M:0} max={project.geometry.height} readOnly={!!device.equipmentId}/>
      <Field numeric label="Поворот прибора, °" name="rotation" value={device.equipmentId?device.rotation*180/Math.PI:Number((device.rotation * 180 / Math.PI).toFixed(2))} min={-360} max={360} readOnly={!!device.equipmentId}/>
      {cabinet&&<label className="pe-field"><span>Масса по паспорту, кг</span><input name="massKg" type="number" step="any" min="0.001" defaultValue={device.massKg??''}/></label>}
      {['socket', 'light'].includes(device.type) && <div className="pe-fields-grid"><Field numeric label="Установленная мощность, Вт" name="ratedPowerW" value={device.load?.ratedPowerW ?? 0} max={100000} /><Field numeric label="Коэффициент спроса, 0–1" name="demandFactor" value={device.load?.demandFactor ?? 1} max={1} /></div>}
      <button className="vw-button vw-button-primary" type="submit">Применить прибор</button>
      <button className="vw-button" type="button" data-testid={device.equipmentId?'edit-port-equipment':undefined} onClick={device.equipmentId?onEquipment:onMove}>{device.equipmentId?'Изменить оборудование':'Переместить на плане'}</button>
    </form>
    {device.type === 'switch' && <SwitchControls device={device} project={project} onApply={apply} />}
    {BOX_DEVICE_TYPES.includes(device.type)&&!device.equipmentId&&<DeviceBoxEditor project={project} device={device} onCommit={mountingBox=>apply(()=>editDevice(project,device.id,{mountingBox}))}/>}
    {device.type === 'light' && <LightStatus device={device} project={project} />}
    <p className="pe-hint">{linked.length ? 'Связанных линий: ' + linked.length : 'Прибор пока не подключён.'}</p>
    {linked.map(route => <div className="ee-connection" key={route.id}><strong>{route.name}</strong><span>{connectionIssues(route, project.devices).join(' ') || 'Концы совпадают с приборами.'}</span></div>)}
    <button className="pe-delete" onClick={() => apply(() => removeDevice(project, device.id))}><Trash2 size={14} />Удалить прибор</button>
  </>;
}
function RouteForm({ route, project, apply, onMovePoint, selectedSegment, onPreviewRepair, onFloorPreview }) {
  const issues = routeIssues(route, project.devices);
  const circuit = circuitFor(route, project);
  const electricalGroup =
    electricalCircuitForRoute(
      project,
      route
    );
  const disconnected = connectionIssues(route, project.devices);
  const segmentStart = selectedSegment === null ? null : route.points[selectedSegment];
  const segmentEnd = selectedSegment === null ? null : route.points[selectedSegment + 1];
  const horizontalSegment = segmentStart && segmentEnd && Math.abs(segmentStart[0] - segmentEnd[0]) >= Math.abs(segmentStart[2] - segmentEnd[2]);
  const segmentLength = segmentStart && segmentEnd ? Math.hypot(segmentEnd[0] - segmentStart[0], segmentEnd[2] - segmentStart[2]) : 0;
  const segmentDiagnostics = selectedSegment === null ? null : electricalRouteSegmentDiagnostics(project, route, selectedSegment);
  return <>
    <RouteReviewPanel project={project} route={route}/>
    <RouteInstallationPanel project={project} route={route} selectedSegment={selectedSegment} apply={apply} onFloorPreview={onFloorPreview} onEdit={patch=>editElectricalRoute(project,route.id,patch)}/>
    <p className="pe-hint">Проверка стен — геометрическая подсказка, не заключение о нарушении. Проходки и разрешённые штробы пока не учитываются. Автомаршрут требует проверки; отсутствие предупреждений не подтверждает пригодность монтажа.</p>
    <div className="ee-route-summary"><h3>{route.source || 'Начало'} → {route.destination || 'Конец'}</h3><strong>{fmt(routeLength(route))} м</strong><span>Геометрическая длина без запаса</span></div>
    <p className="pe-hint">
      {route.origin === 'user'
        ? electricalGroup
          ? 'Группа щита: ' + electricalGroup.name
          : circuit
            ? 'Питающий путь до щита есть, но электрическая группа ещё не оформлена.'
            : 'Нет питающего пути до щита. Подключите цепь к щиту.'
        : 'Стартовая трасса без привязки к приборам. Её можно изменить или удалить.'}
    </p>
    {route.origin === 'user' && <div className="ee-connection"><strong>{route.routeMode === 'auto' ? 'Автотрассировка включена' : 'Ручная геометрия'}</strong><span>{route.routeMode === 'auto' ? 'Маршрут перестраивается при перемещении прибора. Перенос внутренней точки автоматически зафиксирует геометрию.' : 'Прибор тянет только подключённый конец, внутренние точки сохраняются.'}</span><button className="vw-button" onClick={() => apply(() => autoRouteElectricalRoute(project, route.id))}>Автопроложить по плану</button>{route.routeMode === 'auto' && <button className="vw-button" onClick={() => apply(() => setElectricalRouteMode(project, route.id, 'manual'))}>Зафиксировать трассу</button>}</div>}
    {segmentStart && segmentEnd && <form className="pe-form" onSubmit={event => {
      event.preventDefault();
      const coordinate = Number(new FormData(event.currentTarget).get('segmentCoordinate'));
      const midpoint = { x: (segmentStart[0] + segmentEnd[0]) / 2, z: (segmentStart[2] + segmentEnd[2]) / 2 };
      apply(() => moveRouteSegment(project, route.id, selectedSegment, horizontalSegment ? { ...midpoint, z: coordinate } : { ...midpoint, x: coordinate }));
    }}><h3>Выбранный участок</h3><div className="ee-route-cable-summary"><span>Длина</span><strong>{fmt(segmentLength)} м</strong><small>{horizontalSegment ? 'Горизонтальный участок' : 'Вертикальный участок'}</small></div>{segmentDiagnostics?.wallDistance && <div className="ee-route-cable-summary"><span>До ближайшей стены</span><strong>{fmt(segmentDiagnostics.wallDistance.distance)} м</strong><small>{segmentDiagnostics.wallDistance.wallId}</small></div>}{segmentDiagnostics?.conflicts.length > 0 && <><div className="pe-error" role="status">Участок пересекает стену вне допустимого проёма: {segmentDiagnostics.conflicts.map(wall => wall.id).join(', ')}</div><button className="vw-button" type="button" onClick={() => onPreviewRepair(selectedSegment)}>Показать исправление</button></>}<Field numeric label={horizontalSegment ? 'Координата Z, м' : 'Координата X, м'} name="segmentCoordinate" value={horizontalSegment ? segmentStart[2] : segmentStart[0]} min={-100} max={100} /><button className="vw-button vw-button-primary" type="submit">Применить точное положение</button></form>}
    {disconnected.length > 0 && <div className="ee-stale" role="status"><strong>Нужно обновить соединение</strong>{disconnected.map(issue => <p key={issue}>{issue}</p>)}<button className="vw-button" onClick={() => apply(() => reconnectRoute(project, route.id))}>Привязать концы к приборам</button><p>Обновятся только крайние точки. Направление подхода и изгибы проверьте вручную.</p></div>}
    <form className="pe-form" onSubmit={event => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      apply(() => editElectricalRoute(project, route.id, { ...Object.fromEntries(['name', 'material', 'installation', 'protection', 'covering', 'hiddenWorkStatus', 'hiddenWorkAct'].map(key => [key, data.get(key)])), mountingDepthMm: Number(data.get('mountingDepthMm') || 0), ...(route.origin === 'user' ? {
        routingHeight: Number(data.get('routingHeight')),
        cableSpec: {
          conductorMaterial: data.get('conductorMaterial'),
          cores: Number(data.get('cores')),
          crossSectionMm2: Number(data.get('crossSectionMm2')),
          reservePercent: Number(data.get('reservePercent')),
        },
      } : {source:data.get('source'), destination:data.get('destination')}) }));
    }}>
      <Field label="Название линии" name="name" value={route.name} />
      <Field label="Марка кабеля / комментарий" name="material" value={route.material} />
      {route.origin === 'user' && <>
        <div className="ee-route-cable-summary"><span>Кабель</span><strong>{cableSpecLabel(route)}</strong><small>С запасом: {fmt(routeLength(route) * (1 + (route.cableSpec?.reservePercent || 0) / 100))} м</small></div>
        <div className="pe-fields-grid">
          <label className="pe-field"><span>Материал жил</span><select name="conductorMaterial" defaultValue={route.cableSpec?.conductorMaterial || 'copper'}>{Object.entries(CONDUCTOR_MATERIALS).map(([value,label]) => <option value={value} key={value}>{label}</option>)}</select></label>
          <Field numeric label="Количество жил" name="cores" value={route.cableSpec?.cores ?? 3} min={1} max={12} />
        </div>
        <div className="pe-fields-grid">
          <Field numeric label="Сечение жилы, мм²" name="crossSectionMm2" value={route.cableSpec?.crossSectionMm2 ?? 2.5} min={.25} max={300} />
          <Field numeric label="Монтажный запас, %" name="reservePercent" value={route.cableSpec?.reservePercent ?? 10} min={0} max={100} />
        </div>
      </>}
      {route.origin === 'user' ? <Field numeric label="Высота прокладки, м" name="routingHeight" value={route.routingHeight} min={MIN_ROUTE_Y_M} max={project.geometry.height} /> : <><Field label="Откуда" name="source" value={route.source} /><Field label="Куда" name="destination" value={route.destination} /></>}
      <label className="pe-field"><span>Монтажная среда</span><select name="installation" defaultValue={route.installation}>{route.installation && !ELECTRICAL_INSTALLATION_OPTIONS.includes(route.installation) && <option value={route.installation}>{route.installation}</option>}{ELECTRICAL_INSTALLATION_OPTIONS.map(value => <option key={value} value={value}>{value || 'Не выбрана'}</option>)}</select></label>
      <div className="pe-fields-grid"><Field label="Чем закрыта линия" name="covering" value={route.covering || ''} /><Field numeric label="Глубина от чистовой поверхности, мм" name="mountingDepthMm" value={route.mountingDepthMm ?? 0} min={0} max={2000} /></div>
      <label className="pe-field"><span>Акт скрытых работ</span><select name="hiddenWorkStatus" defaultValue={route.hiddenWorkStatus || 'planned'}><option value="not-required">Не требуется</option><option value="planned">Запланирован</option><option value="ready">Готов к освидетельствованию</option><option value="accepted">Принят / зафиксирован</option></select></label>
      <Field label="Номер / дата / ссылка на локальный акт" name="hiddenWorkAct" value={route.hiddenWorkAct || ''} />
      <Field label="Защитная оболочка / решение" name="protection" value={route.protection} />
      <button className="vw-button vw-button-primary" type="submit">Применить линию</button>
    </form>
    <div className="ee-checks"><strong>{issues.length ? 'Нужны данные или корректировка' : 'Данные заполнены'}</strong>{issues.map(issue => <p key={issue}>{issue}</p>)}<p>Нагрузки, защита, пересечения и соответствие нормам здесь не проверяются.</p></div>
    <button className="pe-delete" onClick={() => apply(() => removeElectricalRoute(project, route.id))}><Trash2 size={14} />Удалить линию</button>
    <div className="ee-points"><h3>Точки линии</h3><p className="pe-hint">Нажмите точку на плане, затем её новое место. Высота сохраняется. Концы связанной линии перемещаются через приборы.</p>
{route.points.map((point,index) => <div key={index}>
<button disabled={route.origin === 'user' && (index === 0 || index === route.points.length-1)} onClick={() => onMovePoint(index)}>Точка {index+1} · {fmt(point[1])} м ↗</button>
{index < route.points.length-1 && <button aria-label={'Добавить точку после ' + (index+1)} disabled={route.points.length >= 200} onClick={() => apply(() => editElectricalRoute(project,route.id,{points:[...route.points.slice(0,index+1),point.map((n,axis)=>(n+route.points[index+1][axis])/2),...route.points.slice(index+1)]}))}>＋</button>}
{index > 0 && index < route.points.length-1 && <button aria-label={'Удалить точку ' + (index+1)} onClick={() => apply(() => editElectricalRoute(project,route.id,{points:route.points.filter((_,i)=>i!==index)}))}>×</button>}
</div>)}</div>
  </>;
}
export default function ElectricalEditor({ plan, project, onChange, onClose, onSwitchEditor, initialSelection = null,guide,onSceneReady,closeLabel='В проект',levelContext,initialView }) {
  const [tool, setTool] = useState('select');
  const [placementPointer, setPlacementPointer] = useState(null);
  const [equipmentTypeChoice, setEquipmentTypeChoice] = useState('leak-controller');
  const [movingPoint, setMovingPoint] = useState(null);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [selectedSegment, setSelectedSegment] = useState(() => initialSelection?.type==='route'&&Number.isInteger(initialSelection.segmentIndex)&&initialSelection.segmentIndex>=0&&project.routes.find(r=>r.id===initialSelection.id)?.points[initialSelection.segmentIndex+1]?initialSelection.segmentIndex:null);
  const [repairPreview, setRepairPreview] = useState(null);
  const [selection, setSelection] = useState(initialSelection);
  const [sourceId, setSourceId] = useState(null);
  const [waypoints, setWaypoints] = useState([]);
  const [connectionPreview, setConnectionPreview] = useState(null);
  const connectionDrag = useRef(null);
  const endpointConnectionSnap = useRef(null);
  const connectionClickUntil = useRef(0);
  const [height, setHeight] = useState('0.2');
  const [previewNight, setPreviewNight] = useState(false);
  const [previewEnabled, setPreviewEnabled] = useState(false);
  const [embeddingTarget,setEmbeddingTarget]=useState(null);
  const [floorBindingPreview,setFloorBindingPreview]=useState(null);
  const [equipmentVisible, setEquipmentVisible] = useState(true);
  const [error, setError] = useState('');
  const [history, setHistory] = useState({ past: [], future: [] });
  const bounds = planBounds(plan);
  const svg = useRef(), dialog = useRef();
  const elementDrag = useElementDrag(svg);
  const viewport = usePlanViewport(svg, plan, project.routes, project.devices, [], initialView);
  const elevationDraft=useEquipmentElevationDraft(project,selection?.type==='equipment'?selection.id:null,operation=>apply(operation));
  const elevationScenePreview=elevationDraft.preview?{...elevationDraft.preview,project:{...elevationDraft.preview.project,routes:elevationDraft.preview.project.routes.filter(isElectricalRoute)}}:null;
  const devices = project.devices;
  const electricPortDevices = (project.equipment || []).flatMap(item => equipmentPorts(item)
    .filter(port => port.system === 'electric')
    .map(port => ({ id: 'equipment-port:' + item.id + ':' + port.id, type: 'socket',
      name: item.name + ' · ' + port.label, point: port.point,
      rotation: Number(item.rotation || 0) * Math.PI / 180,
      equipmentId: item.id, portId: port.id, virtualEquipmentPort: true })));
  const baseboardPortDevices = (project.baseboards || []).map(item => baseboardElectricalPort(project, item)).filter(Boolean);
  const deviceIds = new Set(devices.map(item => item.id));
  const connectionTargets = [...devices, ...electricPortDevices.filter(item => !deviceIds.has(item.id)), ...baseboardPortDevices.filter(item => !deviceIds.has(item.id))];
  const routes = project.routes.filter(isElectricalRoute);
  const circuits = project.electricalCircuits || [];
  const heatingZones = project.floorHeatingZones || [];

  const device =
    selection?.type === 'device'
      ? devices.find(
          item =>
            item.id ===
            selection.id
        )
      : null;

  const route =
    selection?.type === 'route'
      ? routes.find(
          item =>
            item.id ===
            selection.id
        )
      : null;

  const zone =
    selection?.type ===
      'floorHeatingZone'
      ? heatingZones.find(
          item =>
            item.id ===
            selection.id
        )
      : null;

  const zoneCircuit =
    zone
      ? electricalCircuitForFloorHeatingZone(
          project,
          zone
        )
      : null;
  const equipmentItem = selection?.type === 'equipment'
    ? (project.equipment || []).find(item => item.id === selection.id)
    : null;

  const selectedHeatingZone = zone || (
    device?.type === 'thermostat'
      ? heatingZones.find(item => item.controllerDeviceId === device.id)
      : route
        ? heatingZones.find(item => item.controllerDeviceId === route.destinationId)
        : null
  );

  const showHeatingPanel =
    Boolean(selectedHeatingZone);

  const electricalPreviewPlan = {
    ...plan,

    showFloorHeating: true,

    floorHeatingZones:
      heatingZones.filter(
        item =>
          ELECTRIC_HEATING_TYPES.has(
            item.type
          )
      ),
  };
  const source = devices.find(item => item.id === sourceId);

  const incomingFeed = deviceId =>
    project.routes.find(
      item =>
        item.origin === 'user' &&
        item.kind === 'cable' &&
        item.destinationId === deviceId
    );

  const wouldCreateFeedCycle = (
    sourceDeviceId,
    destinationDeviceId
  ) => {
    let currentId = sourceDeviceId;
    const seen = new Set();

    while (currentId) {
      if (
        currentId === destinationDeviceId
      ) {
        return true;
      }

      if (seen.has(currentId)) {
        return true;
      }

      seen.add(currentId);

      currentId =
        incomingFeed(
          currentId
        )?.sourceId;
    }

    return false;
  };

  const connectionIssue = (
    sourceDevice,
    destinationDevice
  ) => {
    if (!sourceDevice) {
      return 'Не выбрана начальная точка.';
    }

    if (!canFeedFrom(sourceDevice)) {
      return 'От этого прибора нельзя продолжить питающую линию.';
    }

    const sourceData = ['data-panel', 'data-socket'].includes(sourceDevice.type);
    const destinationData = destinationDevice?.type === 'data-socket';
    if (sourceData !== destinationData) {
      return 'Силовая линия и UTP относятся к разным системам.';
    }

    if (
      !destinationDevice ||
      !canReceiveFeed(
        destinationDevice
      )
    ) {
      return 'Этот прибор нельзя подключить как конец питающей линии.';
    }

    if (
      sourceDevice.id ===
      destinationDevice.id
    ) {
      return 'Нельзя соединить прибор сам с собой.';
    }

    if (
      incomingFeed(
        destinationDevice.id
      )
    ) {
      return 'У этого прибора уже есть входящая питающая линия.';
    }

    if (
      wouldCreateFeedCycle(
        sourceDevice.id,
        destinationDevice.id
      )
    ) {
      return 'Такое соединение замкнёт питающую цепь.';
    }

    return '';
  };

  const connectionCandidateAtClient = (
    event,
    sourceDevice
  ) => {
    const match =
      findNearestSvgTarget({
        svg:
          svg.current,

        event,

        targets:
          equipmentVisible ? connectionTargets : devices,

        getPoint:
          item => ({
            x:
              item.point[0],
            z:
              item.point[2],
          }),

        maxDistancePx:
          24,

        exclude:
          item =>
            item.id ===
            sourceDevice?.id,

        evaluate:
          item => {
            const issue =
              connectionIssue(
                sourceDevice,
                item
              );

            return interactionResult(
              issue
                ? INTERACTION_STATUS.INVALID
                : INTERACTION_STATUS.VALID,
              {
                label:
                  issue
                    ? 'НЕЛЬЗЯ'
                    : 'ПОДКЛЮЧИТЬ',

                reason:
                  issue,

                commitAllowed:
                  !issue,

                targetId:
                  item.id,

                target:
                  item,
              }
            );
          },
      });

    if (!match) {
      return null;
    }

    return {
      item:
        match.target,

      distance:
        match.distance,

      issue:
        match.feedback.reason,

      feedback:
        match.feedback,
    };
  };
  const snapshot = () => ({
    devices: project.devices,
    routes: project.routes,
    equipment: project.equipment || [],
    electricalCircuits:
      project.electricalCircuits || [],

    floorHeatingZones:
      project.floorHeatingZones || [],
  });
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.querySelector('button').focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  const cancel = () => {
    const drag = connectionDrag.current;

    if (
      drag &&
      svg.current?.hasPointerCapture?.(
        drag.pointerId
      )
    ) {
      svg.current.releasePointerCapture(
        drag.pointerId
      );
    }

    connectionDrag.current = null;
    setConnectionPreview(null);
    setMovingPoint(null);
    setSourceId(null);
    setWaypoints([]);
  };
  const apply = operation => {
    try {
      const next = operation();
      onChange({
        devices:
          next.devices ??
          project.devices,
        routes:
          next.routes ??
          project.routes,
        equipment:
          next.equipment ??
          project.equipment ??
          [],
        electricalCircuits:
          next.electricalCircuits ??
          project.electricalCircuits ??
          [],

        floorHeatingZones:
          next.floorHeatingZones ??
          project.floorHeatingZones ??
          [],
      });
      setHistory(current => ({ past: [...current.past, snapshot()].slice(-50), future: [] }));
      setError(''); return true;
    } catch (cause) { setError(cause.message); return false; }
  };
  const undo = () => {
    if (!history.past.length) return;
    onChange(history.past.at(-1));
    setHistory({ past: history.past.slice(0, -1), future: [snapshot(), ...history.future] });
    cancel(); setError('');
  };
  const redo = () => {
    if (!history.future.length) return;
    onChange(history.future[0]);
    setHistory({ past: [...history.past, snapshot()], future: history.future.slice(1) });
    cancel(); setError('');
  };
  const switchTool = next => { setTool(next); cancel(); setError(''); };
  const pointAt = event => {
    const point = svg.current.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
    const result = point.matrixTransform(svg.current.getScreenCTM().inverse());
    return { x: Math.round(result.x * 1000) / 1000, z: Math.round(result.y * 1000) / 1000 };
  };
  const placedPoint = (point, y, previous = null, type = previous?.type) => placeWallDevice(plan, point, y, previous, type);
  const createRouteWithCircuit = (
    sourceDevice,
    destinationDevice,
    points,
    routingHeight,
    routeId,
    baseProject = project
  ) => {
    let next =
      createElectricalRoute(
        baseProject,
        sourceDevice.id,
        destinationDevice.id,
        points,
        routingHeight,
        routeId
      );

    if (
      sourceDevice.type ===
      'panel'
    ) {
      const createdRoute =
        next.routes.find(
          item =>
            item.id ===
            routeId
        );

      next =
        createElectricalCircuit(
          next,
          {
            id:
              'circuit-' +
              routeId,

            rootRouteId:
              routeId,

            name:
              createdRoute?.name ||
              (
                'Группа ' +
                (
                  (
                    next
                      .electricalCircuits ||
                    []
                  ).length +
                  1
                )
              ),
          }
        );
    }

    return next;
  };

  const clickPlan = event => {
    if (
      performance.now() <
      connectionClickUntil.current
    ) {
      event.preventDefault();
      return;
    }
    const point = pointAt(event);
    if (tool === 'place-equipment') {
      const elevations = { 'water-manifold': .72, 'shutoff-cws': .72, 'shutoff-hws': .98, 'leak-controller': 1.25, 'leak-sensor': 0, 'radiator-wall': .12, 'radiator-floor': 0, 'convector-trench': 0 };
      const id = identity('equipment');
      if (apply(() => createEquipment(project, equipmentTypeChoice, resolveObjectElevation(project,[point.x,0,point.z],(elevations[equipmentTypeChoice]??0)*1000,'floor'), id))) {
        setSelection({ type: 'equipment', id });
        setTool('select');
      }
    } else if(tool==='copy'&&device){
      const copy={...device,id:identity('device'),name:(device.name.slice(0,140)+' · копия'),...(device.type==='light'?{point:[point.x,device.point[1],point.z]}:placedPoint(point,device.point[1],null,device.type)),...(device.type==='switch'?{targetIds:[],isOn:false}:{})};
      if(apply(()=>addDevice(project,copy))){setSelection({type:'device',id:copy.id});setTool('select');}
    } else if (Object.hasOwn(DEVICE_TYPES, tool)) {
      const nextId = identity('device');
      const next = { id: nextId, type: tool, name: DEVICE_TYPES[tool] + ' ' + (devices.filter(item => item.type === tool).length + 1), ...(tool === 'light' ? {point:[point.x,plan.height-.05,point.z],rotation:0} : placedPoint(point, ['panel','data-panel'].includes(tool) ? 1.5 : tool === 'junction' ? plan.height-.2 : tool === 'switch' ? .9 : tool === 'thermostat' ? 1.1 : .3,null,tool)) };
      if (apply(() => addDevice(project, next))) { setSelection({ type: 'device', id: nextId }); setTool('select'); }
    } else if (tool === 'move-point' && route && movingPoint !== null) {
      if (apply(() => moveRoutePoint(project, route.id, movingPoint, point))) { setTool('select'); setMovingPoint(null); }
    } else if (tool === 'move' && device) {
      if (apply(() => editDevice(project, device.id, placedPoint(point, device.point[1], device)))) setTool('select');
    } else if (tool === 'route') {
      if (!source) { setError('Сначала выберите щит, коробку, розетку или выключатель.'); return; }
      if (waypoints.length >= 194) { setError('Достигнут предел точек линии.'); return; }
      setWaypoints(current => [...current, point]); setError('');
    } else setSelection(null);
  };
  const clickDevice = (event, item) => {
    event.stopPropagation();

    if (
      performance.now() <
      connectionClickUntil.current
    ) {
      event.preventDefault();
      return;
    }

    if (tool === 'route') {
      if (!source) {
        if (!canFeedFrom(item)) {
          setError(
            'Начните линию со щита, коробки, розетки или выключателя.'
          );
          return;
        }

        setSourceId(item.id);
        setWaypoints([]);
        setError('');
        return;
      }

      const issue =
        connectionIssue(
          source,
          item
        );

      if (issue) {
        setError(issue);
        return;
      }

      const nextId =
        identity(
          'user-route'
        );

      if (height.trim() === '') {
        setError(
          'Укажите высоту трассы.'
        );
        return;
      }

      if (
        apply(
          () =>
            createRouteWithCircuit(
              source,
              item,
              waypoints,
              Number(height),
              nextId
            )
        )
      ) {
        setSelection({
          type: 'route',
          id: nextId,
        });

        setWaypoints([]);

        if (canFeedFrom(item)) {
          setSourceId(item.id);
          setTool('route');
        } else {
          setSourceId(null);
          setTool('select');
        }
      }

      return;
    }

    setSelection({
      type: 'device',
      id: item.id,
    });

    setTool('select');
    setError('');
  };

  const beginConnectionDrag = (
    event,
    item
  ) => {
    if (
      tool !== 'route' ||
      event.button !== 0
    ) {
      return false;
    }

    event.preventDefault();
    event.stopPropagation();

    if (!canFeedFrom(item)) {
      setError(
        'От этой точки нельзя продолжить питающую линию.'
      );
      return true;
    }

    const routingHeight =
      Number(height);

    if (
      height.trim() === '' ||
      !Number.isFinite(
        routingHeight
      ) ||
      routingHeight < MIN_ROUTE_Y_M ||
      routingHeight > plan.height
    ) {
      setError(
        'Проверьте высоту трассы.'
      );
      return true;
    }

    connectionDrag.current = {
      pointerId:
        event.pointerId,
      sourceId:
        item.id,
    };

    setSourceId(item.id);
    setWaypoints([]);

    setConnectionPreview({
      sourceId:
        item.id,
      x:
        item.point[0],
      z:
        item.point[2],
      targetId:
        null,
      valid:
        false,
      issue:
        '',
    });

    setError('');

    svg.current?.setPointerCapture?.(
      event.pointerId
    );

    return true;
  };

  const moveConnectionDrag =
    event => {
      const drag =
        connectionDrag.current;

      if (
        !drag ||
        drag.pointerId !==
          event.pointerId
      ) {
        return false;
      }

      event.preventDefault();
      event.stopPropagation();

      const sourceDevice =
        devices.find(
          item =>
            item.id ===
            drag.sourceId
        );

      if (!sourceDevice) {
        cancel();
        return true;
      }

      const pointer =
        pointAt(event);

      const candidate =
        connectionCandidateAtClient(
          event,
          sourceDevice
        );

      setConnectionPreview({
        sourceId:
          sourceDevice.id,

        x:
          candidate
            ? candidate.item.point[0]
            : pointer.x,

        z:
          candidate
            ? candidate.item.point[2]
            : pointer.z,

        targetId:
          candidate?.item.id ??
          null,

        valid:
          Boolean(
            candidate &&
            !candidate.issue
          ),

        issue:
          candidate?.issue ??
          '',
      });

      return true;
    };

  const finishConnectionDrag =
    event => {
      const drag =
        connectionDrag.current;

      if (
        !drag ||
        drag.pointerId !==
          event.pointerId
      ) {
        return false;
      }

      event.preventDefault();
      event.stopPropagation();

      const sourceDevice =
        devices.find(
          item =>
            item.id ===
            drag.sourceId
        );

      const candidate =
        sourceDevice
          ? connectionCandidateAtClient(
              event,
              sourceDevice
            )
          : null;

      connectionDrag.current =
        null;

      setConnectionPreview(null);

      connectionClickUntil.current =
        performance.now() + 250;

      if (
        svg.current?.hasPointerCapture?.(
          event.pointerId
        )
      ) {
        svg.current.releasePointerCapture(
          event.pointerId
        );
      }

      if (!candidate) {
        setSourceId(null);
        setWaypoints([]);
        setError('');
        return true;
      }

      if (candidate.issue) {
        setSourceId(
          sourceDevice?.id ??
          null
        );

        setError(
          candidate.issue
        );

        return true;
      }

      const target =
        candidate.item;

      const nextId =
        identity(
          'user-route'
        );

      if (
        apply(
          () => {
            const baseProject = (target.virtualEquipmentPort || target.virtualBaseboardPort) && !project.devices.some(item => item.id === target.id)
              ? addDevice(project, target)
              : project;
            return createRouteWithCircuit(
              sourceDevice,
              target,
              [],
              Number(height),
              nextId,
              baseProject
            );
          }
        )
      ) {
        setSelection({
          type: 'route',
          id: nextId,
        });

        setWaypoints([]);

        if (
          canFeedFrom(target)
        ) {
          setSourceId(
            target.id
          );
          setTool('route');
        } else {
          setSourceId(null);
          setTool('select');
        }
      }

      return true;
    };

  const beginRoutePointDrag = (event, point, index) => {
    if (tool !== 'select' || !route) return;
    const endpoint = index === 0 || index === route.points.length - 1;
    if (!endpoint) {
      elementDrag.start(event, { x: point[0], z: point[2] }, next => {
        apply(() => moveRoutePoint(project, route.id, index, next));
        setMovingPoint(null); setTool('select');
      });
      return;
    }
    const currentDeviceId = index === 0 ? route.sourceId : route.destinationId;
    elementDrag.start(event, { x: point[0], z: point[2] }, () => {
      const snap = endpointConnectionSnap.current;
      endpointConnectionSnap.current = null;
      if (!snap) { setError('Подведите конец линии к прибору или совместимому порту.'); return; }
      if (!snap.valid) { setError(snap.issue || 'К этому объекту подключиться нельзя.'); return; }
      if (apply(() => {
        const base = (snap.target.virtualEquipmentPort || snap.target.virtualBaseboardPort) && !project.devices.some(item => item.id === snap.target.id)
          ? addDevice(project, snap.target)
          : project;
        return rebindElectricalRouteEndpoint(base, route.id, index, snap.target.id);
      })) setSelection({ type: 'route', id: route.id });
    }, { transform: candidate => {
      const nearest = connectionTargets
        .filter(item => item.id !== currentDeviceId)
        .map(target => ({ target, distance: Math.hypot(target.point[0] - candidate.x, target.point[2] - candidate.z) }))
        .sort((a, b) => a.distance - b.distance)[0];
      if (!nearest || nearest.distance > .34) {
        endpointConnectionSnap.current = null;
        return { point: candidate };
      }
      let valid = true, issue = '';
      try {
        const base = (nearest.target.virtualEquipmentPort || nearest.target.virtualBaseboardPort) && !project.devices.some(item => item.id === nearest.target.id)
          ? addDevice(project, nearest.target)
          : project;
        rebindElectricalRouteEndpoint(base, route.id, index, nearest.target.id);
      } catch (cause) { valid = false; issue = cause.message; }
      endpointConnectionSnap.current = { ...nearest, valid, issue };
      return {
        point: valid ? { x: nearest.target.point[0], z: nearest.target.point[2] } : candidate,
        snap: { target: { x: nearest.target.point[0], z: nearest.target.point[2] }, feedback: interactionResult(valid ? INTERACTION_STATUS.VALID : INTERACTION_STATUS.INVALID, { reason: issue }) },
      };
    }});
  };

  const keyDown = event => {
    if(event.key==='Escape'&&elevationDraft.preview){event.stopPropagation();event.preventDefault();elevationDraft.cancel();return;}
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (sourceId || tool === 'route' || tool === 'copy' || tool === 'move' || tool === 'move-point' || tool === 'place-equipment') { cancel(); setTool('select'); } else onClose(); }
    const editing =
      isEditingTarget(
        event.target
      );

    if (
      !editing &&
      isDeleteKey(event) &&
      selection
    ) {
      event.preventDefault();
      event.stopPropagation();

      elementDrag.cancel();

      let deleted = false;

      if (
        selection.type ===
        'device'
      ) {
        deleted = apply(
          () =>
            removeDevice(
              project,
              selection.id
            )
        );
      } else if (selection.type === 'equipment') {
        deleted = apply(() => removeEquipment(project, selection.id));
      } else if (selection.type === 'route' && selectedPoint !== null) {
        deleted = apply(() => removeRoutePoint(project, selection.id, selectedPoint));
        if (deleted) setSelectedPoint(null);
      } else if (
        selection.type ===
        'route'
      ) {
        deleted = apply(
          () =>
            removeElectricalRoute(
              project,
              selection.id
            )
        );
      }

      if (deleted) {
        setSelection(null);
        setMovingPoint(null);
        setTool('select');
      }

      return;
    }

    if (!editing && (isUndoShortcut(event) || isRedoShortcut(event))) { event.preventDefault(); if (isRedoShortcut(event)) redo(); else undo(); }
    if (event.key === 'Tab') {
      const targets = [...dialog.current.querySelectorAll('button:not(:disabled),input,select')].filter(node => node.getClientRects().length);
      if (event.shiftKey && document.activeElement === targets[0]) { event.preventDefault(); targets.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === targets.at(-1)) { event.preventDefault(); targets[0].focus(); }
    }
  };
  return <section className="pe-dialog ee-dialog" role="dialog" aria-modal="true" aria-labelledby="ee-title" ref={dialog} onKeyDown={keyDown}>
    <header className="pe-header"><div><span>4SOLUTIONS VISION · ЕДИНОЕ ПРОСТРАНСТВО</span><h2 id="ee-title">Инженерия проекта</h2>{levelContext&&<span className="pe-level-context">{levelContext}</span>}</div><nav className="pe-engineering-tabs" aria-label="Раздел инженерии"><button className="active" aria-pressed="true">ЭОМ и СКС</button><button onClick={()=>onSwitchEditor()}>Вода, ОВ и отопление</button></nav><button className="vw-button" onClick={onClose}><ArrowLeft size={15} />{closeLabel}</button></header>
    <div className="pe-toolbar"><div className="pe-tools">
      <button data-electric-tool="select" className={tool === 'select' ? 'active' : ''} onClick={() => switchTool('select')}><MousePointer2 size={15}/>Выбор</button>
      <label className="ee-height">Добавить<select aria-label="Инструмент инженерии" value={['panel','socket','route','junction','light','switch','thermostat','data-panel','data-socket','place-equipment'].includes(tool) ? tool : ''} onChange={event => { if(event.target.value) switchTool(event.target.value); }}><option value="">Выберите инструмент</option>{[['panel','Щит'],['socket','Розетка'],['route','Линия'],['junction','Коробка'],['light','Светильник'],['switch','Выключатель'],['thermostat','Терморегулятор'],['data-panel','СКС шкаф'],['data-socket','RJ-45'],['place-equipment','Оборудование']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <button aria-label="Отменить электрику" disabled={!history.past.length} onClick={undo}><Undo2 size={16} /></button><button aria-label="Повторить электрику" disabled={!history.future.length} onClick={redo}><Redo2 size={16} /></button>
    </div>{tool === 'place-equipment' && <label className="ee-height">Тип оборудования<select value={equipmentTypeChoice} onChange={event => setEquipmentTypeChoice(event.target.value)}>{Object.entries(EQUIPMENT_TYPES).map(([id, spec]) => <option key={id} value={id}>{spec.label}</option>)}</select></label>}<label className="pe-ortho"><input type="checkbox" checked={equipmentVisible} onChange={event => setEquipmentVisible(event.target.checked)} />Техника и электропины</label><label className="ee-height" title="От общего нуля проекта; отрицательная отметка не подтверждает заложение в полу">Отметка новой трассы, м<input aria-label="Высота новой трассы, м" type="number" step="any" min={MIN_ROUTE_Y_M} max={plan.height} value={height} onChange={event => setHeight(event.target.value)} /></label></div>
    <div className="pe-body"><div className="pe-drawing"><div className="pe-drawing-heading"><span>{tool === 'place-equipment' ? 'Выберите тип, затем отдельно нажмите место внутри помещения. Выбор в списке сам ничего не размещает.' : Object.hasOwn(DEVICE_TYPES, tool) ? 'Нажмите на плане. Рядом со стеной прибор привяжется к её поверхности.' : tool === 'copy' ? 'Нажмите место для копии. Подключения и назначения выключателя не копируются.' : tool === 'route' ? source ? 'Протяните линию к прибору или добавьте промежуточные точки пути.' : 'Зажмите щит, коробку, розетку или выключатель и протяните линию к следующему прибору' : tool === 'move' ? 'Нажмите новое положение прибора' : tool === 'move-point' ? 'Нажмите новое положение точки трассы' : 'Приборы и точки выбранной линии можно перетаскивать'}</span><PlanNavigation viewport={viewport} label="электрический план" /></div>
      {source && <div className="ee-draft"><strong>{source.name}</strong><span>Точек пути: {waypoints.length}</span><button onClick={() => waypoints.length ? setWaypoints(points => points.slice(0, -1)) : cancel()}>Назад точку</button><button onClick={cancel}>Отменить линию</button></div>}
      <svg
        className="pe-svg ee-svg"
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
          if (['panel','socket','junction','switch','thermostat','data-panel','data-socket'].includes(tool)) setPlacementPointer(pointAt(event));
          if (
            !moveConnectionDrag(
              event
            )
          ) {
            elementDrag.handlers
              .onPointerMove(
                event
              );
          }
        }}

        onPointerUp={event => {
          if (
            !finishConnectionDrag(
              event
            )
          ) {
            elementDrag.handlers
              .onPointerUp(
                event
              );
          }
        }}

        onPointerCancel={event => {
          if (
            connectionDrag.current
              ?.pointerId ===
            event.pointerId
          ) {
            connectionDrag.current =
              null;

            setConnectionPreview(
              null
            );

            setSourceId(null);
            setWaypoints([]);
          } else {
            elementDrag.handlers
              .onPointerCancel(
                event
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

          if (
            connectionDrag.current
              ?.pointerId ===
            event.pointerId
          ) {
            connectionDrag.current =
              null;

            setConnectionPreview(
              null
            );
          }
        }}

        aria-label="План электрических линий"
        onClick={clickPlan}
      >
        <defs><pattern id="ee-grid" width=".5" height=".5" patternUnits="userSpaceOnUse"><path d="M .5 0 L 0 0 0 .5" fill="none" stroke="#c4d2d7" strokeWidth=".008" /></pattern></defs>
        <rect {...viewport.gridProps} fill="url(#ee-grid)" />< DrawingUnderlay value={plan.underlay} /><rect width={bounds.width} height={bounds.depth} fill="#dae5e8" opacity=".35" pointerEvents="none" />
        <g pointerEvents="none">{plan.walls.map(wall => <line key={wall.id} x1={wall.x1} y1={wall.z1} x2={wall.x2} y2={wall.z2} stroke="#879ca5" strokeWidth={wall.thickness} />)}{plan.openings.map(opening => {
          const wall = plan.walls.find(item => item.id === opening.wallId); const length = Math.hypot(wall.x2-wall.x1, wall.z2-wall.z1);
          const dx = (wall.x2-wall.x1)/length, dz = (wall.z2-wall.z1)/length;
          return <line key={opening.id} x1={wall.x1+dx*opening.position} y1={wall.z1+dz*opening.position} x2={wall.x1+dx*(opening.position+opening.width)} y2={wall.z1+dz*(opening.position+opening.width)} stroke="#edf3f4" strokeWidth={wall.thickness+.025} />;
        })}</g>
        {equipmentVisible && <EquipmentPlanOverlay
          equipment={project.equipment || []}
          routes={project.routes || []}
          selection={selection}
          systems={['electric']}
          labelPorts
          interactive={tool === 'select'}
          onSelect={item => { cancel(); setSelection({ type: 'equipment', id: item.id }); setTool('select'); }}
          onPointerDown={(event, item) => {
            if (tool !== 'select') return;
            elementDrag.start(event, { x: item.position[0], z: item.position[2] }, point => {
              if (apply(() => editEquipment(project, item.id, { position: [point.x, item.position[1], point.z] }))) {
                setSelection({ type: 'equipment', id: item.id });
              }
            }, { transform: point => {
              const constrained = constrainEquipmentPosition(project, item, [point.x, item.position[1], point.z]);
              return { point: { x: constrained[0], z: constrained[2] } };
            }});
          }}
        />}
        <ElectricalHeatingOverlay
          rooms={plan.floorSurfaces || []}
          zones={heatingZones}
          selection={selection}
          onSelect={id => {
            setSelection({
              type:
                'floorHeatingZone',
              id,
            });

            setTool('select');
            setError('');
          }}
        />

        {equipmentVisible && baseboardPortDevices.filter(item => !deviceIds.has(item.id)).map(item => <g key={item.id} transform={`translate(${item.point[0]} ${item.point[2]})`} className="ee-device-marker" data-baseboard-port={item.baseboardId} onPointerDown={event => { if (tool === 'route') beginConnectionDrag(event, item); }} onClick={event => { event.stopPropagation(); if (tool !== 'route') setError(`${item.name}: ${fmt(item.load.ratedPowerW)} Вт. Выберите «Линия» и подключите точку к питающей цепи.`); }}><circle r=".14" fill="#f2cf77" stroke="#725a25" strokeWidth=".035"/><path d="M -.055 0 L .055 0 M 0 -.055 L 0 .055" stroke="#473814" strokeWidth=".025" pointerEvents="none"/><text x=".2" y="-.12" className="pe-dimension" pointerEvents="none">LED · {fmt(item.load.ratedPowerW)} Вт</text><title>{item.name}</title></g>)}

        {routes.map(item => {
          const stale =
            connectionIssues(
              item,
              devices
            ).length > 0;

          const inSelectedHeatingCircuit =
            Boolean(
              zoneCircuit &&
              electricalCircuitForRoute(
                project,
                item
              )?.id ===
                zoneCircuit.id
            );

          return <g key={item.id} data-electric-route={item.id} onClick={event => { if (tool !== 'select') return; event.stopPropagation(); setSelection({ type: 'route', id: item.id }); setTool('select'); setError(''); }}>
            <polyline points={item.points.map(point => point[0] + ',' + point[2]).join(' ')} fill="none" stroke={
              stale
                ? '#c46b45'
                : route?.id === item.id ||
                    inSelectedHeatingCircuit
                  ? '#bc842a'
                  : '#4b879a'
            }
            strokeWidth={
              route?.id === item.id ||
              inSelectedHeatingCircuit
                ? '.065'
                : '.045'
            } strokeDasharray={stale ? '.12 .07' : undefined} />
            <polyline points={item.points.map(point => point[0] + ',' + point[2]).join(' ')} fill="none" stroke="transparent" strokeWidth=".2" />
          </g>;
        })}
        {route && tool === 'select' && route.points.slice(1, -2).map((point, offset) => {
          const segmentIndex = offset + 1;
          const next = route.points[segmentIndex + 1];
          if (!next || (Math.abs(point[0] - next[0]) > .001 && Math.abs(point[2] - next[2]) > .001)) return null;
          const midpoint = { x: (point[0] + next[0]) / 2, z: (point[2] + next[2]) / 2 };
          const diagnostics = electricalRouteSegmentDiagnostics(project, route, segmentIndex);
          const selected = selectedSegment === segmentIndex;
          return <g key={'segment-' + segmentIndex}><line pointerEvents="none" x1={point[0]} y1={point[2]} x2={next[0]} y2={next[2]} stroke={diagnostics.conflicts.length ? '#c94f4f' : selected ? '#d7a84b' : 'transparent'} strokeWidth={diagnostics.conflicts.length || selected ? '.08' : '0'} strokeDasharray={diagnostics.conflicts.length ? '.12 .06' : undefined} /><line data-route-segment={segmentIndex} x1={point[0]} y1={point[2]} x2={next[0]} y2={next[2]} stroke="transparent" strokeWidth=".16" style={{ cursor: Math.abs(point[0] - next[0]) >= Math.abs(point[2] - next[2]) ? 'ns-resize' : 'ew-resize' }} onDoubleClick={event => { event.stopPropagation(); const target = pointAt(event); if (apply(() => insertRoutePoint(project, route.id, segmentIndex, target))) { setSelectedPoint(segmentIndex + 1); setSelectedSegment(null); } }} onPointerDown={event => { setSelectedSegment(segmentIndex); setSelectedPoint(null); elementDrag.start(event, midpoint, target => {
            if (apply(() => moveRouteSegment(project, route.id, segmentIndex, target))) setSelection({ type: 'route', id: route.id });
          }); }} />{selectedSegment === segmentIndex && <text pointerEvents="none" x={midpoint.x} y={midpoint.z - .1} textAnchor="middle" className="pe-dimension">{fmt(Math.hypot(next[0] - point[0], next[2] - point[2]))} м</text>}</g>;
        })}
        {route && ['select', 'move-point'].includes(tool) && route.points.map((point,index) => <circle key={index} data-route-point={index} onPointerDown={event => beginRoutePointDrag(event, point, index)} cx={point[0]} cy={point[2]} r=".075" fill={movingPoint === index || selectedPoint === index ? '#bf5e37' : '#fff7df'} stroke="#936f36" strokeWidth=".025" onClick={event => {
          if (tool === 'move-point') return;
          event.stopPropagation();
          if (index === 0 || index === route.points.length - 1) { setError('Перетащите конец линии к совместимому прибору или порту.'); return; }
          setSelectedPoint(index); setError('Точка выбрана: перетащите её или нажмите Delete для удаления.');
        }} />)}
        {source && <polyline pointerEvents="none" points={[[source.point[0],source.point[2]], ...waypoints.map(point=>[point.x,point.z])].map(point=>point.join(',')).join(' ')} fill="none" stroke="#bc842a" strokeWidth=".045" strokeDasharray=".1 .06" />}
        {repairPreview && <polyline pointerEvents="none" points={repairPreview.points.map(point => point[0] + ',' + point[2]).join(' ')} fill="none" stroke="#4aa77b" strokeWidth=".07" strokeDasharray=".14 .07" />}
        {connectionPreview && (() => {
          const previewSource =
            connectionTargets.find(
              item =>
                item.id ===
                connectionPreview.sourceId
            );

          const previewTarget =
            devices.find(
              item =>
                item.id ===
                connectionPreview.targetId
            );

          if (!previewSource) {
            return null;
          }

          const feedback =
            previewTarget
              ? interactionResult(
                  connectionPreview.valid
                    ? INTERACTION_STATUS.VALID
                    : INTERACTION_STATUS.INVALID,
                  {
                    label:
                      connectionPreview.valid
                        ? 'ПОДКЛЮЧИТЬ'
                        : 'НЕЛЬЗЯ',

                    reason:
                      connectionPreview.issue ||
                      '',

                    commitAllowed:
                      connectionPreview.valid,

                    targetId:
                      previewTarget.id,

                    target:
                      previewTarget,
                  }
                )
              : interactionResult(
                  INTERACTION_STATUS.HOVER,
                  {
                    label:
                      'ВЕДИТЕ К ТОЧКЕ',

                    commitAllowed:
                      false,
                  }
                );

          return (
            <InteractionFeedback
              source={{
                x:
                  previewSource.point[0],

                z:
                  previewSource.point[2],
              }}

              end={{
                x:
                  connectionPreview.x,

                z:
                  connectionPreview.z,
              }}

              target={
                previewTarget
                  ? {
                      x:
                        previewTarget.point[0],

                      z:
                        previewTarget.point[2],
                    }
                  : null
              }

              feedback={
                feedback
              }

              sourceRadius={
                0.16
              }

              targetRadius={
                0.19
              }

              showGuide

              showLabel={
                Boolean(
                  previewTarget
                )
              }
            />
          );
        })()}

        {devices.map(item =>
          <g
            key={item.id}
            data-electric-device={item.id}

            onPointerDown={event => {
              if (
                tool === 'route'
              ) {
                beginConnectionDrag(
                  event,
                  item
                );
                return;
              }

              if (
                tool === 'select'
              ) {
                elementDrag.start(
                  event,
                  {
                    x:
                      item.point[0],
                    z:
                      item.point[2],
                  },
                  p => {
                    const patch =
                      item.type ===
                      'light'
                        ? {
                            point: [
                              p.x,
                              item.point[1],
                              p.z,
                            ],
                          }
                        : placedPoint(
                            p,
                            item.point[1], item
                          );

                    if (
                      apply(
                        () =>
                          editDevice(
                            project,
                            item.id,
                            patch
                          )
                      )
                    ) {
                      setSelection({
                        type: 'device',
                        id: item.id,
                      });
                    }
                  },
                  { transform: point => {
                    const patch = item.type === 'light' ? {point:[point.x,item.point[1],point.z]} : placedPoint(point,item.point[1],item);
                    return {point:{x:patch.point[0],z:patch.point[2]}};
                  }}
                );
              }
            }}

            data-light-on={
              item.type === 'light'
                ? String(
                    lightingState(
                      project,
                      item.id
                    ).on
                  )
                : undefined
            }

            transform={
              'translate(' +
              item.point[0] +
              ' ' +
              item.point[2] +
              ')'
            }

            onClick={event =>
              clickDevice(
                event,
                item
              )
            }

            className="ee-device-marker"
          >
          {['panel','junction','switch','thermostat','data-panel'].includes(item.type) ? <rect x="-.15" y="-.15" width=".3" height=".3" rx=".035" fill={device?.id === item.id || zone?.controllerDeviceId === item.id ? '#f0cc87' : item.type === 'data-panel' ? '#527a49' : '#2c6475'} stroke="#f4f7f7" strokeWidth=".025" /> : <circle r=".12" fill={item.type === 'light' && lightingState(project,item.id).on ? '#ffd65d' : device?.id === item.id || zone?.controllerDeviceId === item.id ? '#f0cc87' : item.type === 'data-socket' ? '#bfe0b5' : '#dbe9ed'} stroke={item.type === 'data-socket' ? '#527a49' : '#2c6475'} strokeWidth=".035" />}
          {item.type === 'data-socket' && <text x="0" y=".035" textAnchor="middle" fontSize=".075" fontWeight="700" fill="#315b37" pointerEvents="none">RJ</text>}
          {item.type === 'data-panel' && <text x="0" y=".04" textAnchor="middle" fontSize=".085" fontWeight="700" fill="#fff" pointerEvents="none">СКС</text>}
          {item.type === 'switch' && <path d={item.isOn ? 'M -.07 .08 L .07 -.08' : 'M -.07 0 L .07 0'} stroke="#fff" strokeWidth=".04" pointerEvents="none" />}
          {item.type === 'socket' && <><circle cx="-.04" cy="0" r=".02" fill="#2c6475" /><circle cx=".04" cy="0" r=".02" fill="#2c6475" /></>}
          {item.type === 'light' && <path d="M -.08 -.08 L .08 .08 M -.08 .08 L .08 -.08" stroke="#b38232" strokeWidth=".025" pointerEvents="none" />}
          {item.type === 'junction' && <path d="M -.07 0 L .07 0 M 0 -.07 L 0 .07" stroke="#fff" strokeWidth=".025" pointerEvents="none" />}
          {item.type === 'thermostat' && <text x="0" y=".045" textAnchor="middle" fontSize=".105" fontWeight="700" fill="#fff" pointerEvents="none">T°</text>}
          <title>{item.name} · {fmt(item.point[1])} м</title>
          {(device?.id === item.id ||
            route?.sourceId === item.id ||
            route?.destinationId === item.id ||
            sourceId === item.id ||
            zone?.controllerDeviceId === item.id) &&
            <text x=".21" y="-.13" className="pe-dimension" pointerEvents="none">{item.name} · {fmt(item.point[1])} м</text>}
        </g>)}
        {placementPointer && ['panel','socket','junction','switch','thermostat','data-panel','data-socket'].includes(tool) && (() => {
          const height = ['panel','data-panel'].includes(tool) ? 1.5 : tool==='junction' ? plan.height-.2 : tool==='switch' ? .9 : tool==='thermostat' ? 1.1 : .3;
          const preview = placedPoint(placementPointer,height);
          return <g pointerEvents="none" data-testid="device-placement-preview" transform={`translate(${preview.point[0]} ${preview.point[2]})`}>
            <circle r=".16" fill="none" stroke="#27836b" strokeWidth=".025" strokeDasharray=".04 .025"/>
            <line x2={Math.sin(preview.rotation)*.28} y2={Math.cos(preview.rotation)*.28} stroke="#27836b" strokeWidth=".025"/>
          </g>;
        })()}
        <DragPreview value={elementDrag.preview} />
      </svg><footer>{devices.length} приборов · {routes.length} линий · {circuits.length} групп · {heatingZones.filter(item => ELECTRIC_HEATING_TYPES.has(item.type)).length} зон ТП · {fmt(routes.reduce((sum,item)=>sum+routeLength(item),0))} м<span>Пунктир — требуется обновить соединение</span></footer>
    </div><aside className="pe-properties">
      <div className="pe-preview">{previewEnabled && <WorkspaceScene onSceneReady={onSceneReady} floorBindingPreview={floorBindingPreview} embeddingControlsTarget={embeddingTarget} equipmentPreview={elevationScenePreview} editProject={project} plan={electricalPreviewPlan} routes={routes} devices={devices} equipment={project.equipment || []} equipmentPortsVisible visibleSystems={{ electric: true, data: true }} wallsVisible xray flow={false} selection={selection} onSelect={setSelection} view="orbit" reset={0} location="apartment" hour={previewNight ? 22 : 16} isolated />}<button className="ee-preview-night" aria-pressed={previewEnabled} onClick={() => setPreviewEnabled(value => !value)}>{previewEnabled ? 'Скрыть 3D' : 'Показать 3D'}</button>{previewEnabled && <button className="vw-button" onClick={() => setPreviewNight(value=>!value)}>{previewNight ? 'Дневной просмотр' : 'Ночной просмотр'}</button>}<span>{elevationDraft.preview?'Предпросмотр высоты · не сохранено':'3D по запросу · без анимации потоков'}</span></div>
      <div className="pe-property-scroll">
        <div ref={setEmbeddingTarget} data-testid="electrical-embedding-controls"/>
        {error && <div className="pe-error" role="alert">{error}<button aria-label="Закрыть ошибку электрики" onClick={() => setError('')}><X size={14} /></button></div>}
        <CabinetControls project={project} device={device} apply={apply} onSelectRoute={id=>{setSelection({type:'route',id});switchTool('select');}}/>
        {device&&!device.equipmentId&&<button className="vw-button" data-testid="copy-device" onClick={()=>{setTool('copy');cancel();setError('');}}>Копировать прибор на план</button>}
        {equipmentItem ? <section className="se-equipment-properties">
          <span className="pe-eyebrow">ОБОРУДОВАНИЕ · ОБЩАЯ МОДЕЛЬ</span><h3>{equipmentItem.name}</h3>
          <EquipmentElevationControls key={equipmentItem.id} project={project} item={elevationDraft.preview?.item||equipmentItem} onPreview={patch=>{elevationDraft.stage(patch);setPreviewEnabled(true);}} preview={elevationDraft.preview} onConfirm={elevationDraft.confirm} onCancel={elevationDraft.cancel}/>
          <p className="pe-hint">Перетащите объект на плане. Его порты и подключённые концы трасс переместятся вместе с ним во всех разделах.</p>
          <form className="pe-form" key={JSON.stringify(equipmentItem)} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); apply(() => editEquipment(project, equipmentItem.id, { name: String(data.get('name')), manufacturer: String(data.get('manufacturer')), model: String(data.get('model')), article: String(data.get('article')), rotation: Number(data.get('rotation')), position: [equipmentItem.position[0], Number(data.get('elevation')), equipmentItem.position[2]], size: ['width','height','depth'].map(key => Number(data.get(key))) })); }}>
            <Field name="name" label="Название в проекте" value={equipmentItem.name}/><div className="pe-fields-grid"><Field name="manufacturer" label="Производитель" value={equipmentItem.manufacturer}/><Field name="model" label="Модель" value={equipmentItem.model}/></div><Field name="article" label="Артикул" value={equipmentItem.article}/><div className="pe-fields-grid"><Field numeric name="width" label="Ширина, м" min={.01} max={20} value={equipmentDimensions(equipmentItem)[0]}/><Field numeric name="depth" label="Глубина, м" min={.01} max={20} value={equipmentDimensions(equipmentItem)[2]}/></div><div className="pe-fields-grid"><Field numeric name="height" label="Высота, м" min={.01} max={plan.height} value={equipmentDimensions(equipmentItem)[1]}/><Field numeric name="elevation" label="Отметка низа от нуля проекта, м" min={MIN_ROUTE_Y_M} max={plan.height} value={equipmentItem.position[1]}/></div><Field numeric name="rotation" label="Поворот, °" min={-36000} max={36000} value={equipmentItem.rotation}/><button className="vw-button vw-button-primary" type="submit">Применить параметры</button>
          </form>
          <div className="se-port-list"><h3>Порты объекта</h3>{equipmentPorts(equipmentItem).map(port => {
            const state = equipmentPortConnectionState(equipmentItem, port, project.routes || []);
            const linked=(project.routes||[]).filter(r=>['sourcePort','destinationPort'].some(field=>r[field]?.equipmentId===equipmentItem.id&&r[field]?.portId===port.id));
            return <article key={port.id} data-port-id={port.id}><div data-connected={state === 'connected'}><i style={{ background: port.system === 'electric' ? '#e3b55f' : '#7897a3' }} /><span>{port.label}</span><strong>{state === 'connected' ? 'Связь задана' : state === 'invalid' ? 'Ошибка связи' : state === 'nearby' ? 'Рядом · нет связи' : 'Свободно'}</strong></div>{!['electric','data'].includes(port.system)&&<><p className="pe-hint">{linked.length?'Эта подводка находится в разделе воды и ОВ, а не среди электрических линий.':'Подводка не задана. Наличие выпуска не означает, что труба проложена.'}</p><button className="vw-button" type="button" data-testid="open-service-port" onClick={()=>onSwitchEditor(linked.length?{type:'route',id:linked[0].id}:{type:'equipment',id:equipmentItem.id})}>{linked.length?'Открыть подводку':'Открыть объект в воде и ОВ'}</button></>}</article>;
          })}</div>
        </section> : device ? <DeviceForm key={JSON.stringify([device.id, device.name, device.point, device.rotation])} device={device} project={project} apply={apply} onMove={() => { setTool('move'); cancel(); }} onEquipment={()=>{setSelection({type:'equipment',id:device.equipmentId});switchTool('select');}}/> : route ? <><RouteForm onFloorPreview={setFloorBindingPreview} key={JSON.stringify(route)} route={route} project={project} apply={apply} selectedSegment={selectedSegment} onPreviewRepair={segmentIndex => { try { setRepairPreview({ routeId: route.id, segmentIndex, points: suggestElectricalRouteSegmentRepair(project, route, segmentIndex) }); setError(''); } catch (cause) { setError(cause.message); } }} onMovePoint={index => { cancel(); setMovingPoint(index); setTool('move-point'); }} />{repairPreview?.routeId === route.id && <div className="ee-connection"><strong>Предварительный обход</strong><span>Зелёный пунктир показывает предлагаемое исправление только выбранного участка.</span><button className="vw-button vw-button-primary" onClick={() => { if (apply(() => applyElectricalRouteSegmentRepair(project, route.id, repairPreview.segmentIndex, repairPreview.points))) { setRepairPreview(null); setSelectedSegment(null); } }}>Применить обход</button><button className="vw-button" onClick={() => setRepairPreview(null)}>Отменить</button></div>}</> : <div className="pe-placeholder"><Workflow size={28} /><h3>Соберите первую линию</h3><p>Поставьте щит, розетки, RJ-45, светильники и выключатели. Инструментом «Линия» соедините совместимые точки.</p></div>}
        {showHeatingPanel && <ElectricalHeatingPanel
          project={project}
          apply={apply}
          selectedZoneId={
            selectedHeatingZone?.id ||
            null
          }
          onSelectZone={id => {
            setSelection({
              type:
                'floorHeatingZone',
              id,
            });

            switchTool('select');
          }}
        />}

        {equipmentItem&&<p className="pe-hint">Выбран объект: его параметры и порты — выше. Общие группы щита доступны отдельно ниже.</p>}
        <details key={equipmentItem?'equipment':'electrical'} open={equipmentItem?undefined:true} data-testid="electrical-global-panel"><summary>Общие группы щита · весь проект</summary><ElectricalCircuitPanel
          project={project}
          apply={apply}
          onSelectRoute={id => {
            setSelection({
              type: 'route',
              id,
            });
            switchTool('select');
          }}
        /></details>
        <div className="ee-object-list"><h3>Приборы и линии</h3>{devices.map(item => <button key={item.id} onClick={() => { setSelection({ type: 'device', id: item.id }); switchTool('select'); }}><Plug size={13} />{item.name}</button>)}{routes.map(item => <button key={item.id} onClick={() => { setSelection({ type: 'route', id: item.id }); switchTool('select'); }}><Workflow size={13} />{item.name}{connectionIssues(item,devices).length > 0 && <span>обновить</span>}</button>)}</div>
        <p className="pe-hint">Здесь показана вся электрика, включая стартовую разводку. Светильник можно связать линией с питаемым выключателем; коробка остаётся доступна только для схем, где она действительно нужна. Питающая линия непосредственно от щита задаёт группу. После перемещения стен положение приборов и трасс нужно проверить.</p>
      </div>
    </aside></div>
    {guide}
  </section>;
}
