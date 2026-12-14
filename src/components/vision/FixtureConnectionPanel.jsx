import { SERVICE_SYSTEMS, serviceLength, slopeSegments } from './servicesModel.js';
import { MIN_ROUTE_Y_M } from './engineeringDatum.js';

const connectionKinds = new Set(['pipe-cws', 'pipe-hws', 'pipe-sewer']);
const number = value => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });

export function connectionEndpointKey(endpoint) {
  if (!endpoint) return '';
  return JSON.stringify(endpoint.showerId
    ? { showerId: endpoint.showerId }
    : { equipmentId: endpoint.equipmentId, portId: endpoint.portId });
}

function EndpointField({ field, label, value, options, onChange }) {
  return <label className="se-connection-field">
    <span>{label}</span>
    <select data-connection-field={field} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{options.length ? 'Выбрать на плане или в списке' : 'Нет портов для подключения'}</option>
      {options.map(endpoint => <option key={connectionEndpointKey(endpoint)} value={connectionEndpointKey(endpoint)}>
        {endpoint.label}{endpoint.routeIds.length > 1 ? ' · несколько трасс' : endpoint.routeId ? ' · подключён' : ''}
      </option>)}
    </select>
  </label>;
}

export default function FixtureConnectionPanel({
  draft, options, preview, replacing, height, installationOptions,
  onKind, onChange, onConfirm, onCancel, onOpenShower,
}) {
  const sewer = draft.kind === 'pipe-sewer';
  const slopes = sewer && preview?.route ? slopeSegments(preview.route).filter(segment => Number.isFinite(segment.slopePct)) : [];
  return <section className="se-connection" aria-label="Подключение прибора">
    <div className="se-connection-ports">
      <label className="se-connection-field">
        <span>Система</span>
        <select data-connection-field="kind" value={draft.kind} onChange={event => onKind(event.target.value)}>
          {SERVICE_SYSTEMS.filter(system => connectionKinds.has(system.kind)).map(system =>
            <option key={system.kind} value={system.kind}>{system.label}</option>)}
        </select>
      </label>
      <EndpointField field="source" label={sewer ? 'Слив прибора или трап' : 'Выход ввода или коллектора'}
        value={draft.sourceKey} options={options.sources} onChange={sourceKey => onChange({ sourceKey })}/>
      <EndpointField field="destination" label={sewer ? 'Приёмный отвод стояка' : 'Вход прибора'}
        value={draft.destinationKey} options={options.destinations} onChange={destinationKey => onChange({ destinationKey })}/>
    </div>
    <div className="se-connection-details">
      {!sewer && <label className="se-connection-field">
        <span>Высота точки, м</span>
        <input type="number" step=".01" min={MIN_ROUTE_Y_M} max={height} value={draft.elevation}
          onChange={event => onChange({ elevation: event.target.value })}/>
      </label>}
      <label className="se-connection-field">
        <span>Диаметр, мм</span>
        <input type="number" min="5" max="500" step="1" value={draft.diameter}
          onChange={event => onChange({ diameter: event.target.value })}/>
      </label>
      <label className="se-connection-field">
        <span>Прокладка</span>
        <select value={draft.installation} onChange={event => onChange({ installation: event.target.value })}>
          {installationOptions.map(value => <option key={value} value={value}>{value || 'Не задана'}</option>)}
        </select>
      </label>
      <label className="se-connection-field">
        <span>Материал</span>
        <input value={draft.material} maxLength={160} onChange={event => onChange({ material: event.target.value })}/>
      </label>
    </div>
    <div className="se-connection-actions">
      <button className="vw-button vw-button-primary" data-testid="fixture-connection-commit"
        disabled={!preview?.route} onClick={onConfirm}>{replacing ? 'Перепроложить' : 'Подключить'}</button>
      <button className="vw-button" disabled={!draft.bends.length}
        onClick={() => onChange({ bends: draft.bends.slice(0, -1) })}>Убрать точку</button>
      <button className="vw-button" onClick={onCancel}>Отменить</button>
      {sewer && onOpenShower && <button className="vw-button" onClick={onOpenShower}>Душевая в редакторе пола</button>}
    </div>
    {preview?.error ? <p className="se-connection-error" role="status">{preview.error}</p>
      : <p className="se-connection-status" aria-live="polite">
        {preview?.route
          ? <>{number(serviceLength(preview.route))} м{slopes.length ? ` · уклон от ${number(Math.min(...slopes.map(segment => segment.slopePct)))}%` : ''}{replacing ? ` · заменяет «${replacing.name}»` : ''}</>
          : sewer ? 'Выберите слив и приёмный отвод.' : 'Разместите ввод или коллектор и прибор, затем выберите совместимые порты.'}
      </p>}
  </section>;
}

export function FixtureConnectionOverlay({ source, destination, preview, options, color, onPick }) {
  return <g>
    {preview?.route && <polyline data-testid="fixture-connection-preview" pointerEvents="none"
      points={preview.route.points.map(([x, , z]) => `${x},${z}`).join(' ')}
      fill="none" stroke={color} strokeWidth=".075" strokeDasharray=".16 .075"/>}
    {Object.entries(options).flatMap(([group, endpoints]) => endpoints.map(endpoint => {
      const key = connectionEndpointKey(endpoint);
      const field = group === 'sources' ? 'sourceKey' : 'destinationKey';
      const selected = key === connectionEndpointKey(group === 'sources' ? source : destination);
      const [x, , z] = endpoint.point;
      return <g key={group + key} role="button" tabIndex={0} aria-label={endpoint.label} aria-pressed={selected}
        className="se-connection-pin" onClick={event => { event.stopPropagation(); onPick({ [field]: key }); }}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          onPick({ [field]: key });
        }}>
        <title>{endpoint.label}</title>
        <circle cx={x} cy={z} r={selected ? '.12' : '.09'} fill={selected ? color : '#fffaf0'}
          stroke={selected ? '#172e3b' : color} strokeWidth=".036"/>
      </g>;
    }))}
  </g>;
}
