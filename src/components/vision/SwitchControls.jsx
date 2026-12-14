import { Power } from 'lucide-react';
import { configureSwitch, lightingState, toggleSwitch } from './electricalModel';

export function LightStatus({ device, project }) {
  const state = lightingState(project, device.id);
  const control = project.devices.find(item => item.id === state.switchId);
  return <div className={'ee-light-status ' + (state.on ? 'is-on' : '')} data-light-status={device.id} data-light-on={String(state.on)} role="status">
    <strong>{device.name} · {state.on ? 'Свет включён' : 'Свет выключен'}</strong>
    <p>{state.reason}</p>{control && <small>Управление: {control.name}</small>}
  </div>;
}

export default function SwitchControls({ device, project, onApply, assignment = true }) {
  const targetIds = device.targetIds || [];
  const lights = project.devices.filter(item => item.type === 'light');
  return <section className="ee-switch-controls">
    <h3>Управление светом</h3>
    <button className={'ee-switch-toggle ' + (device.isOn ? 'is-on' : '')} type="button" role="switch"
      aria-label={'Клавиша: ' + device.name} aria-checked={Boolean(device.isOn)}
      onClick={() => onApply(() => toggleSwitch(project, device.id))}>
      <Power size={17} /><span>Клавиша {device.isOn ? 'включена' : 'выключена'}</span>
    </button>
    <p className="pe-hint">Подведите линию к выключателю от той же коробки, что питает светильники. Выберите, каким светом управляет клавиша.</p>
    {assignment && <form key={JSON.stringify(targetIds)} className="ee-switch-assignment" onSubmit={event => {
      event.preventDefault();
      onApply(() => configureSwitch(project, device.id, new FormData(event.currentTarget).getAll('targetIds')));
    }}>
      <fieldset><legend>Светильники этой клавиши</legend>
        {lights.length === 0 && <p className="pe-hint">Сначала добавьте светильник на план.</p>}
        {lights.map(light => {
          const owner = project.devices.find(item => item.type === 'switch' && item.id !== device.id && item.targetIds?.includes(light.id));
          return <label key={light.id}><input type="checkbox" name="targetIds" value={light.id} defaultChecked={targetIds.includes(light.id)} disabled={Boolean(owner)} />
            <span>{light.name}{owner && <small>Уже назначен: {owner.name}</small>}</span></label>;
        })}
      </fieldset>
      <button className="vw-button" type="submit">Применить управление</button>
    </form>}
    {!targetIds.length && <p className="pe-hint">Клавише пока не назначены светильники.</p>}
    {targetIds.map(id => project.devices.find(item => item.id === id)).filter(Boolean).map(light => <LightStatus key={light.id} device={light} project={project} />)}
    <p className="pe-hint">Условная проверка включения. Жилы, контакты и проходные выключатели пока не моделируются.</p>
  </section>;
}
