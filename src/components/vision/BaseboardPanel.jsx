import { useState } from 'react';
import { BASEBOARD_PRESETS, BASEBOARD_TYPES, baseboardQuantities, removeRoomBaseboard, setRoomBaseboard } from './baseboardModel.js';

const format = value => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });

export default function BaseboardPanel({ project, room, onChange }) {
  const item = (project.baseboards || []).find(candidate => candidate.roomId === room.id);
  const [error, setError] = useState('');
  const apply = (presetId, patch = {}) => {
    try { onChange({ baseboards: setRoomBaseboard(project, room.id, presetId, patch) }); setError(''); }
    catch (cause) { setError(cause.message); }
  };
  const remove = () => {
    try { onChange({ baseboards: removeRoomBaseboard(project, room.id) }); setError(''); }
    catch (cause) { setError(cause.message); }
  };
  const quantities = item ? baseboardQuantities(project, item) : null;
  const applyParameters = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    apply('mdf-overlay', {
      type: String(data.get('type')),
      material: String(data.get('material') || '').trim(),
      profile: {
        heightMm: Number(data.get('heightMm')),
        thicknessMm: Number(data.get('thicknessMm')),
        recessMm: Number(data.get('recessMm')),
        shadowGapMm: Number(data.get('shadowGapMm')),
      },
      stockLengthMm: Number(data.get('stockLengthMm')),
      wastePercent: Number(data.get('wastePercent')),
      led: {
        powerWPerM: Number(data.get('powerWPerM') || 0),
        colorTemperatureK: Number(data.get('colorTemperatureK') || 3000),
        driverLocation: String(data.get('driverLocation') || '').trim(),
      },
    });
  };

  return <section className="fe-baseboard">
    <div className="fe-baseboard__heading"><div><span>Примыкание стены и пола</span><h3>Плинтус</h3></div>{item && <button type="button" onClick={remove}>Убрать</button>}</div>
    <label className="pe-field"><span>Типовое решение</span><select value={item ? Object.keys(BASEBOARD_PRESETS).find(id => BASEBOARD_PRESETS[id].type === item.type) || 'custom' : ''} onChange={event => { const preset = BASEBOARD_PRESETS[event.target.value]; if (preset) apply(event.target.value, { ...preset, profile: preset.profile, features: preset.features }); }}><option value="">Без плинтуса</option>{Object.entries(BASEBOARD_PRESETS).map(([id, preset]) => <option key={id} value={id}>{preset.label}</option>)}{item && <option value="custom">Индивидуальный</option>}</select></label>
    {!item && <button className="vw-button" type="button" onClick={() => apply('mdf-overlay')}>Добавить плинтус</button>}
    {item && <>
      <form key={`${item.id}-${item.updatedAt || ''}-${item.type}-${item.features.led}`} onSubmit={applyParameters}>
      <label className="pe-field"><span>Конструкция</span><select name="type" defaultValue={item.type}>{Object.entries(BASEBOARD_TYPES).map(([id, type]) => <option key={id} value={id}>{type.label}</option>)}</select></label>
      <label className="pe-field"><span>Материал / изделие</span><input name="material" defaultValue={item.material}/></label>
      <div className="pe-fields-grid">
        {[['heightMm', 'Высота, мм', 10], ['thicknessMm', 'Толщина, мм', 1], ['recessMm', 'Заглубление, мм', 0], ['shadowGapMm', 'Теневой зазор, мм', 0]].map(([key, label, min]) => <label className="pe-field" key={key}><span>{label}</span><input name={key} type="number" min={min} max="500" step="1" defaultValue={item.profile[key]}/></label>)}
      </div>
      <div className="pe-fields-grid">
        <label className="pe-field"><span>Длина планки, мм</span><input name="stockLengthMm" type="number" min="100" max="6000" defaultValue={item.stockLengthMm || 2000}/></label>
        <label className="pe-field"><span>Запас, %</span><input name="wastePercent" type="number" min="0" max="50" defaultValue={item.wastePercent ?? 8}/></label>
      </div>
      {item.features.led && <div className="fe-baseboard__led"><div className="pe-fields-grid"><label className="pe-field"><span>Мощность ленты, Вт/м</span><input name="powerWPerM" type="number" min="0" max="50" step=".1" defaultValue={item.led?.powerWPerM || 0}/></label><label className="pe-field"><span>Цветовая температура, K</span><input name="colorTemperatureK" type="number" min="1800" max="6500" defaultValue={item.led?.colorTemperatureK || 3000}/></label></div><label className="pe-field"><span>Расположение блока питания</span><input name="driverLocation" defaultValue={item.led?.driverLocation || ''} placeholder="Ревизионная ниша / щит"/></label></div>}
      <button className="vw-button" type="submit">Применить параметры</button>
      </form>
      <div className="fe-baseboard__checks">
        <label><input type="checkbox" checked={item.features.led} onChange={event => apply('mdf-overlay', { features: { led: event.target.checked } })}/> LED-подсветка</label>
        <label><input type="checkbox" checked={item.features.cableChannel} onChange={event => apply('mdf-overlay', { features: { cableChannel: event.target.checked } })}/> Кабель-канал</label>
        <label><input type="checkbox" checked={item.features.inspectable} onChange={event => apply('mdf-overlay', { features: { inspectable: event.target.checked } })}/> Ревизионный</label>
      </div>
      <div className="floor-inspector__summary"><div><span>Чистая длина</span><strong>{format(quantities.lengthM)} м</strong></div><div><span>С запасом</span><strong>{format(quantities.orderedM)} м</strong></div><div><span>Планки</span><strong>{quantities.pieces} шт.</strong></div>{item.features.led && <div><span>Мощность LED</span><strong>{format(quantities.ledPowerW)} Вт</strong></div>}</div>
      <p>Дверные проёмы исключены из длины автоматически. Углы, окончания, блок питания и подключение должны попасть в итоговую ведомость.</p>
    </>}
    {error && <div className="pe-error">{error}</div>}
  </section>;
}
