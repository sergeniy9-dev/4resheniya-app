import React from 'react';
import {equipmentDimensions, equipmentIntersections} from './equipmentModel.js';
import EquipmentElevationControls from './EquipmentElevationControls.jsx';
export default function EquipmentArrangementPanel({project,item,onApply,preview,onConfirm,onCancel,moving,onMove,movePlane='auto',onMovePlane}) {
  const size=equipmentDimensions(item),collisions=equipmentIntersections(project,item);
  return <section className="vw-arrangement-panel" data-testid="equipment-arrangement-panel">
    <h3>Положение и поворот</h3>
    {onMove&&<><button className="vw-button" data-testid="equipment-properties-edit" disabled={!!preview} onClick={onMove}>{moving?'Завершить перемещение':'Перемещать мышью в 3D'}</button><label>Плоскость перемещения<select aria-label="Плоскость перемещения" value={movePlane} onChange={e=>onMovePlane(e.target.value)}><option value="auto">Авто · приборы щита по стене</option><option value="wall">По стене · высота и ширина</option><option value="floor">По полу · без изменения высоты</option></select></label></>}
    {preview&&<div className="vw-placement-panel-actions" data-valid={String(preview.valid)}><p>{preview.message}</p><button className="vw-button" data-testid="equipment-panel-confirm" disabled={!preview.valid} onClick={onConfirm}>✓ Разместить</button><button className="vw-button" onClick={onCancel}>Отмена</button></div>}
    {!!collisions.length&&<p role="alert">Пересечение габаритов: {collisions.map(e=>e.name).join(', ')}. Переместите предмет на свободное место.</p>}
    <div className="vw-arrangement-turns">
      <button className="vw-button" onClick={()=>onApply({rotation:(Number(item.rotation||0)+345)%360})}>↶ −15°</button>
      <button className="vw-button" onClick={()=>onApply({rotation:(Number(item.rotation||0)+15)%360})}>↷ +15°</button>
      <button className="vw-button" data-testid="equipment-turn-left" onClick={()=>onApply({rotation:(Number(item.rotation||0)+270)%360})}>↶ −90°</button>
      <button className="vw-button" data-testid="equipment-turn-right" onClick={()=>onApply({rotation:(Number(item.rotation||0)+90)%360})}>↷ +90°</button>
    </div>
    {/^water-water-meter-(cws|hws)$/.test(item.type)&&<button className="vw-button" onClick={()=>onApply({meterDisplaySide:item.meterDisplaySide==='back'?'front':'back'})}>Развернуть табло к другой стороне</button>}
    <details><summary>Точные координаты и параметры</summary>
    <EquipmentElevationControls project={project} item={item} onPreview={onApply} preview={preview} showActions={false}/>
    <form key={JSON.stringify(item)} onSubmit={event=>{
      event.preventDefault();const data=new FormData(event.currentTarget);
      const mass=data.get('massKg');
      onApply({name:String(data.get('name')),position:['x','y','z'].map(k=>Number(data.get(k))),rotation:Number(data.get('rotation')),size:['width','height','depth'].map(k=>Number(data.get(k))),manufacturer:String(data.get('manufacturer')),model:String(data.get('model')),article:String(data.get('article')),installationNote:String(data.get('installationNote')),massKg:mass===''?null:Number(mass)});
    }}>
      <label>Название<input name="name" defaultValue={item.name} required/></label>
      <div className="vw-arrangement-grid">
        {['x','y','z'].map((key,i)=><label key={key}>{['X, м','Низ от нуля проекта, м','Z, м'][i]}<input name={key} type="number" step="any" defaultValue={item.position[i]} required/></label>)}
        <label>Поворот, °<input name="rotation" type="number" step="any" defaultValue={item.rotation||0} required/></label>
        {['width','height','depth'].map((key,i)=><label key={key}>{['Ширина, м','Высота, м','Глубина, м'][i]}<input name={key} type="number" step="any" min="0.01" max="20" defaultValue={size[i]} required/></label>)}
      </div>
      <label>Масса по паспорту, кг<input name="massKg" type="number" step="any" min="0.001" defaultValue={item.massKg??''}/></label>
      {['manufacturer','model','article','installationNote'].map((key,i)=><label key={key}>{['Производитель','Модель','Артикул','Монтажное примечание'][i]}<input name={key} defaultValue={item[key]||''}/></label>)}
      <button className="vw-button" data-testid="equipment-apply-parameters" type="submit">Предпросмотр параметров</button>
    </form>
    </details>
    <p className="vw-muted">Пересечение габаритов запрещено. Связанные порты и концы трасс следуют за предметом. Открывание дверцы, доступ для обслуживания и уклоны труб требуют отдельной проверки.</p>
  </section>;
}
