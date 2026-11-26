import {useState} from 'react';
import {previewWallRouteBinding,applyWallRouteBinding,removeWallRouteBinding,wallRouteBindingReports,WALL_BINDING_LIMITS} from './wallRouteBinding.js';
import {installationSectionIndex} from './routeInstallation.js';
import WallMountInspectionDialog from './WallMountInspectionDialog.jsx';
import {wallMountInspection} from './wallMountInspection.js';
import './WallRouteBinding.css';
export const wallMountNumber=v=>Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';
export function WallBindingSection({preview:p}) {
  if(!p.rows?.length||!Number.isFinite(p.innerMm)||!Number.isFinite(p.outerMm))return null;
  const min=Math.min(...p.rows.map(r=>r.bottomMm),p.innerMm),max=Math.max(...p.rows.map(r=>r.topMm),p.outerMm),scale=270/Math.max(1,max-min);
  const x=v=>20+(v-min)*scale,fmt=wallMountNumber;
  return <svg viewBox="0 0 310 135" role="img" aria-label="Разрез габарита в стене" data-testid="wall-binding-section">
    {p.rows.map(r=><rect key={r.id} x={x(r.bottomMm)} y="15" width={r.thicknessMm*scale} height="75" fill={r.id==='plaster'?'#969074':'#415455'} stroke="#9caaa6"/>)}
    <rect x={x(p.innerMm)} y="40" width={(p.outerMm-p.innerMm)*scale} height="25" fill={p.status==='geometry-fit'?'#53d1b0':'#e58c64'} stroke="#fff"/>
    <text x="20" y="110" fill="#e6eae2" fontSize="11">← основание · к комнате →</text><text x="20" y="129" fill="#c8d0cc" fontSize="10">С резервом: {fmt(p.innerMm)}–{fmt(p.outerMm)} мм от оси стены</text>
  </svg>;
}
export function WallBindingResult({preview:p,onInspect}) {
  return <div className="wall-binding-result" data-testid="wall-binding-result" data-status={p.status}>
    <strong>{p.status==='geometry-fit'?'Габарит помещается':p.status==='conflict'?'Геометрический конфликт':'Недостаточно данных'}</strong><WallBindingSection preview={p}/>
    {Number.isFinite(p.innerGapMm)&&<p>Свободно после резерва: в глубину {wallMountNumber(p.innerGapMm)} мм · до поверхности {wallMountNumber(p.outerGapMm)} мм · сбоку {wallMountNumber(p.widthGapMm)} мм.</p>}
    {[...p.errors,...p.unknown].map(m=><p key={m}>{m}</p>)}
    {wallMountInspection(p)&&<button className="vw-button" type="button" data-testid="wall-mount-inspect" onClick={onInspect}>Осмотреть срез в 3D</button>}
  </div>;
}
export default function WallRouteBindingPanel({project,route,index,onApply,onSceneReady}) {
  const current=route.installationSections?.find(s=>installationSectionIndex(route,s)===index)?.wallBinding;
  const [open,setOpen]=useState(!!current),[outer,setOuter]=useState(current?.outerDiameterMm??''),[reserve,setReserve]=useState(current?.clearanceMm??0),[source,setSource]=useState(current?.source||''),[inspection,setInspection]=useState(false),[error,setError]=useState('');
  // Live preview derives from the current model, never a second saved route.
  const preview=previewWallRouteBinding(project,route.id,index,{outerDiameterMm:outer===''?null:Number(outer),clearanceMm:reserve===''?null:Number(reserve),source});
  const report=wallRouteBindingReports(project,route.id).find(r=>r.index===index);
  return <section className="wall-binding" data-testid="wall-route-binding"><button type="button" className="vw-button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Габарит в стене{report?' · '+(report.status==='geometry-fit'?'в борозде':'перепроверить'):''}</button>
    {open&&<><p>Участок {index+1} · проверка сохранённой штробы. Путь и уклон не двигаются.</p>
      {report&&<p data-testid="wall-binding-saved" data-status={report.status}>{report.message}</p>}
      <div className="floor-binding-pair"><label className="vw-field">Наружный габарит с защитой, мм<input aria-label="Наружный габарит стены, мм" type="number" min=".01" max="2000" step="any" value={outer} onChange={e=>setOuter(e.target.value)}/></label><label className="vw-field">Резерв на сторону, мм<input aria-label="Резерв стены, мм" type="number" min="0" max="1000" step="any" value={reserve} onChange={e=>setReserve(e.target.value)}/></label></div>
      <label className="vw-field">Источник / эскизное допущение<input aria-label="Источник привязки стены" maxLength="500" value={source} onChange={e=>setSource(e.target.value)}/></label>
      <WallBindingResult preview={preview} onInspect={()=>setInspection(true)}/>
      <button className="vw-button vw-button-primary" data-testid="wall-binding-apply" type="button" disabled={!preview.canApply} onClick={()=>{try{onApply(applyWallRouteBinding(project,preview));setError('');}catch(e){setError(e.message);}}}>Подтвердить габарит участка</button>
      {current&&<button className="vw-button" type="button" onClick={()=>onApply(removeWallRouteBinding(project,route.id,report.sectionIndex))}>Снять проверку · сохранить штробу</button>}
      <small>{WALL_BINDING_LIMITS}</small>{error&&<p role="alert">{error}</p>}
      {inspection&&<WallMountInspectionDialog preview={preview} onClose={()=>setInspection(false)} onSceneReady={onSceneReady}/>}</>}
  </section>;
}
