import {useState,useRef,useEffect} from 'react';
import {defaultFinishes} from './projectWorkflow.js';
import {SHOWER_LAYERS,showerChecks,showerWithinRoom} from './showerAssembly.js';
import ShowerPlanEditor from './ShowerPlanEditor.jsx';
import {saveShowerDraft,previewShowerDrain,applyShowerDrain,disconnectShowerDrain} from './showerDrain.js';
import ShowerDrainPreview from './ShowerDrainPreview.jsx';
import ShowerNumberInput from './ShowerNumberInput.jsx';
import {REPLACE_ROOM_FLOOR} from './showerPlacement.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import ShowerFloorSection from './ShowerFloorSection.jsx';
import ShowerWetNodeEditor from './ShowerWetNodeEditor.jsx';
import ShowerDrainEnvelopeEditor from './ShowerDrainEnvelopeEditor.jsx';

export default function ShowerAssemblyEditor({project,room,onChange,initialOpen=false,onDrainPreview}) {
 const stored=project.finishes?.showerAssemblies?.find(s=>s.surfaceId===room.surfaceId);
 const xs=room.contour.map(p=>p.x),zs=room.contour.map(p=>p.z);
 const initial=stored||{id:'shower-'+room.id,surfaceId:room.surfaceId,name:'Душевая · '+room.name,x:Math.min(...xs)+.2,z:Math.min(...zs)+.2,widthM:1.2,depthM:1.2,slopePercent:2,baseMm:20,screedMm:40,waterproofMm:2,adhesiveMm:5,tileMm:10,drainDepthMm:60,routeId:'',source:''};
 const [draft,setDraft]=useState(initial),[error,setError]=useState('');
 const [proposal,setProposal]=useState(null);
 const [inputEpoch,setInputEpoch]=useState(0);
 // Workspace creates a runtime project wrapper every render. Do not clear the
 // preview merely because that wrapper changed (or create a preview/render loop).
 const floorKey=JSON.stringify(project.surfaceFinishes);
 useEffect(()=>{setProposal(null);},[draft,project.routes,project.geometry,project.finishes,project.equipment,project.devices,project.roomRegistry,floorKey]);
 useEffect(()=>{onDrainPreview?.(proposal);return()=>onDrainPreview?.(null);},[proposal,onDrainPreview]);
 useEffect(()=>{if(!proposal)return;const cancel=e=>{if(e.key==='Escape')setProposal(null);};window.addEventListener('keydown',cancel);return()=>window.removeEventListener('keydown',cancel);},[proposal]);
 const bound=project.routes.some(r=>r.sourceShowerId===draft.id);
 const exact=useRef(null),result=showerChecks(draft,{...project.geometry,floorSurfaces:[room],surfaceFinishes:project.surfaceFinishes,routes:project.routes});
 const update=(key,value)=>setDraft(d=>({...d,[key]:value}));
 const regions=roomFloorRegions(room,[...(project.finishes?.showerAssemblies||[]).filter(s=>s.surfaceId!==room.surfaceId),draft],project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId)?.construction);
 const fmt=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:1}):'не определено';
 const lowLevel=result.placement.valid?result.placement.referenceMm+result.section.lowMm:null,highLevel=result.placement.valid?result.placement.referenceMm+result.section.highMm:null;
 const stepSlope=delta=>update('slopePercent',Math.round(Math.max(-10,Math.min(10,draft.slopePercent+delta))*100)/100);
 const save=event=>{
  event.preventDefault();
  try{
   if(!event.currentTarget.checkValidity())throw Error('Заполните числовые поля корректно: незавершённый ввод нельзя сохранить.');
   const next=saveShowerDraft({...project,finishes:project.finishes||defaultFinishes()},draft);
   onChange({finishes:next.finishes});
   setError('');
  }catch(cause){setError(cause.message);if(exact.current)exact.current.open=true;}
 };
 return <details className="vw-finish-details shower-editor" open={initialOpen||undefined} onToggle={e=>{if(e.target===e.currentTarget&&!e.currentTarget.open)setProposal(null);}}>
  <summary>Душевая · уклон и линейный трап{stored?' · размещена':''}</summary>
  <p>Разместите зону на плане и настройте уклон. До сохранения меняется только черновик, а не комната и её подводки.</p>
  <form onSubmit={save} noValidate>
   <fieldset className="shower-editor__placement"><legend>Как душевая связана с полом</legend>
    <label><input type="radio" name="floorPlacement" value="above-floor" checked={draft.floorPlacement!==REPLACE_ROOM_FLOOR} onChange={()=>update('floorPlacement','above-floor')}/> Над полом · прежний способ</label>
    <label><input type="radio" name="floorPlacement" value={REPLACE_ROOM_FLOOR} checked={draft.floorPlacement===REPLACE_ROOM_FLOOR} onChange={()=>update('floorPlacement',REPLACE_ROOM_FLOOR)}/> Заменить участок пола</label>
    <p data-testid="shower-floor-consequences">{result.placement.replacement?<>Общее основание: {fmt(result.placement.referenceMm)} мм. Из каждого слоя комнаты исключается {regions.errors.length?'площадь не определена':`${fmt(regions.excludedAreaM2)} м²`}. Душевая у трапа: {fmt(lowLevel)} мм; дальний край: {fmt(highLevel)} мм. Перепад к полу комнаты: {fmt(lowLevel===null?null:lowLevel-result.placement.roomFinishedMm)}…{fmt(highLevel===null?null:highLevel-result.placement.roomFinishedMm)} мм.</>:<>Сборка начинается над чистым полом комнаты. Площадь слоёв комнаты пока не вычитается.</>}</p>
    {result.placement.replacement&&<small>Это замена отделочных слоёв, не вырез в бетонной плите. Ровный стык не назначается автоматически. Сохранение не перемещает канализацию.</small>}
    {regions.errors.map(message=><p key={message} role="alert">{message}</p>)}
    <ShowerFloorSection draft={draft} result={result} construction={project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId)?.construction}/>
   </fieldset>
   <ShowerPlanEditor room={room} draft={draft} onChange={setDraft}/>
   <div className="shower-editor__slope">
    <label htmlFor={'slope-'+room.id}>Уклон к трапу, %</label>
    <div className="floor-stack-thickness"><div>
     <button type="button" className="vw-button" aria-label="Уменьшить уклон душевой" onClick={()=>stepSlope(-.1)}>−</button>
     <ShowerNumberInput key={'slope-'+inputEpoch} id={'slope-'+room.id} name="slopePercent" step="any" min="-10" max="10" required value={draft.slopePercent} onValue={text=>{setProposal(null);if(text!==''&&Number.isFinite(Number(text)))update('slopePercent',Number(text));}}/>
     <button type="button" className="vw-button" aria-label="Увеличить уклон душевой" onClick={()=>stepSlope(.1)}>+</button>
    </div><input type="range" min="-10" max="10" step=".1" aria-label="Уклон душевой ползунком" value={draft.slopePercent} onChange={e=>update('slopePercent',Number(e.target.value))}/></div>
    <p data-testid="shower-rise">Перепад: <strong>{result.section.riseMm.toFixed(1)} мм</strong> на {draft.depthM.toFixed(2)} м</p>
    <small>Одна плоскость, трап на стороне минимального Z. Диапазон ползунка — предел модели, не рекомендация нормы.</small>
   </div>
   <details ref={exact} className="floor-stack-exact"><summary>Точные размеры, слои и корпус трапа</summary>
    {[['x','X, м'],['z','Z, м'],['widthM','Ширина, м'],['depthM','Глубина, м'],...SHOWER_LAYERS.map(([key,name])=>[key,name+', мм']),['drainDepthMm','Глубина корпуса трапа, мм']].map(([key,label])=><label className="vw-field" key={key}><span>{label}</span><ShowerNumberInput key={inputEpoch} name={key} step="any" required value={draft[key]} onValue={text=>{setProposal(null);if(text!==''&&Number.isFinite(Number(text)))update(key,Number(text));}}/></label>)}
   </details>
   <ShowerWetNodeEditor draft={draft} result={result} inputEpoch={inputEpoch} onChange={wetNode=>setDraft(d=>{const next={...d};if(wetNode===undefined)delete next.wetNode;else next.wetNode=wetNode;return next;})}/>
   <label className="vw-field"><span>Канализация (от трапа к отводу)</span><select name="routeId" value={draft.routeId} disabled={bound} onChange={e=>update('routeId',e.target.value)}><option value="">Не выбрана</option>{project.routes.filter(r=>r.kind==='pipe-sewer').map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
   <p role="status" data-testid="shower-drain-connection" data-status={result.connection.status}>{result.connection.message}</p>
   {bound&&<button type="button" className="vw-button" data-testid="shower-drain-disconnect" onClick={()=>{const next=disconnectShowerDrain(project,draft.id);onChange({routes:next.routes,finishes:next.finishes});setDraft(d=>({...d,routeId:''}));}}>Отключить связь · оставить трубу</button>}
   <details className="floor-stack-exact"><summary>Проектное ограничение уклона трубы · необязательно</summary>
    <p>Без этих данных проверяем направление падения. Минимум не подбирается автоматически по нормам.</p>
    <label className="vw-field"><span>Минимальный уклон трубы, %</span><ShowerNumberInput key={inputEpoch} name="drainMinSlope" step="any" value={draft.drainDesign?.minSlopePercent??''} onValue={text=>{setProposal(null);setDraft(d=>{const next={...d};if(text==='')delete next.drainDesign;else next.drainDesign={source:d.drainDesign?.source||'',minSlopePercent:Number(text)};return next;});}}/></label>
    {draft.drainDesign&&<label className="vw-field"><span>Источник проектного ограничения</span><input name="drainDesignSource" value={draft.drainDesign.source} maxLength={500} onChange={e=>update('drainDesign',{...draft.drainDesign,source:e.target.value})}/></label>}
   </details>
   <ShowerDrainEnvelopeEditor draft={draft} project={project} result={result} inputEpoch={inputEpoch} onChange={drainEnvelope=>setDraft(d=>{const next={...d};if(drainEnvelope===undefined)delete next.drainEnvelope;else next.drainEnvelope=drainEnvelope;return next;})}/>
   <button type="button" className="vw-button" data-testid="shower-drain-preview-button" onClick={e=>{if(!e.currentTarget.form.checkValidity()){setProposal(null);setError('Завершите числовой ввод перед предпросмотром.');return;}setProposal(previewShowerDrain(project,draft));setError('');}}>Предпросмотр подключения трапа</button>
   {proposal&&<ShowerDrainPreview proposal={proposal} room={room} original={project.routes.find(r=>r.id===draft.routeId)} onCancel={()=>setProposal(null)} onApply={()=>{try{const next=applyShowerDrain(project,proposal);onChange({finishes:next.finishes,routes:next.routes});setDraft(next.finishes.showerAssemblies.find(s=>s.id===draft.id));setProposal(null);setError('');}catch(cause){setError(cause.message);}}}/>}
   <label className="vw-field"><span>Источник системы / инструкция</span><input name="source" maxLength={500} value={draft.source} onChange={e=>update('source',e.target.value)}/></label>
   <details className="floor-stack-calculations"><summary>Отметки и выпуск трапа</summary><p>Чистый пол комнаты: {fmt(result.placement.roomFinishedMm)} мм от проектного нуля. Начало сборки: {fmt(result.placement.referenceMm)} мм. Высота у трапа: {fmt(result.section.lowMm)} мм над основанием сборки. Выпуск: {result.section.outlet.map(v=>Number.isFinite(v)?v.toFixed(3):'не определён').join(' / ')} м (X / Y / Z сцены).</p><p>Изменение пола сдвигает выпуск. Труба меняется только после отдельного предпросмотра и подтверждения подключения.</p></details>
   {result.issues.length>0&&<div className="floor-inspector__warnings" role="status"><strong>Проверить перед монтажом</strong>{result.issues.map(issue=><p key={issue}>{issue}</p>)}</div>}
   {error&&<p role="alert">{error}</p>}
   <button type="submit" className="vw-button" disabled={!showerWithinRoom(draft,room)||regions.errors.length>0||result.wetNode.errors.length>0}>Разместить / сохранить душевую</button>
   <button type="button" className="vw-button" onClick={()=>{setDraft(initial);setInputEpoch(v=>v+1);setProposal(null);setError('');}}>Отменить изменения душевой</button>
   {stored&&<button type="button" className="vw-button" disabled={bound} title={bound?'Сначала отключите связь с трапом':''} onClick={()=>onChange({finishes:{...project.finishes,showerAssemblies:project.finishes.showerAssemblies.filter(s=>s.id!==stored.id)}})}>Удалить душевую</button>}
   <p className="vw-muted">Сохранение душевой само не двигает трубу. Для явной связи используйте предпросмотр и отдельное подтверждение. Отключение оставляет геометрию трубы; перед удалением душевой отключите её связь. Это не разрешение на монтаж.</p>
  </form>
 </details>;
}
