import { Cable, CheckCircle2, CircleAlert, Package, PlugZap, Wrench } from 'lucide-react';
import { wallFaceSystems } from './wallFaceSystems.js';
import { assignDeviceProduct } from './deviceProduct.js';
import { DEVICE_TYPES } from './electricalModel.js';

const SERIES = {
  socket: [
    { name: 'Базовая серия · белая', manufacturer: 'Каталог проекта', article: 'SOCKET-WHITE', color: '#f1eee7', supply: 'catalog' },
    { name: 'Премиум серия · графит', manufacturer: 'Каталог проекта', article: 'SOCKET-GRAPHITE', color: '#4f565d', supply: 'catalog' },
    { name: 'Изготовление под заказ', manufacturer: 'Производство', article: 'CUSTOM', color: '#b98a68', supply: 'custom' },
  ],
  switch: [
    { name: 'Базовая серия · белая', manufacturer: 'Каталог проекта', article: 'SWITCH-WHITE', color: '#f1eee7', supply: 'catalog' },
    { name: 'Премиум серия · графит', manufacturer: 'Каталог проекта', article: 'SWITCH-GRAPHITE', color: '#4f565d', supply: 'catalog' },
    { name: 'Изготовление под заказ', manufacturer: 'Производство', article: 'CUSTOM', color: '#b98a68', supply: 'custom' },
  ],
  'data-socket': [{ name: 'RJ-45 · белая', manufacturer: 'Каталог проекта', article: 'DATA-WHITE', color: '#f1eee7', supply: 'catalog' }],
  thermostat: [{ name: 'Терморегулятор · белый', manufacturer: 'Каталог проекта', article: 'THERMO-WHITE', color: '#f1eee7', supply: 'catalog' }],
};

const product = (device, choice) => ({ deviceType: device.type, supply: choice.supply, name: choice.name, manufacturer: choice.manufacturer, article: choice.article, source: choice.supply === 'custom' ? 'Задание на изготовление' : 'Внутренний демонстрационный каталог', note: choice.supply === 'custom' ? 'Требуется чертёж и подтверждение производства.' : 'Образец; артикул и совместимость подтверждаются перед заказом.', color: choice.color, widthMm: 80, heightMm: 80, depthMm: 45 });

export default function WallSystemsPanel({ project, face, onChange, onSelectDevice }) {
  const data = face ? wallFaceSystems(project, face) : { devices: [], routes: [], warnings: [] };
  const update = (device, choice) => onChange({ devices: assignDeviceProduct(project, device.id, product(device, choice)).devices });
  return <section className="wf-systems-panel" aria-labelledby="wall-systems-title">
    <div className="wf-systems-head"><div><span className="pw-eyebrow">Связано с инженерией</span><h4 id="wall-systems-title">Что находится на этой стене</h4></div><span className="wf-systems-count">{data.devices.length} приб. · {data.routes.length} трасс</span></div>
    {!data.devices.length && !data.routes.length ? <p className="wf-muted">На этой грани пока нет связанных приборов или трасс. Добавьте их в разделе «Электрика» — здесь они появятся автоматически.</p> : <>
      {!!data.devices.length && <div className="wf-device-cards">{data.devices.map(({ device, warning, binding }) => { const choices = SERIES[device.type] || []; const current = device.product; return <article className="wf-device-card" key={device.id} onClick={() => onSelectDevice?.(device.id)}><div className="wf-device-icon"><PlugZap size={16}/></div><div className="wf-device-main"><strong>{device.name || DEVICE_TYPES[device.type] || device.type}</strong><small>{DEVICE_TYPES[device.type] || device.type} · {binding}</small><label><span>Внешний вид</span><select aria-label={`Серия для ${device.name}`} value={current?.article || ''} onChange={event => { event.stopPropagation(); const choice = choices.find(item => item.article === event.target.value); if (choice) update(device, choice); }}><option value="">Не выбран</option>{choices.map(choice => <option key={choice.article} value={choice.article}>{choice.name}{choice.supply === 'custom' ? ' · заказ' : ''}</option>)}</select></label>{current ? <p className="wf-product-status"><CheckCircle2 size={13}/> {current.supply === 'custom' ? 'Задание на изготовление' : 'Каталожный образец'} · {current.source}</p> : <p className="wf-product-status pending"><CircleAlert size={13}/> Нужно выбрать изделие; электрическая функция уже сохранена</p>}{warning && <p className="wf-product-status pending"><CircleAlert size={13}/> {warning}</p>}</div><div className="wf-device-swatch" style={{ background: current?.color || '#8b969a' }}/></article>; })}</div>}
      {!!data.routes.length && <div className="wf-route-list"><p className="wf-step-label">Связанные трассы</p>{data.routes.map(({ route, totalLength, segments }) => <div className="wf-route-row" key={route.id}><Cable size={15}/><span><strong>{route.name || DEVICE_TYPES[route.kind] || 'Инженерная трасса'}</strong><small>{totalLength.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} м · {route.material || 'материал не задан'}{segments.length ? ' · проходит в зоне стены' : ' · рядом с поверхностью'}</small></span><Wrench size={14}/></div>)}</div>}
    </>}
    <p className="wf-panel-note"><Package size={13}/> Выбор внешнего вида не меняет назначение розетки, выключателя или трассы. Совместимость, габариты, документы и возможность изготовления проверяются перед выпуском в работу.</p>
  </section>;
}
