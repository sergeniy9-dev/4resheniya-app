import {useState,useEffect,useRef,useMemo} from 'react';
import FloorLayerPreview from './FloorLayerPreview.jsx';
import {constructionSection,envelopeInSection,LAYER_ROLES} from './constructionLayers.js';
import {setFloorConstruction} from './floorConstruction.js';
import {applySurfaceCommand,floorSurfaces,syncFloorTileLayout} from './surfaceCommands.js';
import {FLOOR_SKETCHES,createFloorSketch,createFloorDraftLayer,copyFloorDraft,stepFloorThickness,FLOOR_LAYER_CHOICES} from './floorDraftTools.js';
import {defaultFinishes} from './projectWorkflow.js';
import FloorElevationControls from './FloorElevationControls.jsx';
import {roomFloorRegions} from './roomFloorRegions.js';
import {floorDoorways} from './floorDoorways.js';
import {floorLevelImpact,applyFloorLevelImpact} from './floorLevelImpact.js';
import FloorLevelImpactPanel from './FloorLevelImpactPanel.jsx';
import LevelChangeReview from './LevelChangeReview.jsx';
import {floorReview,applyFloorShowerDrains} from './levelChangeReview.js';
import {floorPourSignature} from './floorPour.js';

const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
const colors=['#758997','#b9aa8f','#8eb0a8','#ba987a','#a5a6c4','#d2bd98'];
export default function FloorConstructionEditor({project,room,onChange,focusLayerId='',onOpenLevelIssue}) {
  const editorRef=useRef(null);
  useEffect(()=>{if(!focusLayerId)return;setActiveId(focusLayerId);const frame=requestAnimationFrame(()=>{const element=[...(editorRef.current?.querySelectorAll('[data-layer-id]')||[])].find(e=>e.dataset.layerId===focusLayerId);element?.scrollIntoView({block:'nearest'});element?.querySelector('input[name^="thickness-"]')?.focus({preventScroll:true});});return()=>cancelAnimationFrame(frame);},[focusLayerId]);
  const savedFinish=project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId);
  const saved=project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId)?.construction;
  const [layers,setLayers]=useState(()=>saved?.layers||[]);
  const [datum,setDatum]=useState(saved?.datum||null);
  const [activeId,setActiveId]=useState(()=>focusLayerId||saved?.layers[0]?.id||'');
  const [draftCovering,setDraftCovering]=useState(null);
  const [pending,setPending]=useState(null);
  const [previewOpen,setPreviewOpen]=useState(false);
  const [note,setNote]=useState(saved?.note||'');
  const [error,setError]=useState('');
  const [axis,setAxis]=useState('');
  const [diameter,setDiameter]=useState('');
  const [selected,setSelected]=useState(null);
  const [refreshBindings,setRefreshBindings]=useState(false);
  const [levelReview,setLevelReview]=useState(null);
  const impact=useMemo(()=>{try{const next=setFloorConstruction(project,room.surfaceId,{reference:'finished-floor',note,layers,...(saved?.includeDoorways!==undefined?{includeDoorways:saved.includeDoorways}:{}),...(datum?{datum}:{})});return floorLevelImpact(project,next,[room.surfaceId]);}catch{return null;}},[project,room.surfaceId,note,layers,datum,saved]);
  const rooms=useMemo(()=>floorSurfaces(project),[project.geometry,project.roomRegistry]);
  const otherRooms=rooms.filter(r=>r.surfaceId!==room.surfaceId).map(r=>({room:r,finish:project.surfaceFinishes?.find(f=>f.surfaceId===r.surfaceId)})).filter(item=>item.finish?.construction?.layers.length);
  let section=null;
  const regions=roomFloorRegions(room,project.finishes?.showerAssemblies,{layers});
  const doorwayArea=saved?.includeDoorways?floorDoorways({...project.geometry,floorSurfaces:rooms}).reduce((s,j)=>s+j.sides.filter(side=>side.room.surfaceId===room.surfaceId).length*j.areaM2/2,0):0;
  try {section=constructionSection(layers,regions.areaM2+doorwayArea);} catch { /* Invalid draft remains editable. */ }
  const result=section&&axis!==''&&diameter!==''?envelopeInSection(section,Number(axis),Number(diameter)):null;
  const update=(id,patch)=>setLayers(old=>old.map(l=>{if(l.id!==id)return l;const next={...l,...patch};if(['material','source','role'].some(k=>Object.hasOwn(patch,k)&&patch[k]!==l[k]))delete next.dryMix;return next;}));
  const useDraft=draft=>{setLayers(draft.layers);setNote(draft.note);setDraftCovering(draft.covering);setActiveId(draft.layers[0]?.id||'');setPending(null);setError('');};
  const propose=draft=>layers.length?setPending(draft):useDraft(draft);
  const add=role=>{const layer=createFloorDraftLayer(role);setLayers(old=>[...old,layer]);setActiveId(layer.id);};
  const move=(index,delta)=>setLayers(old=>{const next=[...old];[next[index],next[index+delta]]=[next[index+delta],next[index]];return next;});
  const surfaceIds=[room.surfaceId];
  const draftProject=()=>{
    const next=setFloorConstruction(project,room.surfaceId,{reference:'finished-floor',note,layers,
      ...(saved?.includeDoorways!==undefined?{includeDoorways:saved.includeDoorways}:{}),...(datum?{datum}:{})});
    return applySurfaceCommand(next,{type:'set-floor-covering',surfaceId:room.surfaceId,covering:draftCovering??savedFinish?.covering??'concrete'});
  };
  const reviewLevels=()=>{
    try {
      const draft=draftProject();
      setLevelReview({draft,refreshBindings,signature:floorPourSignature(project),entries:floorReview(project,draft,surfaceIds)});
      setError('');
    } catch(cause) {
      setLevelReview(null);
      setError(cause.message);
    }
  };
  const save=(event,reviewed=null,showerIds=[])=>{
    event?.preventDefault();
    try {
      if (reviewed&&reviewed.signature!==floorPourSignature(project)) throw Error('Проект изменился после предпросмотра. Повторите проверку отметок.');
      const revised=applyFloorLevelImpact(project,reviewed?.draft||draftProject(),surfaceIds,{
        refreshBindings:reviewed?.refreshBindings??refreshBindings,
      });
      const next=applyFloorShowerDrains(project,revised,surfaceIds,showerIds);
      const finish=next.surfaceFinishes.find(f=>f.surfaceId===room.surfaceId);
      onChange({surfaceFinishes:next.surfaceFinishes,routes:next.routes,
        finishes:syncFloorTileLayout({...next,finishes:next.finishes||defaultFinishes()},room,finish)});
      setLevelReview(null);setDraftCovering(null);setRefreshBindings(false);setError('');
    } catch(cause){
      if (reviewed) throw cause;
      setError(cause.message);const invalid=layers.find(l=>!l.material.trim()||!Number.isFinite(l.thicknessMm)||l.thicknessMm<=0||l.thicknessMm>500);if(invalid)setActiveId(invalid.id);
    }
  };
  return <section ref={editorRef} className="floor-inspector__section" data-testid="floor-construction">
    <h3>Слои пола · от основания к покрытию</h3>
    <p>Отметки разреза считаются от локального чистого пола. Привязка этого пола к общему нулю квартиры задаётся ниже; толщину бетонной плиты здесь не задаём.</p>
    {!!regions.excludedAreaM2&&<p data-testid="floor-net-area">Слои комнаты: {fmt(regions.areaM2)} м². Душевая: {fmt(regions.excludedAreaM2)} м² — заменяет участок, её материалы считаются отдельно.</p>}
    {doorwayArea>0&&<p>В расчёт слоёв дополнительно включены половины внутренних дверных проходов: {fmt(doorwayArea)} м². Наружные пороги не учтены.</p>}
    {regions.errors.map(message=><p role="alert" key={message}>{message} Количества участка не подтверждены.</p>)}
    <details className="floor-stack-start" open={!layers.length||undefined}><summary>Начать с готового состава</summary><p>Эскизы для быстрого старта. Толщины условные; изделия и технология требуют подбора. До сохранения меняется только черновик.</p><div className="floor-stack-presets">{FLOOR_SKETCHES.map(sketch=><button className="vw-button" key={sketch.id} type="button" data-testid={`floor-sketch-${sketch.id}`} onClick={()=>propose(createFloorSketch(sketch.id))}><strong>{sketch.label}</strong><small>{sketch.roles.map(role=>LAYER_ROLES[role]).join(' → ')}</small></button>)}</div>{!!otherRooms.length&&<label className="pe-field"><span>Или взять состав другой комнаты</span><select value="" onChange={e=>{const item=otherRooms.find(r=>r.room.surfaceId===e.target.value);if(item)propose(copyFloorDraft(item.finish.construction,item.finish.covering));}}><option value="">Выберите комнату…</option>{otherRooms.map(item=><option key={item.room.surfaceId} value={item.room.surfaceId}>{item.room.name} · {item.finish.construction.layers.length} слоёв</option>)}</select></label>}</details>
    {pending&&<div className="floor-stack-pending" role="status"><strong>Заменить текущий черновик?</strong><p>{pending.layers.map(l=>`${l.material} · ${l.thicknessMm} мм`).join(' → ')}</p><button className="vw-button" type="button" data-testid="floor-replace-draft" onClick={()=>useDraft(pending)}>Использовать этот состав</button><button className="vw-button" type="button" onClick={()=>setPending(null)}>Оставить текущий</button></div>}
    {section&&<p className="floor-stack-total" data-testid="floor-thickness">{section.rows.length} слоёв · {fmt(section.thicknessMm)} мм · основание {fmt(section.bottomMm)} мм от локального чистого пола</p>}
    <form onSubmit={save} noValidate>
      {section?.rows.length>0&&<FloorElevationControls project={project} room={room} rooms={rooms} construction={{reference:'finished-floor',note,layers,...(datum?{datum}:{})}} onDatumChange={setDatum}/>}
      {impact?.bindings.length>0&&<FloorLevelImpactPanel impact={impact} refreshBindings={refreshBindings} onRefresh={setRefreshBindings}/>}
      {!layers.length&&datum&&<p>Для привязки основания нужен хотя бы один слой. <button type="button" className="vw-button" onClick={()=>setDatum(null)}>Убрать привязку</button></p>}
      {layers.map((layer,index)=><fieldset className="floor-stack-card" key={layer.id} data-layer-id={layer.id} data-role={layer.role} data-focused={layer.id===focusLayerId} data-active={activeId===layer.id}>
        <legend>{index+1}. {LAYER_ROLES[layer.role]}</legend>
        <button className="floor-stack-card__pick" type="button" aria-expanded={activeId===layer.id} onClick={()=>setActiveId(activeId===layer.id?'':layer.id)}><strong>{layer.material||'Выберите материал'}</strong><span>{fmt(Number(layer.thicknessMm)||0)} мм · {activeId===layer.id?'свернуть':'изменить'}</span></button>
        <div hidden={activeId!==layer.id}>
        <label className="pe-field"><span>Назначение слоя</span><select name={`role-${index}`} value={layer.role} onChange={e=>update(layer.id,{role:e.target.value,...(layer.material===FLOOR_LAYER_CHOICES[layer.role].material?{material:FLOOR_LAYER_CHOICES[e.target.value].material}:{})})}>{Object.entries(LAYER_ROLES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label className="pe-field"><span>Материал</span><input name={`material-${index}`} required maxLength={200} value={layer.material} onChange={e=>update(layer.id,{material:e.target.value})}/></label>
        <div className="floor-stack-thickness"><span>Толщина, мм</span><div><button className="vw-button" type="button" aria-label={`Уменьшить толщину слоя ${index+1}`} onClick={()=>update(layer.id,{thicknessMm:stepFloorThickness(Number(layer.thicknessMm)||.01,Number(layer.thicknessMm)>=5?-1:-.1)})}>−</button><input name={`thickness-${index}`} aria-label={`Точная толщина слоя ${index+1}, мм`} required type="number" min="0.01" max="500" step="any" value={layer.thicknessMm} onChange={e=>update(layer.id,{thicknessMm:e.target.value===''?'':Number(e.target.value)})}/><button className="vw-button" type="button" data-testid={`floor-layer-increase-${index}`} aria-label={`Увеличить толщину слоя ${index+1}`} onClick={()=>update(layer.id,{thicknessMm:stepFloorThickness(Number(layer.thicknessMm)||.01,Number(layer.thicknessMm)>=5?1:.1)})}>+</button></div><input type="range" min=".01" max={Math.min(500,Math.max(120,Number(layer.thicknessMm)||0))} step=".01" aria-label={`Толщина слоя ${index+1} ползунком`} value={Number(layer.thicknessMm)||.01} onChange={e=>update(layer.id,{thicknessMm:Number(e.target.value)})}/></div>
        <details className="floor-stack-exact"><summary>Изделие, плотность и источник</summary>
        {layer.dryMix&&<p>Расход сухой смеси: {layer.dryMix.kgM2Mm} кг/м²/мм · мешок {layer.dryMix.bagKg} кг · запас {layer.dryMix.reservePercent} %. Не плотность готового слоя. Изменение материала/источника снимет эту спецификацию.</p>}
        <label className="pe-field"><span>Плотность, кг/м³ · необязательно</span><input name={`density-${index}`} type="number" min="0.01" max="10000" step="any" value={layer.densityKgM3??''} onChange={e=>update(layer.id,{densityKgM3:e.target.value===''?null:Number(e.target.value)})}/></label>
        <label className="pe-field"><span>Источник параметров / изделие</span><input maxLength={500} value={layer.source||''} onChange={e=>update(layer.id,{source:e.target.value})}/></label>
        </details></div>
        <button className="vw-button" type="button" disabled={index===0} onClick={()=>move(index,-1)}>Ниже</button>{' '}
        <button className="vw-button" type="button" disabled={index===layers.length-1} onClick={()=>move(index,1)}>Выше</button>{' '}
        <button className="vw-button" type="button" onClick={()=>{setLayers(layers.filter(l=>l.id!==layer.id));if(activeId===layer.id)setActiveId(layers.find(l=>l.id!==layer.id)?.id||'');}}>Убрать слой</button>
      </fieldset>)}
      <div className="floor-stack-add" aria-label="Быстро добавить слой">{['screed','leveling','waterproofing','adhesive','underlay','finish'].map(role=><button type="button" className="vw-button" key={role} disabled={layers.length>=30} data-testid={`floor-add-${role}`} onClick={()=>add(role)}>+ {LAYER_ROLES[role]}</button>)}</div>
      <button className="vw-button" type="button" disabled={layers.length>=30} onClick={()=>add('other')}>Добавить слой</button>
      <label className="pe-field"><span>Примечание к конструкции</span><input value={note} maxLength={1000} onChange={e=>setNote(e.target.value)}/></label>
      <button className="vw-button" type="submit" disabled={!!pending} title={pending?'Подтвердите замену черновика или оставьте текущий состав':undefined}>Сохранить состав пола</button>
      <button className="vw-button" type="button" disabled={!!pending} data-testid="review-room-floor"
        onClick={reviewLevels}>Проверить отметки в 3D</button>
      <button className="vw-button" type="button" onClick={()=>{setLayers(saved?.layers||[]);setDatum(saved?.datum||null);setNote(saved?.note||'');setDraftCovering(null);setRefreshBindings(false);setActiveId(saved?.layers[0]?.id||'');setPending(null);setError('');}}>Отменить ввод</button>
    </form>
    {levelReview&&<LevelChangeReview title="Что изменит новый состав пола" entries={levelReview.entries}
      onOpenTarget={onOpenLevelIssue} onRefresh={reviewLevels} onApply={ids=>save(null,levelReview,ids)}
      onClose={()=>setLevelReview(null)}/>}
    {error&&<p role="alert">{error}</p>}
    {section&&section.rows.length>0&&<>
      <details className="floor-stack-preview" onToggle={e=>setPreviewOpen(e.currentTarget.open)}><summary>Посмотреть 3D-образец черновика</summary>{previewOpen&&<FloorLayerPreview section={section}/>}</details>
      <details className="floor-stack-calculations"><summary>Разрез, количества и проверка заложения</summary>
      <svg viewBox={`0 0 300 ${Math.max(140,section.rows.length*30+40)}`} width="100%" role="img" aria-label="Послойный разрез пола" style={{overflow:'visible'}}>
        {section.rows.map((layer,index)=>{const h=Math.max(100,section.rows.length*30);const y=20-layer.topMm/section.thicknessMm*h;return <g key={layer.id} role="button" tabIndex={0} aria-label={`Редактировать слой ${layer.material}`} onClick={()=>setActiveId(layer.id)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();setActiveId(layer.id);}}} onMouseEnter={()=>setSelected(layer.id)} onMouseLeave={()=>setSelected(null)}>
          <rect x="5" y={y} width="90" height={layer.thicknessMm/section.thicknessMm*h} fill={colors[index%colors.length]} stroke={selected===layer.id?'#fff':'#17232b'}/>
          <text x="106" y={24+(section.rows.length-1-index)*30} fontSize="11" fill="currentColor">{index+1}. {fmt(layer.thicknessMm)} мм · {fmt(layer.bottomMm)}…{fmt(layer.topMm)}</text>
          <title>{layer.material}</title>
        </g>;})}
        {result && result.status!=='unknown' && <circle cx="50" cy={20-Number(axis)/section.thicknessMm*Math.max(100,section.rows.length*30)} r={Number(diameter)/2/section.thicknessMm*Math.max(100,section.rows.length*30)} fill="none" stroke={result.status==='contained'?'#64b99a':'#ef867b'} strokeWidth="2"><title>Наружная оболочка</title></circle>}
      </svg>
      {section.rows.map(l=><p key={l.id}>{l.material}: {regions.errors.length?'объём не определён':`${fmt(l.volumeM3)} м³`}{l.massKg!==null&&!regions.errors.length?` · ${fmt(l.massKg)} кг`: ' · масса не определена'}</p>)}
      <p>Масса: {regions.errors.length?'не определена — проверьте участок замены':section.massKg===null?'не определена — нужны плотности всех слоёв':`${fmt(section.massKg)} кг${regions.areaM2>0?` / ${fmt(section.massKg/regions.areaM2)} кг/м²`:''}`}. Это не проверка допустимой нагрузки. Объёмы без вычета труб и отверстий; зона замены душевой исключается.</p>
      <h4>Проверка заложения · локальный образец</h4>
      <p>Ввод не создаёт и не перемещает трассу. Отметка относительно чистого пола, не глобальная координата Y.</p>
      <label className="pe-field"><span>Отметка оси, мм</span><input name="axisMm" type="number" step="any" value={axis} onChange={e=>setAxis(e.target.value)}/></label>
      <label className="pe-field"><span>Наружный диаметр с оболочкой, мм</span><input name="outerDiameterMm" type="number" min="0.01" step="any" value={diameter} onChange={e=>setDiameter(e.target.value)}/></label>
      {result&&<p role="status" data-testid="floor-envelope">{result.message}</p>}
      </details>
    </>}
    <p>Состав требует проверки по документации системы. Добавление стяжки не является разрешением увеличивать нагрузку на перекрытие.</p>
  </section>;
}
