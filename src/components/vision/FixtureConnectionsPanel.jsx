import { ArrowRight, Eye, EyeOff, Pause, Play } from 'lucide-react';
import { waterStateLabel } from './WaterNetworkControls.jsx';
import './FixtureConnectionsPanel.css';

const fmt=number=>number.toLocaleString('ru-RU',{maximumFractionDigits:2});
const labels={cws:'ХВС',hws:'ГВС',sewer:'Канализация'};
const states={connected:'Подключено к порту',invalid:'Ошибка подключения',nearby:'Рядом с портом · нужна привязка',free:'Подводка не задана'};
const endpointLabels={source:'Начало',destination:'Конец'};

function RouteDetails({link,onOpen,water}) {
  const slopes=link.slopes, low=Math.min(...slopes), high=Math.max(...slopes);
  const slope=slopes.length?(Math.abs(high-low)<1e-6?fmt(low):`${fmt(low)}…${fmt(high)}`)+' %':null;
  const missingEnd=link.source.status!=='connected'||link.destination.status!=='connected';
  return <div className="fixture-route" data-fixture-route={link.id}>
    <details open={missingEnd||undefined}>
      <summary>{fmt(link.lengthM)} м · {link.installation||'Прокладка не задана'}</summary>
      {Object.entries(endpointLabels).map(([key,label])=>{
        const endpoint=link[key];
        return <p key={key} data-fixture-end={key} data-state={endpoint.status}>
          <small>{label}</small><span>{endpoint.label}</span>
          {endpoint.status==='invalid'&&<small>{endpoint.message}</small>}
        </p>;
      })}
      {!!link.material&&<small>{link.material}</small>}
    </details>
    {!!water&&<strong className="fixture-water-state" data-water-state={water.status}>{waterStateLabel(water.status)}</strong>}
    {slope&&<p className="fixture-route-facts">Уклон по отметкам <strong>{slope}</strong>
      {low<=0&&<small>{low<0?'Есть обратный уклон':'Есть участок без падения'}</small>}</p>}
    <button type="button" className="vw-button" data-testid="fixture-open-route"
      onClick={()=>onOpen({type:'route',id:link.id,segmentIndex:link.segmentIndex,inspect:true})}>Открыть участок на плане <ArrowRight size={13}/></button>
  </div>;
}

export default function FixtureConnectionsPanel({connections,waterStates,revealed,
  onReveal,flowPlaying,flowAvailable,onToggleFlow,onOpenRoute,nodes,onOpenNode}) {
  const hasRoutes=connections.some(port=>port.links.length);
  return <section className="fixture-connections" data-testid="fixture-connections" aria-label="Подключения мойки">
    <h3>Подключения</h3>
    <div className="fixture-actions">
      <button type="button" className="vw-button" data-testid="fixture-reveal" aria-pressed={revealed}
        disabled={!hasRoutes} onClick={onReveal}>
        {revealed?<EyeOff size={15}/>:<Eye size={15}/>}
        {revealed?'Скрыть подключения':'Показать подключения'}
      </button>
      {revealed&&flowAvailable&&<button type="button" className="vw-button" data-testid="fixture-flow-toggle"
        aria-pressed={flowPlaying} title="Анимация направления движения по связям проекта" onClick={onToggleFlow}>
        {flowPlaying?<Pause size={15}/>:<Play size={15}/>}{flowPlaying?'Пауза анимации':'Запустить анимацию'}
      </button>}
    </div>
    {!!nodes.length&&<div className="fixture-actions" aria-label="Перейти к водоснабжению">
      {nodes.map(node=><button key={node.id} type="button" className="vw-button" data-water-node={node.id}
        onClick={()=>onOpenNode(node.id)}>{node.label}<ArrowRight size={13}/></button>)}
    </div>}
    {connections.map(port=><article key={port.id} className="fixture-port" data-fixture-port={port.id} data-connection-state={port.status}>
      <header><strong>{labels[port.system]}</strong><small>{states[port.status]}</small></header>
      {port.links.map(link=><RouteDetails key={link.id} link={link} onOpen={onOpenRoute} water={waterStates[link.id]}/>)}
    </article>)}
  </section>;
}
