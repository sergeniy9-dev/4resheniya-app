import { Workflow } from 'lucide-react';
import { cabinetBranches, cabinetLightingMeter, electricalLineState, lightingState, setDataPatchDisconnected, simulateCabinetLightingHour, toggleSwitch } from './electricalModel.js';
import { editElectricalCircuit } from './electricalCircuitModel.js';
import './CabinetControls.css';

const formatReading = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 3, maximumFractionDigits: 6 });
const formatPower = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

export default function CabinetControls({ project, device, apply, onSelectRoute, onReveal, revealed=false }) {
  if (!['panel', 'data-panel'].includes(device?.type)) return null;
  const data = device.type === 'data-panel';
  const branches = cabinetBranches(project, device);
  const meter = cabinetLightingMeter(project, device, branches);
  const devices = new Map(project.devices.map(item => [item.id, item]));
  return <section className="vw-cabinet-controls" data-testid="cabinet-controls" data-cabinet={device.type}>
    <header>
      <h3>{data ? 'Патч-порты СКС' : 'Автоматы и группы'}</h3>
      {!!branches.length && onReveal && <button className="vw-button" type="button" aria-pressed={revealed} onClick={onReveal}>
        <Workflow size={14}/>{revealed ? 'Скрыть линии' : 'Показать линии'}
      </button>}
    </header>
    {meter && <section className="vw-cabinet-meter" aria-label="Учебный счётчик освещения">
      <div className="vw-cabinet-meter-heading">
        <h4>Учебный счётчик освещения</h4>
        <span>{formatPower.format(meter.powerW)} Вт сейчас</span>
      </div>
      <output className="vw-cabinet-meter-reading" data-testid="cabinet-meter-reading">{formatReading.format(meter.readingKWh)} <small>кВт·ч</small></output>
      <p>За каждый учебный час учитывается мощность включённых светильников с заданной мощностью.</p>
      <button type="button" className="vw-button" disabled={meter.powerW <= 0}
        onClick={() => apply(() => simulateCabinetLightingHour(project, device.id))}>Смоделировать 1 час</button>
    </section>}
    {!branches.length && <p className="vw-muted">{data ? 'Добавьте линию от шкафа СКС к информационной розетке.' : 'Добавьте отходящую линию и назначьте ей группу.'}</p>}
    {branches.map(({ root, circuit, routes }) => {
      const off = (data ? root.patchDisconnected : circuit?.breakerOpen) === true;
      const destination = devices.get(root.destinationId);
      const name = data ? destination?.name || root.name : circuit?.name || root.name;
      const control = !data && circuit && destination?.type === 'switch' && destination.targetIds?.length ? destination : null;
      return <article key={root.id} className="vw-cabinet-branch">
        <div className="vw-cabinet-branch-control">
          <div><strong>{name}</strong><small>{data ? root.name : circuit ? [circuit.phase, circuit.panelPosition && ('DIN ' + circuit.panelPosition)].filter(Boolean).join(' · ') : 'Группа не назначена'}</small></div>
          {(data || circuit) && <button type="button" className="vw-button" data-testid="cabinet-branch-toggle" data-root-route={root.id}
            aria-pressed={!off} aria-label={(data ? off ? 'Подключить ' : 'Отключить ' : off ? 'Включить ' : 'Выключить ') + name}
            onClick={() => apply(() => data ? setDataPatchDisconnected(project, device.id, root.id, !off) :
              editElectricalCircuit(project, circuit.id, { breakerOpen: !off }))}>
            {data ? off ? 'Подключить' : 'Отключить' : off ? 'Включить' : 'Выключить'}
          </button>}
        </div>
        {control && <button className="vw-button vw-cabinet-switch" type="button" aria-pressed={Boolean(control.isOn)}
          aria-label={'Клавиша: ' + control.name} onClick={() => apply(() => toggleSwitch(project, control.id))}>
          Клавиша {control.isOn ? 'включена' : 'выключена'}
        </button>}
        <details>
          <summary>{data ? 'Линии связи' : 'Потребители'} · {routes.length}</summary>
          {routes.map(route => {
            const state = electricalLineState(project, route);
            const load = devices.get(route.destinationId);
            const light = load?.type === 'light' ? lightingState(project, load.id) : null;
            return <div className="vw-cabinet-branch-line" key={route.id} data-cabinet-route={route.id} data-line-state={state}>
              <span>{load?.name || route.name}</span>
              <small>{light?.reason || (state === 'unverified' ? 'Проверьте соединения' : state === 'off' ?
                data ? 'Отсоединено в шкафу' : 'Отсечено автоматом' : data ? 'Подключено к шкафу' : circuit ? 'Путь до щита открыт' : 'Путь до щита, группа не задана')}</small>
              <button className="vw-button" type="button" onClick={() => onSelectRoute(route.id)}>Линия</button>
            </div>;
          })}
        </details>
      </article>;
    })}
  </section>;
}
