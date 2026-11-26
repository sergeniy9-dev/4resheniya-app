import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,Check,Layers3,Undo2,X} from 'lucide-react';
import WorkspaceScene from './WorkspaceScene.jsx';
import {floorSurfaces} from './surfaceCommands.js';
import {floorLevels,FLOOR_SCENE_ORIGIN_Y} from './floorElevation.js';
import FloorLevelImpactPanel from './FloorLevelImpactPanel.jsx';
import LevelChangeReview from './LevelChangeReview.jsx';
import {floorReview} from './levelChangeReview.js';
import {constructionSection,LAYER_ROLES} from './constructionLayers.js';
import {FLOOR_PRODUCTS} from './floorProducts.js';
import {previewFloorPour,applyFloorPour,floorPourSignature,FLOOR_POUR_LIMITS} from './floorPour.js';
import {floorMixPurchase} from './floorMixQuantities.js';
import './FloorPourEditor.css';

const fmt=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:3}):'не задано';
const number=v=>v===''?null:Number(v);
const noSystems={electric:false,cws:false,hws:false,heating:false,sewer:false,vent:false,data:false};
function initialOptions(project,rooms){
  const c=project.surfaceFinishes?.find(f=>f.construction?.layers.some(l=>l.role==='screed'))?.construction;
  const index=c?.layers.findIndex(l=>l.role==='screed');
  const top=c?floorLevels(c).baseMm+c.layers.slice(0,index+1).reduce((s,l)=>s+l.thicknessMm,0):'';
  return {surfaceIds:rooms.map(r=>r.surfaceId),baseMm:'',baseSource:'',roughTopMm:top,
    productId:c?.layers[index]?.dryMix?(FLOOR_PRODUCTS.some(p=>p.id===c.layers[index].dryMix.id)?c.layers[index].dryMix.id:'custom'):'',reservePercent:c?.layers[index]?.dryMix?.reservePercent??0,exceptions:{},refreshBindings:false};
}
export default function FloorPourEditor({project,onChange,onClose,onRoomEditor,onSceneReady,saveStatus,saveWarning,guide,onOpenLevelIssue}){
  const dialog=useRef(null),rooms=useMemo(()=>floorSurfaces(project),[project.geometry,project.roomRegistry]);
  const [draft,setDraft]=useState(()=>initialOptions(project,rooms)),[mode,setMode]=useState('rough'),[selection,setSelection]=useState(null),[reset,setReset]=useState(0),[focus,setFocus]=useState(''),[error,setError]=useState(''),[last,setLast]=useState(null),[message,setMessage]=useState('');
  const [custom,setCustom]=useState(()=>project.surfaceFinishes?.flatMap(f=>f.construction?.layers||[]).find(l=>l.dryMix&&!FLOOR_PRODUCTS.some(p=>p.id===l.dryMix.id))?.dryMix||{id:'custom-floor',name:'',source:'',checkedAt:'',kgM2Mm:'',bagKg:'',minThicknessMm:'',maxThicknessMm:''});
  const [localId,setLocalId]=useState('');
  const [impactKey,setImpactKey]=useState('');
  const [levelReview,setLevelReview]=useState(null);
  const patch=p=>{setDraft(d=>({...d,...p}));setMessage('');setError('');};
  const customPatch=p=>{setCustom(c=>({...c,...p}));setMessage('');setError('');};
  const options=useMemo(()=>({...draft,baseMm:number(draft.baseMm),roughTopMm:number(draft.roughTopMm),reservePercent:number(draft.reservePercent),
    product:draft.productId==='custom'?Object.fromEntries(Object.entries(custom).map(([k,v])=>[k,['kgM2Mm','bagKg','minThicknessMm','maxThicknessMm'].includes(k)?number(v):v])):FLOOR_PRODUCTS.find(p=>p.id===draft.productId)||null,
    exceptions:Object.fromEntries(Object.entries(draft.exceptions).map(([id,v])=>[id,{...v,baseMm:number(v.baseMm),roughTopMm:number(v.roughTopMm)}]))}),[draft,custom]);
  const proposal=useMemo(()=>previewFloorPour(project,options),[project,options]);
  const preview=proposal.project;
  const inspected=proposal.impact?.bindings.find(b=>b.key===impactKey);
  const bindingPreview=inspected?.preview?{...inspected.preview,sceneOffsetY:FLOOR_SCENE_ORIGIN_Y}:null;
  const purchase=useMemo(()=>floorMixPurchase(preview),[preview]);
  const selectedRows=proposal.rows,activeRow=selectedRows.find(r=>r.room.surfaceId===localId)||selectedRows[0];
  const totals=selectedRows.reduce((s,r)=>({area:s.area+r.areaM2,volume:s.volume+r.volumeM3,door:s.door+r.doorwayAreaM2,shower:s.shower+r.excludedAreaM2}),{area:0,volume:0,door:0,shower:0});
  const selectedMixRows=purchase.items.flatMap(p=>p.rooms.filter(r=>selectedRows.some(s=>s.room.surfaceId===r.surfaceId&&s.layerId===r.layerId)).map(r=>({...r,product:p.product})));
  const dryKg=selectedMixRows.reduce((s,r)=>s+r.dryKg,0),requiredKg=selectedMixRows.reduce((s,r)=>s+r.requiredKg,0);
  const selectedBags=options.product&&proposal.valid?Math.ceil(requiredKg/options.product.bagKg-1e-10):null;
  const plan={...preview.geometry,id:'floor-pour',name:preview.name,floorSurfaces:rooms,surfaceFinishes:preview.surfaceFinishes||[],floorHeatingZones:[],roomRegistry:preview.roomRegistry,equipment:[],baseboards:[]};
  const local=draft.exceptions[localId]||{baseMm:'',roughTopMm:'',source:''};
  const localPatch=p=>patch({exceptions:{...draft.exceptions,[localId]:{...local,...p}}});
  const undoAllowed=last&&last.signature===floorPourSignature(project);
  useEffect(()=>{
    const previous=document.activeElement;dialog.current?.focus();
    return()=>{if(previous?.isConnected)previous.focus();};
  },[]);
  const keyDown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}
    if(e.key!=='Tab')return;
    const nodes=[...dialog.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,a[href]')].filter(n=>n.getClientRects().length);
    if(e.shiftKey&&(document.activeElement===nodes[0]||document.activeElement===dialog.current)){e.preventDefault();nodes.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}
  };
  const apply=showerIds=>{
    const reviewed=levelReview.proposal;
    const next=applyFloorPour(project,reviewed,showerIds);
    onChange({surfaceFinishes:next.surfaceFinishes,routes:next.routes,finishes:next.finishes});
    setLast({before:{surfaceFinishes:project.surfaceFinishes||[],routes:project.routes,finishes:project.finishes},
      signature:floorPourSignature(next)});
    setLevelReview(null);
    const drains=showerIds.length?` Обновлено подводок к трапам: ${showerIds.length}.`:'';
    setMessage(`Применено одним действием: ${reviewed.rows.length} помещений.${drains}${next.routes!==project.routes?' Затронутый монтаж требует проверки.':''}`);
    setError('');
  };
  const reviewLevels=()=>{
    if (!proposal.valid) {
      setLevelReview(null);
      return;
    }
    setLevelReview({proposal,entries:floorReview(project,preview,draft.surfaceIds,proposal.impact)});
  };
  const changeMode=next=>{
    setImpactKey('');
    setMode(next);
    if(next==='exploded'){
      const room=selectedRows.find(r=>r.room.surfaceId===localId)?.room||[...selectedRows].sort((a,b)=>b.areaM2-a.areaM2)[0]?.room;
      if(room){setLocalId(room.surfaceId);setSelection({type:'floor',id:room.surfaceId});setFocus(room.id);setReset(v=>v+1);}
    }
  };
  const inspectBinding=b=>{
    setImpactKey(b?.key||'');setMode('assembled');
    if(b){const room=rooms.find(r=>r.surfaceId===b.surfaceId);setLocalId(b.surfaceId);setSelection({type:'floor',id:b.surfaceId});setFocus(room?.id||'');}
    else setFocus('');
    setReset(v=>v+1);
  };
  return <section className="fp-dialog" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="fp-title" data-testid="floor-pour-editor" onKeyDown={keyDown}>
    <header className="fp-header"><div><small>4SOLUTIONS VISION · ЕДИНЫЙ УРОВЕНЬ</small><h2 id="fp-title">Черновой пол · заливка</h2></div><div><button data-guide="floor-room-editor" onClick={onRoomEditor}><Layers3 size={15}/>Состав одной комнаты</button><button onClick={onClose} aria-label="Закрыть заливку"><X size={19}/></button></div></header>
    <div className="fp-body"><div className="fp-visual">
      <WorkspaceScene plan={plan} routes={preview.routes||[]} devices={[]} equipmentVisible={false} baseboardsVisible={false} environmentVisible={false} focusRoomId={focus} visibleSystems={noSystems} wallsVisible={mode!=='exploded'&&!bindingPreview} xray={false} flow={false} selection={selection} onSelect={s=>{if(s?.type==='floor'){setSelection(s);setLocalId(s.id);}}} view="orbit" reset={reset} finishes={preview.finishes} finishPreview ceilingVisible={false} openOverview floorStudy={{surfaceIds:draft.surfaceIds,mode,isolateSurfaceId:bindingPreview?inspected.surfaceId:mode==='exploded'?localId:'',mountPreview:bindingPreview}} floorBindingPreview={bindingPreview} onSceneReady={onSceneReady}/>
      <div className="fp-scene-heading"><strong>{bindingPreview?`${inspected.name} · габарит + резерв · не сохранено`:proposal.valid?'Предпросмотр · не сохранён':'Задайте отметки для предпросмотра'}</strong><span>Колесо — масштаб · левая кнопка — вращение · правая — перемещение</span><button onClick={()=>{setImpactKey('');if(mode==='exploded')setMode('assembled');setFocus('');setReset(v=>v+1);}}>Вся квартира</button></div>
      {mode==='exploded'&&activeRow&&<div className="fp-layer-key"><strong>{activeRow.room.name}</strong><small>Осмотр одной комнаты · расчёт всей выбранной зоны</small>{activeRow.construction.layers.toReversed().map(l=><span key={l.id}>{LAYER_ROLES[l.role]} <b>{fmt(l.thicknessMm)} мм</b></span>)}<small>Зазоры только для осмотра, толщина слоёв настоящая.</small></div>}
      {bindingPreview&&<div className="fp-layer-key"><strong>Локальный монтажный разрез</strong><small>Вырез только для осмотра, проект не меняется. Толщины и габарит настоящие; прозрачность условная.</small>{bindingPreview.rows?.toReversed().map(l=><span key={l.id}>{LAYER_ROLES[l.role]} <b>{fmt(l.thicknessMm)} мм</b></span>)}</div>}
      <nav className="fp-stages" aria-label="Вид конструкции пола">{[['rough','Черновой слой'],['assembled','Разрез'],['exploded','Раскрыть слои'],['finish','Готовый пол']].map(([id,label])=><button key={id} data-testid={`pour-view-${id}`} aria-pressed={mode===id} onClick={()=>changeMode(id)}>{label}</button>)}</nav>
    </div><aside className="fp-controls">
      <section><h3>1. Где заливаем</h3><div className="fp-selection"><button onClick={()=>patch({surfaceIds:rooms.map(r=>r.surfaceId)})}>Вся квартира</button><button onClick={()=>patch({surfaceIds:[]})}>Снять выбор</button></div><div className="fp-rooms">{rooms.map(r=><div key={r.surfaceId}><label><input type="checkbox" checked={draft.surfaceIds.includes(r.surfaceId)} onChange={e=>patch({surfaceIds:e.target.checked?[...draft.surfaceIds,r.surfaceId]:draft.surfaceIds.filter(id=>id!==r.surfaceId)})}/><span>{r.name}<small>{fmt(r.area)} м² внутри стен</small></span></label><button aria-label={`Показать ${r.name} в 3D`} onClick={()=>{setLocalId(r.surfaceId);setSelection({type:'floor',id:r.surfaceId});setFocus(r.id);setReset(v=>v+1);}}>↗</button></div>)}</div></section>
      <section><h3>2. Общий уровень</h3><p>Один верх заливки для всей выбранной зоны. Отметки в мм от общего нуля проекта; это не высота чистового покрытия.</p>
        <label>Верх чернового слоя, мм<input data-testid="pour-top" type="number" step="1" value={draft.roughTopMm} onChange={e=>patch({roughTopMm:e.target.value})} placeholder="Например, −15"/></label>
        <label>Основание для всей зоны, мм<input data-testid="pour-base" type="number" step="1" value={draft.baseMm} onChange={e=>patch({baseMm:e.target.value})} placeholder="Пусто — сохранить отметки комнат"/></label>
        <small>В существующем проекте оставьте поле основания пустым: измеренные уровни комнат сохранятся. В пустом проекте задайте общий уровень один раз.</small>
        {draft.baseMm!==''&&<label>Откуда взята отметка<input data-testid="pour-source" maxLength={500} value={draft.baseSource} onChange={e=>patch({baseSource:e.target.value})} placeholder="Обмер / проектное допущение"/></label>}
        <details><summary>Локальное исключение · перепад основания</summary><label>Помещение<select data-testid="pour-local-room" value={localId} onChange={e=>setLocalId(e.target.value)}><option value="">Выберите комнату</option>{rooms.map(r=><option key={r.surfaceId} value={r.surfaceId}>{r.name}</option>)}</select></label>{localId&&<><label>Основание, мм<input type="number" data-testid="pour-local-base" value={local.baseMm} onChange={e=>localPatch({baseMm:e.target.value})}/></label><label>Источник<input maxLength={500} value={local.source} onChange={e=>localPatch({source:e.target.value})}/></label><label>Локальный верх заливки, мм<input type="number" value={local.roughTopMm} onChange={e=>localPatch({roughTopMm:e.target.value})}/></label><button onClick={()=>patch({exceptions:Object.fromEntries(Object.entries(draft.exceptions).filter(([id])=>id!==localId))})}>Вернуть общий уровень</button></>}</details>
      </section>
      <section><h3>3. Из чего и сколько</h3><label>Смесь<select data-testid="pour-product" value={draft.productId} onChange={e=>patch({productId:e.target.value})}><option value="">Только геометрия · смесь не выбрана</option>{FLOOR_PRODUCTS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}<option value="custom">Своя смесь по паспорту</option></select></label>
        {draft.productId==='custom'&&<div className="fp-custom">{[['name','Название'],['source','Источник / паспорт'],['kgM2Mm','Расход, кг/м²/мм'],['bagKg','Мешок, кг'],['minThicknessMm','Минимальная толщина, мм'],['maxThicknessMm','Максимальная толщина, мм']].map(([key,label])=><label key={key}>{label}<input type={['name','source'].includes(key)?'text':'number'} maxLength={key==='source'?500:200} step="any" value={custom[key]} onChange={e=>customPatch({[key]:e.target.value})}/></label>)}</div>}
        {options.product&&<><p>{fmt(options.product.kgM2Mm)} кг/м² на 1 мм · {fmt(options.product.minThicknessMm)}–{fmt(options.product.maxThicknessMm)} мм. Диапазон изделия не подтверждает допустимость всей сборки.</p><label>Закупочный запас, %<input data-testid="pour-reserve" type="number" min="0" max="100" step="1" value={draft.reservePercent} onChange={e=>patch({reservePercent:e.target.value})}/></label>{/^https?:\/\//i.test(options.product.source)?<a href={options.product.source} target="_blank" rel="noreferrer">Документация выбранной смеси ↗</a>:<small>Источник: {options.product.source||'не задан'}</small>}</>}
        {proposal.valid&&<div className="fp-totals" data-testid="pour-totals"><strong>{fmt(totals.volume)} м³ <small>объём чернового слоя</small></strong><span>{fmt(totals.area)} м² · включая {fmt(totals.door)} м² внутренних проходов</span>{totals.shower>0&&<span>Душевая {fmt(totals.shower)} м² вычтена; её наклонная сборка отдельно.</span>}{selectedBags!==null?<><strong>{fmt(dryKg)} кг <small>сухой смеси без запаса</small></strong><span>{fmt(requiredKg)} кг с запасом → {selectedBags} мешков × {fmt(options.product.bagKg)} кг</span><small>A × h × расход; мешки округлены после суммирования выбранных комнат. Расход производителя приблизительный.</small></>:<span>Закупка неизвестна: выберите смесь с расходом и фасовкой.</span>}</div>}
      </section>
      {proposal.valid&&<section><h3>4. Сверяем с 3D</h3><FloorLevelImpactPanel impact={proposal.impact} refreshBindings={draft.refreshBindings} onRefresh={value=>patch({refreshBindings:value})} onInspect={inspectBinding} activeKey={impactKey}/><div className="fp-room-results">{selectedRows.map(r=><button key={r.room.surfaceId} onClick={()=>{setImpactKey('');setLocalId(r.room.surfaceId);setSelection({type:'floor',id:r.room.surfaceId});}}><strong>{r.room.name}</strong><span>{fmt(r.thicknessMm)} мм заливка · {fmt(r.volumeM3)} м³</span><small>Основание {fmt(r.baseMm)} → черновой {fmt(r.roughTopMm)} → чистый {fmt(r.finishedMm)} мм</small></button>)}</div>
        {activeRow&&<div className="fp-section" aria-label="Состав выбранной комнаты">{constructionSection(activeRow.construction.layers,activeRow.areaM2,activeRow.finishedMm).rows.toReversed().map(l=><div key={l.id} data-role={l.role}><span>{LAYER_ROLES[l.role]} · {l.material}</span><strong>{fmt(l.thicknessMm)} мм</strong><small>{fmt(l.bottomMm)}…{fmt(l.topMm)} мм от общего нуля</small></div>)}</div>}
        <details><summary>Трассы и оборудование в зоне заливки</summary><p>Проверяем габарит прямых участков по данным проекта.</p>{selectedRows.map(r=><div key={r.room.surfaceId}><strong>{r.room.name}</strong>{r.routeChecks.map(c=><p key={c.routeId+':'+c.index}>{c.name} · участок {c.index+1}: {c.message}</p>)}{r.consequences.equipment.filter(e=>e.bottomOffsetMm<-.001).map(e=><p key={e.id}>{e.name}: низ ниже нового чистого пола на {fmt(-e.bottomOffsetMm)} мм.</p>)}</div>)}</details>
      </section>}
      <details className="fp-help"><summary>Как начать с чистого проекта</summary><ol><li>Нарисуйте внешний контур и перегородки в «Плане».</li><li>Откройте «Полы»: выберите всю квартиру или нужные комнаты.</li><li>Задайте основание по обмеру и верх чернового слоя один раз.</li><li>Выберите смесь, запас и проверьте объём в 3D. Кнопка «Разрез» показывает сохранённые слои; «Раскрыть» разносит их только визуально.</li><li>Примените заливку. Чистовые слои добавьте через «Состав одной комнаты»; они не подставляются сами.</li><li>Для реального объекта уточните перепады, швы, нагрузки и монтаж инженерии. Выгрузите JSON и ведомость через «Отчёты».</li></ol><p>{FLOOR_POUR_LIMITS}</p></details>
      {proposal.errors.map(e=><p className="fp-error" role="alert" key={e}>{e}</p>)}{error&&<p className="fp-error" role="alert">{error}</p>}{message&&<p className="fp-success" role="status" data-testid="pour-saved">{message} {saveStatus}</p>}{saveStatus==='Не сохранено'&&saveWarning&&<p className="fp-error" role="alert">{saveWarning}</p>}
    </aside></div>
    <footer className="fp-footer"><span>{proposal.valid?`${selectedRows.length} помещений · ${fmt(totals.volume)} м³`:'Нужны отметки и выбор помещений'} · черновик не меняет проект до применения</span><div><button disabled={!undoAllowed} data-testid="pour-undo" onClick={()=>{if(!undoAllowed)return;onChange(last.before);setLast(null);setMessage('Общая заливка отменена. Предыдущие составы и монтажные записи восстановлены.');}}><Undo2 size={15}/>Отменить заливку</button><button onClick={onClose}><ArrowLeft size={15}/>В проект</button><button className="fp-primary" data-testid="pour-apply" disabled={!proposal.valid} onClick={reviewLevels}><Check size={16}/>Проверить заливку и применить</button></div></footer>
    {levelReview&&<LevelChangeReview title="Что изменит новая отметка пола" entries={levelReview.entries}
      onOpenTarget={onOpenLevelIssue} onRefresh={reviewLevels} onApply={apply} onClose={()=>setLevelReview(null)}/>}
    {guide}
  </section>;
}
