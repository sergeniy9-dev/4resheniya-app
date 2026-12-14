import {useEffect,useState} from 'react';
import {filterServiceState,serviceFilter} from './waterMaintenance.js';
import {waterNetworkReport,waterInletValves,setWaterShutoff} from './waterNetwork.js';
export default function FilterServiceControls({project,item,onChange}){
  const state=filterServiceState(project,item.id),[error,setError]=useState('');
  const apply=action=>{try{onChange(serviceFilter(project,item.id,action));setError('');}catch(e){setError(e.message);}};
  useEffect(()=>{
    if(!state.drainOpen||state.remainingL<=0||!state.isolated)return;
    const timer=setTimeout(()=>apply('step'),500);return()=>clearTimeout(timer);
  },[project,item.id,state.drainOpen,state.remainingL,state.isolated]);
  const isolate=()=>{try{
    const report=waterNetworkReport(project),incoming=project.routes.filter(r=>r.destinationPort?.equipmentId===item.id);
    const roots=[...new Set(incoming.flatMap(r=>report.routeStates[r.id]?.upstreamSourceIds||[]))];
    const valves=[...new Map(roots.flatMap(id=>waterInletValves(project,id)).map(v=>[v.id,v])).values()];
    if(!valves.length)throw Error('Не найден подключённый запорный кран. Задайте явные связи узла.');
    onChange(valves.reduce((next,valve)=>setWaterShutoff(next,valve.id,true),project));setError('');
  }catch(e){setError(e.message);}};
  return <section className="vw-filter-service" aria-label="Учебное обслуживание фильтра">
    <h4>Обслуживание · учебный узел</h4>
    <p>Остаток {(state.remainingL*1000).toFixed(0)} мл · на полу {(state.spilledL*1000).toFixed(0)} мл</p>
    <p>{state.isolated?'Подача отсечена':'Подача открыта или не подтверждена'} · {state.released&&state.isolated?'Учебный сброс завершён':'Сброс не подтверждён'} · {state.coverOpen?'Корпус открыт':'Корпус собран'}</p>
    <div className="vw-inspection-actions">
      <button className="vw-button" onClick={isolate}>1. Перекрыть подачу узла</button>
      <button className="vw-button" disabled={!state.isolated||state.drainOpen} onClick={()=>apply('drain')}>2. Открыть учебный слив</button>
      <button className="vw-button" disabled={!state.isolated||!state.released||state.remainingL>0||state.coverOpen} onClick={()=>apply('open')}>3. Открыть фильтр</button>
      <button className="vw-button" disabled={!state.coverOpen} onClick={()=>apply('assemble')}>Собрать фильтр</button>
      <button className="vw-button" disabled={!state.drainOpen} onClick={()=>apply('close-drain')}>Закрыть слив</button>
      <button className="vw-button" disabled={state.coverOpen||state.drainOpen||state.isolated} onClick={()=>apply('charge')}>Заполнить учебный объём</button>
    </div>
    <small>Условный остаток 400 мл, слив порциями 100 мл. Давление и скорость истечения не вычисляются. Слив показан на пол; реальное обслуживание определяется устройством узла и документацией изделия.</small>
    {error&&<p role="alert">{error}</p>}
    <details><summary>Журнал действий · {state.events.length}</summary>{state.events.map((event,index)=><p key={index}>{index+1}. {({drain:'Открыт слив',step:'Слита порция',open:'Открыт корпус',assemble:'Собран корпус','close-drain':'Закрыт слив',charge:'Заполнен учебный объём'})[event.action]}</p>)}</details>
  </section>;
}
