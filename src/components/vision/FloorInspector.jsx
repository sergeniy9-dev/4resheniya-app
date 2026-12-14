import { useState,useEffect,useRef } from 'react';
import FloorConstructionEditor from './FloorConstructionEditor.jsx';
import RaisedFloorEditor from './RaisedFloorEditor.jsx';
import ShowerAssemblyEditor from './ShowerAssemblyEditor.jsx';
import {defaultFinishes} from './projectWorkflow.js';
import { ELECTRIC_HEATING_TYPES, floorHeatingPath, floorHeatingZoneForSurface, HEATING_TYPES, setFloorHeatingZone } from './floorHeating.js';
import { FLOOR_COVERINGS, applySurfaceCommand, effectiveFloorCovering, floorSurfaces, syncFloorTileLayout } from './surfaceCommands.js';
import {roomFloorRegions} from './roomFloorRegions.js';

const fmt = value => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const TILE_PRESETS = [[300, 300], [600, 600], [600, 1200], [200, 1200]];

export default function FloorInspector({ project, surfaceId, onChange, showHeating, onShowHeating,focusLayerId='',openConstruction=false,onDrainPreview,openShower=false,onOpenLevelIssue }) {
  const room = floorSurfaces(project).find(item => item.surfaceId === surfaceId);
  const [error, setError] = useState('');
  const [showerDraftOpen,setShowerDraftOpen]=useState(false);
  useEffect(()=>setShowerDraftOpen(false),[surfaceId]);
  const constructionDetails=useRef(null);
  const showerSection=useRef(null);
  useEffect(()=>{if(openShower&&showerSection.current){const details=showerSection.current.querySelector('details');if(details)details.open=true;showerSection.current.scrollIntoView({block:'nearest'});}},[openShower,surfaceId]);
  useEffect(()=>{if((focusLayerId||openConstruction)&&constructionDetails.current){constructionDetails.current.open=true;constructionDetails.current.scrollIntoView({block:'nearest'});}},[focusLayerId,openConstruction]);
  if (!room) return <p>Поверхность больше не найдена. Выберите пол повторно.</p>;

  const current = project.surfaceFinishes?.find(item => item.surfaceId === surfaceId);
  const shower=project.finishes?.showerAssemblies?.find(item=>item.surfaceId===surfaceId);
  const covering = effectiveFloorCovering(current) || 'none';
  const regions=roomFloorRegions(room,project.finishes?.showerAssemblies,current?.construction);
  const heating = floorHeatingZoneForSurface(project, surfaceId);
  const heatingPath = heating ? floorHeatingPath(room, heating) : null;
  const rate = project.finishes?.rates?.floor || 0;
  const estimate = rate > 0&&!regions.errors.length ? regions.areaM2 * rate : null;
  const warnings = [
    ...(current?.wet ? ['Влажная зона: необходимо проверить гидроизоляцию и примыкания.'] : []),
    ...(heating && covering === 'board' ? ['Совместимость инженерной доски с обогревом не подтверждена.'] : []),
    ...(heating && ELECTRIC_HEATING_TYPES.has(heating.type) && heating.power?.valueW == null ? ['Не задана мощность электрического тёплого пола для расчёта щита.'] : []),
    ...regions.errors,
    ...(heating&&regions.excludedAreaM2?['Зона душевой заменяет пол. Старый эскиз тёплого пола не пересчитан; проверьте его трассу и совместимость отдельно.']:[]),
    ...(error ? [error] : []),
  ];

  const changeSurface = patch => {
    try {
      const next = applySurfaceCommand(project, { type: 'set-floor-covering', surfaceId, covering, ...patch });
      const nextFinish = next.surfaceFinishes.find(item => item.surfaceId === surfaceId);
      const finishes = syncFloorTileLayout({ ...project, finishes:project.finishes||defaultFinishes(), surfaceFinishes: next.surfaceFinishes }, room, nextFinish);
      onChange({ surfaceFinishes: next.surfaceFinishes, finishes }); setError('');
    } catch (cause) { setError(cause.message); }
  };
  const changeHeating = value => {
    try {
      const next = setFloorHeatingZone(project, { surfaceId, roomId: room.id, heating: value });
      onChange({ floorHeatingZones: next.floorHeatingZones }); setError('');
    } catch (cause) { setError(cause.message); }
  };

  return <div className="vw-notice floor-inspector">
    <div className="floor-inspector__heading"><div><span>Выбранное помещение</span><h2>{room.name}</h2></div><strong>{fmt(room.area)} м²</strong></div>
    {current?.raisedFloor&&<p>Конструкция пола · фальшпол</p>}
    <label className="pe-field"><span>Финишное покрытие</span><select data-guide="floor-covering" value={covering} onChange={event => changeSurface({ covering: event.target.value })}>
      {Object.entries(FLOOR_COVERINGS).filter(([id])=>id!=='concrete'||!current?.raisedFloor||covering==='concrete'||current.construction?.layers.some(layer=>layer.role==='finish'))
        .map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
    </select></label>
    <label className="floor-inspector__wet"><input type="checkbox" checked={current?.wet || false} onChange={event => changeSurface({ wet: event.target.checked })}/> Влажная зона пола</label>

    {covering === 'tile' && <section className="floor-inspector__section floor-inspector__primary"><h3>Настройка плитки</h3>
      <div className="floor-inspector__tile-presets" aria-label="Готовые форматы плитки">
        {TILE_PRESETS.map(([widthMm, heightMm]) => <button className="vw-button" type="button" key={`${widthMm}x${heightMm}`} onClick={() => changeSurface({ tile: { ...current?.tile, widthMm, heightMm, jointMm: current?.tile?.jointMm ?? 2 } })}>{widthMm} × {heightMm}</button>)}
      </div>
      <form key={JSON.stringify(current?.tile)} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); changeSurface({ tile: { widthMm: Number(data.get('width')), heightMm: Number(data.get('height')), jointMm: Number(data.get('joint')), pattern: data.get('pattern'), rotationDeg: Number(data.get('rotation')) } }); }}>
        {[['width', 'Ширина плитки, мм', current?.tile?.widthMm || 600], ['height', 'Длина плитки, мм', current?.tile?.heightMm || 600], ['joint', 'Шов, мм', current?.tile?.jointMm ?? 2]].map(([name, label, value]) => <label className="pe-field" key={name}><span>{label}</span><input name={name} type="number" required min={name === 'joint' ? 0 : 20} max={name === 'joint' ? 20 : 4000} step="any" defaultValue={value}/></label>)}
        <label className="pe-field"><span>Схема укладки</span><select name="pattern" defaultValue={current?.tile?.pattern || 'straight'}><option value="straight">Прямая</option><option value="staggered">Со смещением 1/2</option></select></label>
        <label className="pe-field"><span>Направление</span><select name="rotation" defaultValue={current?.tile?.rotationDeg || 0}><option value="0">0°</option><option value="90">90°</option></select></label>
        <button className="vw-button" type="submit">Применить раскладку</button>
      </form>
      <p>Раскладка автоматически ограничена фактическим контуром помещения.</p>
    </section>}

    <div className="floor-inspector__summary" aria-label="Краткий расчёт пола">
      <div><span>Площадь покрытия комнаты</span><strong>{regions.errors.length?'Не определена':`${fmt(regions.areaM2)} м²`}</strong></div>
      {!!regions.excludedAreaM2&&<p>Душевая {fmt(regions.excludedAreaM2)} м² — отдельная конструкция, не второй слой под покрытием комнаты.</p>}
      <div><span>Условная оценка</span><strong>{regions.errors.length?'Не определена':estimate === null ? 'Ставка не задана' : `${fmt(estimate)} у.е.`}</strong></div>
      <div><span>Режим зоны</span><strong>{current?.wet ? 'Влажная зона' : 'Обычная зона'}</strong></div>
    </div>

    {warnings.length > 0 && <div className="floor-inspector__warnings" role="status"><strong>Требует внимания</strong>{warnings.map(item => <p key={item}>{item}</p>)}</div>}

    <RaisedFloorEditor key={surfaceId} project={project} room={room} onChange={onChange}/>
    <details ref={constructionDetails} className="floor-inspector__details"><summary>Слои, стяжка и разрез помещения</summary><FloorConstructionEditor key={surfaceId} project={project} room={room} onChange={onChange} focusLayerId={focusLayerId} onOpenLevelIssue={onOpenLevelIssue}/></details>

    <section ref={showerSection} className="floor-inspector__section floor-inspector__areas" aria-label="Отдельные участки пола">
      {shower||showerDraftOpen?<><ShowerAssemblyEditor key={'shower-'+room.surfaceId} project={project} room={room} initialOpen={showerDraftOpen||openShower} onDrainPreview={onDrainPreview} onChange={patch=>{onChange(patch);setShowerDraftOpen(false);}}/>{!shower&&<button type="button" className="vw-button" onClick={()=>setShowerDraftOpen(false)}>Отменить добавление душевой</button>}</>:<button type="button" className="vw-button" data-testid="floor-add-shower" onClick={()=>setShowerDraftOpen(true)}>+ Добавить душевую зону</button>}
    </section>

    <details className="floor-inspector__details">
      <summary><span>Тёплый пол</span><small>система и раскладка</small></summary>
      <section className="floor-inspector__section"><h3>Тёплый пол</h3>
        <form key={JSON.stringify(heating)} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); changeHeating({ type: data.get('type'), stepMm: Number(data.get('stepMm')), setbackMm: Number(data.get('setbackMm')), depthMm: Number(data.get('depthMm')) }); }}>
          <label className="pe-field"><span>Система обогрева</span><select name="type" defaultValue={heating?.type || 'cable'}>{Object.entries(HEATING_TYPES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          {[['stepMm', 'Шаг, мм', 100, 50, 500], ['setbackMm', 'Отступ от стен, мм', 100, 50, 1000], ['depthMm', 'Глубина, мм', 10, 1, 300]].map(([key, label, fallback, min, max]) => <label className="pe-field" key={key}><span>{label}</span><input name={key} type="number" required min={min} max={max} defaultValue={heating?.settings?.[key] ?? heating?.[key] ?? fallback}/></label>)}
          <button className="vw-button" type="submit">Применить обогрев</button>{heating && <button className="vw-button" type="button" onClick={() => changeHeating(null)}>Удалить зону</button>}
        </form>
        {heating && <><label><input type="checkbox" checked={showHeating} onChange={event => onShowHeating(event.target.checked)}/> Показать зону в модели</label><p>{heatingPath?.reason || `Осевая длина эскиза: ${fmt(heatingPath.lengthM)} м.`}</p></>}
        {heating?.type === 'mat' && <p>Показан эскиз нагревательного элемента. Подбор готового мата пока не рассчитывается.</p>}
      </section>
    </details>
  </div>;
}
