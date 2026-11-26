import {useEffect,useMemo,useState} from 'react';
import {drainageNetwork,selectedDrainageNode} from './drainageNodes.js';
import DrainageInspectionDialog from './DrainageInspectionDialog.jsx';
import './DrainageNodePanel.css';
const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
export default function DrainageNodePanel({project,selection,disabled,onNavigate,onSceneReady}){
  const network=useMemo(()=>drainageNetwork(project),[project]);
  const node=useMemo(()=>selectedDrainageNode(network,selection),[network,selection]);
  const [inspect,setInspect]=useState(false);
  useEffect(()=>setInspect(false),[project,selection?.id,selection?.type]);
  if(!node)return null;
  return <section className="dn-card" data-testid="drainage-node" data-state={node.state} aria-label="Узел отвода">
    <header><small>ПОДКЛЮЧЕНИЕ · НЕ ПО БЛИЗОСТИ</small><h3>Куда уходит вода / конденсат</h3></header>
    <p className="dn-state">{node.state==='error'?'Есть ошибки связей или профиля':node.topologyConnected?'Явная цепочка связана · монтаж не проверен':'Цепочка ещё не собрана'}</p>
    <button type="button" className="vw-button" data-testid="drainage-inspect" disabled={disabled||!node.routes.length} onClick={()=>setInspect(true)}>Открыть узел в 3D</button>
    <small>{node.routes.length} линий · {fmt(node.lengthM)} м из существующих трасс. Это не добавка к ведомости.</small>
    <details><summary>Цепочка и измеренные уклоны</summary>{node.routes.map(r=><button type="button" disabled={disabled} className="dn-route" key={r.id} data-drainage-route={r.id} onClick={()=>onNavigate({type:'route',id:r.id})}><strong>{r.name}</strong><span>{r.source.label} → {r.destination.label}</span><small>{r.purposeName} · {fmt(r.lengthM)} м</small><small>{r.segments.map(s=>`${s.index+1}: ${s.slopePct===null?'вертикаль':fmt(s.slopePct)+' %'}`).join(' · ')}</small></button>)}</details>
    {node.errors.length>0&&<div className="dn-errors" role="status">{node.errors.map(m=><p key={m}>{m}</p>)}</div>}
    <details><summary>Что ещё нужно проверить / задать · {node.unknown.length}</summary>{node.unknown.map(m=><p key={m}>{m}</p>)}</details>
    <p className="dn-note">{node.limits}</p>
    {inspect&&<DrainageInspectionDialog node={node} onClose={()=>setInspect(false)} onNavigate={onNavigate} onSceneReady={onSceneReady}/>}
  </section>;
}
