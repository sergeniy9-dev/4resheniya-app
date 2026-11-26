import {equipmentPorts,equipmentPortConnectionState} from './equipmentModel.js';

const labels={connected:'Связь задана',invalid:'Ошибка связи',nearby:'Рядом · без связи',free:'Связь не задана',separate:'Отдельная модель'};
const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
export default function EquipmentPortSummary({item,routes,onSelectRoute}) {
 const ports=equipmentPorts(item);
 return <section className="vw-port-summary" aria-label="Связи выбранного оборудования">
  {!ports.length&&<p className="vw-muted">У этого элемента нет инженерных портов.</p>}
  {ports.map(port=>{
   const separate=['electric','data'].includes(port.system);
   const state=separate?'separate':equipmentPortConnectionState(item,port,routes);
   const linked=routes.filter(route=>['sourcePort','destinationPort'].some(field=>route[field]?.equipmentId===item.id&&route[field]?.portId===port.id));
   return <article key={port.id} data-port-id={port.id} data-connection-state={state}>
    <header><strong>{port.label}</strong><span>{labels[state]}</span></header>
    <small>{port.system.toUpperCase()} · X {fmt(port.point[0])} · Y {fmt(port.point[1])} · Z {fmt(port.point[2])} м</small>
    {separate&&<p>Питание и СКС проверяются в модели приборов и линий, не по близости к порту.</p>}
    {linked.map(route=><button key={route.id} type="button" className="vw-button" onClick={()=>onSelectRoute(route.id)}>{route.name||'Трасса без названия'} →</button>)}
   </article>;
  })}
  {!!ports.length&&<p className="vw-muted">Статус относится к ссылкам и координатам модели. Он не подтверждает монтаж, испытание или допустимость подключения.</p>}
 </section>;
}
