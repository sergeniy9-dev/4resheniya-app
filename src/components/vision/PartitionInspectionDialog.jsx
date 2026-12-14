import {useEffect,useRef} from 'react';
import {X} from 'lucide-react';
import AssemblyNodePreview from './AssemblyNodePreview.jsx';

export default function PartitionInspectionDialog({plan,wall,onClose,onSceneReady}){
  const dialog=useRef(null);
  useEffect(()=>{const previous=document.activeElement;dialog.current?.focus();return()=>{if(previous?.isConnected)previous.focus();};},[]);
  return <div className="pe-partition-backdrop" onClick={event=>{event.stopPropagation();if(event.target===event.currentTarget)onClose();}}>
    <section className="pe-partition-dialog" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="partition-inspection-title" data-testid="partition-inspection-dialog" onKeyDown={event=>{
      event.stopPropagation();
      if(event.key==='Escape'){event.preventDefault();onClose();}
      if(event.key==='Tab'){const nodes=[...dialog.current.querySelectorAll('button,input,select,summary')].filter(n=>n.getClientRects().length);if(event.shiftKey&&(document.activeElement===nodes[0]||document.activeElement===dialog.current)){event.preventDefault();nodes.at(-1)?.focus();}else if(!event.shiftKey&&document.activeElement===nodes.at(-1)){event.preventDefault();nodes[0]?.focus();}}
    }}>
      <header><div><h2 id="partition-inspection-title">Перегородка · осмотр конструкции</h2><p>Снять обшивку локально, не менять геометрию. Проём остаётся свободным.</p></div><button className="vw-button" onClick={onClose} aria-label="Закрыть осмотр перегородки"><X size={18}/></button></header>
      <AssemblyNodePreview plan={plan} wall={wall} devices={[]} routes={[]} onSceneReady={onSceneReady}/>
    </section>
  </div>;
}
