import WaterMeterControls from './WaterMeterControls.jsx';
import {isWaterMeter} from './waterMeter.js';
import FilterServiceControls from './FilterServiceControls.jsx';
import {useEffect,useMemo,useState} from 'react';
import {equipmentPorts,isWaterFilter,isWaterInline,isWaterManifold} from './equipmentModel.js';
import {equipmentValveClosed,setWaterInlet,setWaterShutoff,waterInletValves,waterNetworkReport} from './waterNetwork.js';
import {isSewerRiser} from './engineeringSystems.js';
export const waterStateLabel=s=>s==='available'?'Открытый путь к вводу':s==='isolated'?'Отсечено краном':s==='no-supply'?'Нет давления на вводе':'Подача не определена';
const systems={cws:'ХВС',hws:'ГВС'};
const inletType=type=>['water-inlet-cws','water-inlet-hws'].includes(type);
const valveType=type=>['shutoff-cws','shutoff-hws'].includes(type);
const waterHardware=type=>inletType(type)||valveType(type)||isWaterManifold(type)||isWaterInline(type);
export default function WaterNetworkControls({project,item,onChange,onSelectRoute}){
  const saved=project.hydraulics?.inlets?.[item.id],isInlet=inletType(item.type),isValve=valveType(item.type),
    isManifold=isWaterManifold(item.type),isInline=isWaterInline(item.type),isCabinet=item.type==='water-manifold-compact';
  const [pressure,setPressure]=useState(saved?.pressureBar??''),[source,setSource]=useState(saved?.source||''),[error,setError]=useState('');
  useEffect(()=>{setPressure(saved?.pressureBar??'');setSource(saved?.source||'');setError('');},[item.id,saved?.pressureBar,saved?.source]);
  const report=useMemo(()=>waterHardware(item.type)?waterNetworkReport(project,{includeValves:isValve||isCabinet}):null,
    [project.routes,project.equipment,project.hydraulics,project.waterProtection,item.type,isValve,isCabinet]);
  const isRiser=isSewerRiser(item.type);
  if(!report&&!isRiser)return null;
  const apply=fn=>{try{onChange(fn());setError('');}catch(cause){setError(cause.message);}};
  const incoming=project.routes.filter(route=>route.destinationPort?.equipmentId===item.id).map(route=>route.id);
  const valves=isInlet?waterInletValves(project,item.id):isValve?[item]:isCabinet?
    project.equipment.filter(valve=>report.valveRoutes[valve.id]?.some(id=>incoming.includes(id))):[];
  const items=new Map((project.equipment||[]).map(e=>[e.id,e]));
  const paths=(project.routes||[]).filter(r=>report?.routeStates[r.id]&&
    (r.sourcePort?.equipmentId===item.id||r.destinationPort?.equipmentId===item.id||
      report.routeStates[r.id].upstreamSourceIds.includes(item.id)||report.valveRoutes?.[item.id]?.includes(r.id)));
  const consumers=paths.filter(r=>items.has(r.destinationPort?.equipmentId)&&!waterHardware(items.get(r.destinationPort.equipmentId).type));
  return <section className="vw-water-network" data-testid="water-network-controls">
    <strong>{isRiser?'Узел приёма стоков':isCabinet?'Управление щитом воды':isManifold?'Выходы коллектора':isInline?'Проходной водяной узел':isInlet?'Управление на вводе':'Запорный кран'}</strong>
    {isRiser?<p>Отводы стояка заданы проектными портами. Их отметки и размеры уточняются по обмерам.</p>:<>
      {isCabinet&&<p>Ввод → общий кран → фильтр → коллектор</p>}
      {isInline&&<p>Вход → выход задают направление доступной подачи. Геометрия схематическая. Потери давления, показания счётчика/манометра, настройка редуктора не рассчитываются. Для фильтра ниже доступна отдельная учебная последовательность обслуживания.</p>}
      <div className={valves.length>1?'vw-water-main-valves':undefined}>{valves.map(valve=>{
        const closed=equipmentValveClosed(project,valve);
        const locked=project.waterProtection?.state==='closed'&&project.waterProtection.valveIds.includes(valve.id);
        const system=systems[valve.type.slice(-3)];
        return <div key={valve.id}>
          <button type="button" className="vw-button" data-testid="water-valve-toggle" data-valve-id={valve.id}
            disabled={locked} aria-pressed={closed} onClick={()=>apply(()=>setWaterShutoff(project,valve.id,!closed))}>
            {closed?'Открыть':'Перекрыть'} {system}
          </button>
          {locked&&<p>Кран удерживает закрытым защита от протечек.</p>}
        </div>;
      })}</div>
      {isInlet&&!valves.length&&<p>Привяжите выход ввода к входу запорного крана.</p>}
      {isManifold&&Object.entries(systems).map(([system,label])=><section key={system}>
        <h4>{label}</h4>
        <div className="vw-water-outlets">{equipmentPorts(item).filter(p=>p.system===system&&p.id!==(system+'-in')).map(port=>{
          const closed=equipmentValveClosed(project,item,port.id);
          const lines=paths.filter(r=>r.sourcePort?.equipmentId===item.id&&r.sourcePort.portId===port.id);
          const destinations=lines.map(r=>items.get(r.destinationPort?.equipmentId)?.name||r.name);
          const status=lines.length===1?report.routeStates[lines[0].id].status:undefined;
          return <button key={port.id} type="button" className="vw-button" data-testid="water-outlet-toggle" data-port-id={port.id}
            data-water-state={status}
            aria-pressed={closed} onClick={()=>apply(()=>setWaterShutoff(project,item.id,!closed,port.id))}>
            {isCabinet?<><span>{port.label} · {destinations.map(name=>name.replace(/^Стенд ВК · /,'')).join(', ')||'резерв · заглушка'}</span>
              <small>{closed?'Кран закрыт':'Кран открыт'}{!lines.length&&' · выход заглушён, истечения нет'}{status&&<> · {status==='available'?'Подача доступна':status==='isolated'?'Подача перекрыта':waterStateLabel(status)}</>}</small></>:
              <>{port.label} · {destinations.join(', ')||'свободен'} · {closed?'закрыт':'открыт'}</>}
          </button>;
        })}</div>
      </section>)}
      {!isCabinet&&!!consumers.length&&<ul className="vw-water-paths">{consumers.map(r=><li key={r.id} data-water-route={r.id} data-water-state={report.routeStates[r.id].status}>
        {onSelectRoute?<button className="vw-button" type="button" onClick={()=>onSelectRoute(r.id)}>{items.get(r.destinationPort.equipmentId).name}</button>:
          <span>{items.get(r.destinationPort.equipmentId).name}</span>}
        <strong>{waterStateLabel(report.routeStates[r.id].status)}</strong>
      </li>)}</ul>}
      {isInlet&&<details><summary>Исходные данные ввода</summary><form onSubmit={e=>{e.preventDefault();const text=String(pressure).trim();if(text&&!Number.isFinite(Number(text))){setError('Укажите число или оставьте давление неизвестным.');return;}apply(()=>setWaterInlet(project,item.id,{pressureBar:text?Number(text):null,source}));}}>
        <label className="pe-field"><span>Давление на вводе, бар · пусто = неизвестно</span><input name="inlet-pressure" type="number" step="any" min="0" max="100" value={pressure} onChange={e=>setPressure(e.target.value)}/></label>
        <label className="pe-field"><span>Источник значения / исходные данные</span><input name="inlet-source" maxLength="500" value={source} onChange={e=>setSource(e.target.value)}/></label>
        <button className="vw-button" type="submit">Сохранить данные ввода</button>
      </form></details>}
      {isWaterMeter(item.type)&&<WaterMeterControls key={item.id} project={project} item={item} onChange={onChange}/>}
      {isWaterFilter(item.type)&&<FilterServiceControls project={project} item={item} onChange={onChange}/>}
      <p>Статус показывает доступность подачи по соединениям модели.</p>
    </>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
