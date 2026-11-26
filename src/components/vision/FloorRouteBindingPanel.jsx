import {useEffect,useMemo,useState} from 'react';
import {floorSurfaces} from './surfaceCommands.js';
import {pointInPolygon} from './polygonGeometry.js';
import {LAYER_ROLES} from './constructionLayers.js';
import {floorBindingContext,previewFloorRouteBinding,applyFloorRouteBinding,removeFloorRouteBinding,floorRouteBindingReports,FLOOR_BINDING_LIMITS} from './floorRouteBinding.js';
import {installationSectionIndex} from './routeInstallation.js';
import './FloorRouteBinding.css';
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';
export default function FloorRouteBindingPanel({project,route,index=0,onApply,onPreview}) {
  const rooms=useMemo(()=>floorSurfaces(project),[project.geometry,project.roomRegistry]);
  const start=route.points[index],end=route.points[index+1];
  const current=route.installationSections?.find(s=>installationSectionIndex(route,s)===index)?.floorBinding;
  const initialRoom=current?.surfaceId||rooms.find(r=>start&&end&&pointInPolygon(start,r.contour)&&pointInPolygon(end,r.contour))?.surfaceId||'';
  const [surfaceId,setSurfaceId]=useState(initialRoom),[layerId,setLayerId]=useState(current?.layerId||'');
  const [outer,setOuter]=useState(current?.outerDiameterMm??''),[reserve,setReserve]=useState(current?.clearanceMm??0),[source,setSource]=useState(current?.source||'');
  const [preview,setPreview]=useState(null),[error,setError]=useState(''),[open,setOpen]=useState(!!current);
  const context=floorBindingContext(project,route,surfaceId);
  const recommended=context.rows.find(r=>start&&end&&Math.min(start[1],end[1])*1000>=r.bottomMm&&Math.max(start[1],end[1])*1000<=r.topMm)?.id||'';
  const selectedLayer=layerId||recommended;
  const reports=useMemo(()=>floorRouteBindingReports(project,route.id),[project,route]);
  const currentReport=reports.find(r=>r.index===index);
  // Any model/field change invalidates the disposable preview. A saved snapshot
  // remains readable as stale; neither layer changes nor view selection save it.
  const modelKey=JSON.stringify([project.geometry,project.routes,project.surfaceFinishes,project.finishes?.showerAssemblies]);
  useEffect(()=>{setPreview(null);onPreview?.(null);},[modelKey,index,surfaceId,layerId,outer,reserve,source,onPreview]);
  useEffect(()=>()=>onPreview?.(null),[onPreview]);
  const showPreview=()=>{
    const result=previewFloorRouteBinding(project,route.id,index,{surfaceId,layerId:selectedLayer,outerDiameterMm:outer===''?null:Number(outer),clearanceMm:reserve===''?null:Number(reserve),source});
    setPreview(result);onPreview?.(result);setError('');
  };
  return <section className="floor-binding" data-testid="floor-route-binding">
    <button type="button" className="vw-button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Привязка к слою пола{currentReport&&<small> · {currentReport.status==='geometry-fit'?'габарит в слое':'требует проверки'}</small>}</button>
    {open&&<>
      <p className="vw-muted">Участок {index+1}. Проверяем реальные координаты; путь и уклон не перемещаются. Наружный габарит включает трубу/кабель и защиту.</p>
      {reports.filter(r=>r.status==='stale').map(r=><div key={r.sectionIndex} className="floor-binding-status" data-status="stale"><p>{r.message}</p><button type="button" className="vw-button" onClick={()=>{try{onApply(removeFloorRouteBinding(project,route.id,r.sectionIndex));}catch(e){setError(e.message);}}}>Снять устаревшую привязку</button></div>)}
      {currentReport&&currentReport.status!=='stale'&&<p data-testid="floor-binding-saved" data-status={currentReport.status}>{currentReport.message}</p>}
      <label className="vw-field"><span>Комната монтажа</span><select aria-label="Комната монтажа" value={surfaceId} onChange={e=>{setSurfaceId(e.target.value);setLayerId('');}}><option value="">Выберите комнату</option>{rooms.map(r=><option key={r.surfaceId} value={r.surfaceId}>{r.name}</option>)}</select></label>
      <label className="vw-field"><span>Слой монтажа</span><select aria-label="Слой монтажа пола" value={selectedLayer} onChange={e=>setLayerId(e.target.value)}><option value="">Не определён</option>{context.rows.map(r=><option key={r.id} value={r.id}>{LAYER_ROLES[r.role]} · {r.material} · {fmt(r.bottomMm)}–{fmt(r.topMm)} мм</option>)}{layerId&&!context.rows.some(r=>r.id===layerId)&&<option value={layerId}>Слой удалён · требуется выбор</option>}</select></label>
      <div className="floor-binding-pair"><label className="vw-field"><span>Наружный габарит, мм</span><input aria-label="Наружный габарит участка, мм" type="number" min="0.01" max="2000" step="any" value={outer} onChange={e=>setOuter(e.target.value)} placeholder="По изделию с защитой"/></label><label className="vw-field"><span>Резерв на сторону, мм</span><input aria-label="Резерв участка на сторону, мм" type="number" min="0" max="1000" step="any" value={reserve} onChange={e=>setReserve(e.target.value)}/></label></div>
      <label className="vw-field"><span>Источник / эскизное допущение</span><input aria-label="Источник привязки пола" value={source} maxLength={500} onChange={e=>setSource(e.target.value)} placeholder="Изделие и документ либо «эскиз»"/></label>
      <button type="button" className="vw-button" data-testid="floor-binding-preview" onClick={showPreview}>Проверить и показать в 3D</button>
      {preview&&<div className="floor-binding-status" data-testid="floor-binding-preview-result" data-status={preview.status}>
        <strong>{preview.status==='geometry-fit'?'Габарит помещается в слой':preview.status==='conflict'?'Геометрический конфликт':'Недостаточно данных'}</strong>
        <FloorBindingSection preview={preview}/>
        <p>Общие отметки оси: {fmt(start?.[1]*1000)} → {fmt(end?.[1]*1000)} мм. От чистого пола: {fmt(start?.[1]*1000-preview.levels?.finishedMm)} → {fmt(end?.[1]*1000-preview.levels?.finishedMm)} мм.</p>
        <p>Свободно после резерва: снизу {fmt(preview.bottomGapMm)} мм · сверху {fmt(preview.topGapMm)} мм.</p>
        {[...preview.errors,...preview.unknown].map(m=><p key={m}>{m}</p>)}
        <div className="floor-binding-pair"><button type="button" className="vw-button vw-button-primary" data-testid="floor-binding-apply" disabled={!preview.canApply} onClick={()=>{try{onApply(applyFloorRouteBinding(project,preview));setPreview(null);onPreview?.(null);setError('');}catch(e){setError(e.message);}}}>Подтвердить привязку</button><button type="button" className="vw-button" data-testid="floor-binding-cancel" onClick={()=>{setPreview(null);onPreview?.(null);}}>Отменить</button></div>
      </div>}
      {current&&<button type="button" className="vw-button" onClick={()=>{const i=route.installationSections.findIndex(s=>installationSectionIndex(route,s)===index);onApply(removeFloorRouteBinding(project,route.id,i));}}>Снять привязку · сохранить описание</button>}
      <small>{FLOOR_BINDING_LIMITS} Резерв вводится пользователем, норматив автоматически не назначается. Отрицательные Y — отметки от общего нуля проекта, не разрешение прокладки в перекрытии.</small>
      {error&&<p role="alert">{error}</p>}
    </>}
  </section>;
}
export function FloorBindingSection({preview:p}) {
  if(!p.rows?.length||!Number.isFinite(p.bottomMm))return null;
  const min=Math.min(p.rows[0].bottomMm,p.bottomMm),max=Math.max(p.rows.at(-1).topMm,p.topMm),scale=150/Math.max(1,max-min);
  const y=v=>20+(max-v)*scale;
  return <svg viewBox="0 0 310 205" role="img" aria-label="Разрез привязки участка к слоям пола">
    {p.rows.map(r=><g key={r.id}><rect x="10" y={y(r.topMm)} width="100" height={r.thicknessMm*scale} fill={r.id===p.layer?.id?'#79735b':'#33454b'} stroke="#9babae" strokeWidth=".5"/><text x="118" y={y((r.topMm+r.bottomMm)/2)+4} fill="#edf1ec" fontSize="10">{LAYER_ROLES[r.role]} · {fmt(r.thicknessMm)} мм</text></g>)}
    <rect x="40" y={y(p.topMm)} width="40" height={(p.topMm-p.bottomMm)*scale} fill={p.status==='geometry-fit'?'#50cdae':'#df926c'} fillOpacity=".7" stroke="#fff"/>
    <text x="10" y="194" fill="#c7d1d1" fontSize="10">Габарит + резерв · отметки без смещения сцены</text>
  </svg>;
}
