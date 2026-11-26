import {evaluateVentilation,newVentilationBranch,ventilationDraft,VENTILATION_LIMITS} from './ventilationModel.js';
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—';
function NumberInput({label,value,min,max,onChange}){return <label>{label}<input aria-label={label} type="number" min={min} max={max} step="any" value={value??''} onChange={e=>onChange(e.target.value===''?null:Number(e.target.value))}/></label>;}
export function VentilationResults({project,onSelectRoute,disabled=false}){
 const result=evaluateVentilation(project);if(result.status==='unconfigured')return null;
 return <section className="climate-vent-results" aria-label="Расчёт воздуховодов"><h3>Воздуховоды · заданные расходы</h3><p>{VENTILATION_LIMITS}</p><p>Другой конец каждой ветви — нерассчитанная граница. Потери ниже относятся только к нарисованной длине, не к полной установке.</p><div className="climate-results">{result.branches.map(b=><article key={b.routeId} data-duct-result={b.routeId} data-status={b.loss.status}><strong>{b.name}</strong><b>{fmt(b.flowM3h)} м³/ч</b><span>{fmt(b.loss.velocityMs)} м/с · Ø {fmt(b.diameterMm)} мм · {fmt(b.lengthM)} м</span><span>Потери: {fmt(b.loss.totalLossPa)} Па · трение {fmt(b.loss.straightLossPa)} + местные {fmt(b.loss.localLossPa)}</span><small>Re {fmt(b.loss.reynolds,0)} · f Дарси {fmt(b.loss.frictionFactor,5)}</small>{[...new Set([...b.errors,...b.loss.errors])].map(e=><small key={e}>{e}</small>)}{onSelectRoute&&<button className="vw-button" data-select-duct={b.routeId} disabled={disabled} onClick={()=>onSelectRoute(b.routeId)}>Трасса в 3D</button>}</article>)}</div>{result.unassessedRouteIds.length>0&&<p>Вентиляционных трасс без расчётного описания: {result.unassessedRouteIds.length}. Они не включены в эти результаты.</p>}</section>;
}
export default function VentilationEditor({project,draft,setDraft,onError}){
 const vent=draft.ventilation;
 const change=patch=>setDraft(d=>({...d,ventilation:{...d.ventilation,...patch}}));
 const edit=(routeId,patch)=>setDraft(d=>({...d,ventilation:{...d.ventilation,branches:d.ventilation.branches.map(b=>b.routeId===routeId?{...b,...patch}:b)}}));
 const available=(project.routes||[]).filter(r=>r.kind==='vent'&&!vent?.branches.some(b=>b.routeId===r.id));
 const add=routeId=>{if(!routeId)return;try{const branch=newVentilationBranch(project,routeId);change({branches:[...vent.branches,branch]});onError('');}catch(e){onError(e.message);}};
 return <fieldset className="climate-vent-editor">
  <legend>Ветви к решёткам · отдельные исходные данные</legend>
  <p>Сначала поставьте в разделе «Сети» приточную/вытяжную решётку и подключите её порт. Назначьте трассе приток или вытяжку. Здесь можно включить её заданный расход в баланс комнаты.</p>
  {!vent?<button type="button" className="vw-button" data-testid="enable-duct-draft" onClick={()=>setDraft(d=>({...d,ventilation:ventilationDraft()}))}>Настроить расчёт воздуховодов</button>:<>
   <div className="climate-fields">
    <NumberInput label="Динамическая вязкость воздуха, Па·с" min=".000001" max=".001" value={vent.viscosityPaS} onChange={v=>change({viscosityPaS:v})}/>
    <label>Источник вязкости<input aria-label="Источник вязкости" maxLength={1200} value={vent.source} onChange={e=>change({source:e.target.value})}/></label>
    <label>Добавить явно связанную ветвь<select aria-label="Добавить ветвь вентиляции" value="" onChange={e=>add(e.target.value)}><option value="">Выберите трассу</option>{available.map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label>
   </div>
   {vent.branches.map(b=><details key={b.routeId} data-duct-draft={b.routeId}>
    <summary>{project.routes.find(r=>r.id===b.routeId)?.name||b.routeId} · исходные данные</summary>
    <label className="climate-diameter-confirm"><input aria-label="Диаметр трассы — внутренний круглый" type="checkbox" checked={b.diameterIsInternal} onChange={e=>edit(b.routeId,{diameterIsInternal:e.target.checked})}/>Диаметр трассы задан как внутренний круглый диаметр</label>
    <div className="climate-fields">
     <NumberInput label="Расход решётки, м³/ч" min="0" max="10000" value={b.flowM3h} onChange={v=>edit(b.routeId,{flowM3h:v})}/>
     <NumberInput label="Температура подаваемого воздуха, °C" min="-80" max="100" value={b.supplyC} onChange={v=>edit(b.routeId,{supplyC:v})}/>
     <NumberInput label="Шероховатость воздуховода, мм" min="0" max="5" value={b.roughnessMm} onChange={v=>edit(b.routeId,{roughnessMm:v})}/>
     <NumberInput label="ΣK — сумма местных коэффициентов" min="0" max="1000" value={b.lossK} onChange={v=>edit(b.routeId,{lossK:v})}/>
     <label>Источник данных ветви<input aria-label="Источник данных ветви" maxLength={1200} value={b.source} onChange={e=>edit(b.routeId,{source:e.target.value})}/></label>
    </div>
    <p>Диаметр и длина берутся из трассы. Коэффициенты отвода/решётки/регулятора вводятся по выбранным изделиям; ΣK = 0 — явное допущение, не отсутствие неизвестных потерь.</p>
    <div className="climate-actions">
     <button type="button" className="vw-button" data-rebind-duct={b.routeId} onClick={()=>{try{const fresh=newVentilationBranch(project,b.routeId);edit(b.routeId,{...fresh,flowM3h:b.flowM3h,supplyC:b.supplyC,roughnessMm:b.roughnessMm,lossK:b.lossK});onError('');}catch(e){onError(e.message);}}}>Обновить привязку · перепроверить источник</button>
     <button type="button" className="vw-button" onClick={()=>change({branches:vent.branches.filter(a=>a.routeId!==b.routeId)})}>Убрать из расчёта</button>
    </div>
   </details>)}
  </>}
  <p>Изменения черновика сохраняются общей кнопкой «Применить исходные данные». Изменение пути, диаметра или решётки останавливает применение прежних данных; источник нужно перепроверить.</p>
 </fieldset>;
}
