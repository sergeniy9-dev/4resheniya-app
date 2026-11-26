import { Workflow } from 'lucide-react';
import { cabinetBranches, electricalLineState, setDataPatchDisconnected } from './electricalModel.js';
import { editElectricalCircuit } from './electricalCircuitModel.js';
import './CabinetControls.css';

export default function CabinetControls({ project, device, apply, onSelectRoute, onReveal, revealed=false }) {
  if (!['panel', 'data-panel'].includes(device?.type)) return null;
  const data = device.type === 'data-panel';
  const branches = cabinetBranches(project, device);
  const devices = new Map(project.devices.map(item => [item.id, item]));
  return <section className="vw-cabinet-controls" data-testid="cabinet-controls" data-cabinet={device.type}>
    <header>
      <h3>{data ? 'Патч-порты СКС' : 'Автоматы и группы'}</h3>
      {!!branches.length && onReveal && <button className="vw-button" type="button" aria-pressed={revealed} onClick={onReveal}>
        <Workflow size={14}/>{revealed ? 'Скрыть линии' : 'Показать линии'}
      </button>}
    </header>
    {!branches.length && <p className="vw-muted">{data ? 'Добавьте линию от шкафа СКС к информационной розетке.' : 'Добавьте отходящую линию и назначьте ей группу.'}</p>}
    {branches.map(({ root, circuit, routes }) => {
      const off = (data ? root.patchDisconnected : circuit?.breakerOpen) === true;
      const destination = devices.get(root.destinationId);
      const name = data ? destination?.name || root.name : circuit?.name || root.name;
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
        <details>
          <summary>{data ? 'Линии связи' : 'Потребители'} · {routes.length}</summary>
          {routes.map(route => {
            const state = electricalLineState(project, route);
            return <div className="vw-cabinet-branch-line" key={route.id} data-cabinet-route={route.id} data-line-state={state}>
              <span>{devices.get(route.destinationId)?.name || route.name}</span>
              <small>{state === 'unverified' ? 'Проверьте соединения' : state === 'off' ?
                data ? 'Отсоединено в шкафу' : 'Отсечено автоматом' : data ? 'Подключено к шкафу' : circuit ? 'Путь до щита открыт' : 'Путь до щита, группа не задана'}</small>
              <button className="vw-button" type="button" onClick={() => onSelectRoute(route.id)}>Линия</button>
            </div>;
          })}
        </details>
      </article>;
    })}
  </section>;
}
