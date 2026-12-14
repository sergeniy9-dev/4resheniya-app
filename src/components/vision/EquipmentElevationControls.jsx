import {useEffect,useMemo,useState} from 'react';
import {objectElevationContext,resolveObjectElevation} from './objectElevation.js';
import {editEquipment,previewEquipmentEdit} from './equipmentModel.js';
import {isSewerRiser} from './engineeringSystems.js';
import './EquipmentElevationControls.css';

export function useEquipmentElevationDraft(project,itemId,apply) {
  const [draft,setDraft]=useState(null);
  useEffect(()=>{setDraft(null);},[project,itemId]);
  useEffect(()=>{const cancel=e=>{if(e.key==='Escape')setDraft(null);};window.addEventListener('keydown',cancel);return()=>window.removeEventListener('keydown',cancel);},[]);
  const preview=useMemo(()=>draft&&draft.id===itemId?previewEquipmentEdit(project,draft.id,draft.patch):null,[draft,project,itemId]);
  return {preview,stage:patch=>setDraft({id:itemId,patch}),cancel:()=>setDraft(null),confirm:()=>{
    if(!draft||draft.id!==itemId||!preview?.valid)return;
    if(apply(()=>editEquipment(project,draft.id,draft.patch)))setDraft(null);
  }};
}

const mm=value=>value===null?'Не определено':`${value.toLocaleString('ru-RU',{maximumFractionDigits:1})} мм`;
export default function EquipmentElevationControls({project,item,onPreview,preview,onConfirm,onCancel,showActions=true}) {
  const context=useMemo(()=>objectElevationContext(project,item.position),[project,item.position]);
  const [reference,setReference]=useState('floor'),[error,setError]=useState('');
  const propose=(heightMm,base)=>{try{onPreview({position:resolveObjectElevation(project,item.position,heightMm,base)});setError('');}catch(cause){setError(cause.message);}};
  return <section className="equipment-elevation" data-testid="equipment-elevation">
    <h4>Высота и чистый пол</h4>
    <dl><div><dt>Пол · {context.room?.name||'помещение не найдено'}</dt><dd data-testid="equipment-floor-level">{mm(context.floorMm)}</dd></div>
      <div><dt>Низ от общего нуля</dt><dd>{mm(context.projectMm)}</dd></div><div><dt>Низ от чистого пола</dt><dd data-testid="equipment-local-height">{mm(context.localMm)}</dd></div></dl>
    {context.mode==='legacy'&&<p>Нулевой уровень прежней модели; обмерная отметка не задана.</p>}
    {context.mode==='unavailable'&&<p role="status">От пола считать пока нельзя: не определены помещение или его уровень.</p>}
    {(item.type==='convector-trench'||isSewerRiser(item.type))&&<p>Корпус может пересекать пол. Заложение, проходка и монтаж этим инструментом не подтверждаются.</p>}
    <button className="vw-button" data-testid="equipment-to-floor" type="button" disabled={context.floorMm===null} onClick={()=>propose(0,'floor')}>Поставить низ на чистый пол · предпросмотр</button>
    <form key={`${item.id}:${item.position.join(':')}:${context.floorMm}:${reference}`} onSubmit={event=>{event.preventDefault();const value=new FormData(event.currentTarget).get('heightMm');if(value===''){setError('Введите высоту.');return;}propose(Number(value),reference);}}>
      <label>От чего считаем<select aria-label="База высоты оборудования" value={reference} onChange={e=>setReference(e.target.value)}><option value="floor" disabled={context.floorMm===null}>От чистого пола</option><option value="project">От общего нуля проекта</option></select></label>
      <label>{reference==='floor'?'Высота низа от пола, мм':'Отметка низа от нуля, мм'}<input aria-label="Высота оборудования в миллиметрах" name="heightMm" type="number" step="any" required defaultValue={reference==='floor'?context.localMm??'':context.projectMm??''}/></label>
      <button className="vw-button" type="submit" data-testid="equipment-height-preview">Предпросмотр высоты</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {showActions&&preview&&<div data-testid="equipment-height-status" data-valid={String(preview.valid)}><p>{preview.message}</p><div className="equipment-elevation-actions"><button className="vw-button" data-testid="equipment-height-confirm" disabled={!preview.valid} onClick={onConfirm}>Применить высоту</button><button className="vw-button" data-testid="equipment-height-cancel" onClick={onCancel}>Отмена</button></div></div>}
    <p>Сохранение — только после подтверждения. Порты и связанные концы подводок следуют за предметом; уклоны и монтаж нужно перепроверить.</p>
  </section>;
}
