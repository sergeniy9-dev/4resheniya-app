import {useEffect,useId,useRef,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {Bounds,Line,OrbitControls} from '@react-three/drei';
import './LevelChangeReview.css';

const OLD='#efb172', NEXT='#74d4bb', REFERENCE='#c6d2db', CONFLICT='#f27e76';
const statusLabel={conflict:'Конфликт',review:'Проверить',info:'Изменение'};
const firstEntry=entries=>entries.find(item=>item.status==='conflict')||entries.find(item=>item.status==='review')||entries[0];

function LevelPreview({entry}) {
  const {oldLines=[],newLines=[],contextLines=[],conflictLines=[],markers=[]}=entry;
  const paths=[
    ...oldLines.map(points=>({points,color:OLD,dashed:true})),
    ...newLines.map(points=>({points,color:NEXT})),
    ...contextLines.map(points=>({points,color:REFERENCE})),
    ...conflictLines.map(points=>({points,color:CONFLICT})),
  ].filter(path=>path.points.length>1);
  if (!paths.length&&!markers.length) return <p className="level-review-empty">Для этой проверки доступно описание в списке.</p>;
  return <Canvas key={entry.id} frameloop="demand" dpr={[1,1.5]} camera={{position:[4,3,5],fov:43}}>
    <color attach="background" args={['#19272e']}/>
    <OrbitControls makeDefault/>
    <Bounds fit clip observe margin={1.3}>
      {paths.map((path,index)=><Line key={index} points={path.points} color={path.color}
        dashed={path.dashed} dashSize={.15} gapSize={.08} lineWidth={2.6}/>)}
      {markers.map((point,index)=><mesh key={index} position={point}>
        <sphereGeometry args={[.036,12,8]}/><meshBasicMaterial color={entry.status==='conflict'?CONFLICT:NEXT}/>
      </mesh>)}
    </Bounds>
  </Canvas>;
}

export default function LevelChangeReview({title,entries,onApply,onClose,onOpenTarget,onRefresh,applySelectionLabel='Применить пол и подводки'}) {
  const ref=useRef(null),id=useId();
  const [active,setActive]=useState(()=>firstEntry(entries)?.id);
  const [selectedIds,setSelectedIds]=useState([]);
  const [error,setError]=useState('');
  const [returned,setReturned]=useState(false);
  useEffect(()=>{ref.current.showModal();},[]);
  useEffect(()=>{
    if (!returned) return;
    setReturned(false);
    setSelectedIds([]);
    setError('');
    try {onRefresh?.();}
    catch (cause) {setError(cause.message);}
  },[returned,onRefresh]);
  const selected=entries.find(item=>item.id===active)||firstEntry(entries);
  const conflicts=entries.filter(item=>item.status==='conflict').length;
  return <dialog ref={ref} className="level-review" data-testid="level-change-review" aria-labelledby={id}
    onCancel={event=>{event.preventDefault();onClose();}} onKeyDown={event=>event.stopPropagation()}>
    <header><div><h2 id={id}>{title}</h2><small>{conflicts>0?`Конфликты геометрии · ${conflicts}`:'Отметки от общего нуля проекта'}</small></div>
      <button type="button" className="vw-button" aria-label="Закрыть проверку изменений" onClick={onClose}>×</button>
    </header>
    <div className="level-review-body">
      <div className="level-review-scene">
        {selected&&<LevelPreview entry={selected}/>}
        <div className="level-review-legend">
          <span style={{color:OLD}}>Пунктир · было</span>
          <span style={{color:NEXT}}>Сплошная · черновик</span>
          <span style={{color:REFERENCE}}>Серый · опорная геометрия</span>
          {selected?.conflictLines?.length>0&&<span style={{color:CONFLICT}}>Красный · конфликтующий участок</span>}
        </div>
      </div>
      <div className="level-review-entries" aria-label="Что изменится">
        {entries.map(entry=><article key={entry.id} data-status={entry.status} data-testid="level-change-item">
          <button type="button" aria-pressed={entry.id===selected?.id} onClick={()=>setActive(entry.id)}>
            <small>{entry.kind} · {statusLabel[entry.status]}</small>
            <strong>{entry.title}</strong><span>{entry.value}</span>
          </button>
          {entry.id===selected?.id&&entry.notes.map((note,index)=><p key={index}>{note}</p>)}
          {entry.id===selected?.id&&onOpenTarget&&entry.targets?.map(target=><button key={target.segmentIndex??target.id}
            type="button" className="vw-button level-review-target" data-testid="open-level-issue" onClick={()=>{
              try {onOpenTarget(target,changed=>{if (changed) setReturned(true);});}
              catch (cause) {setError(cause.message);}
            }}>{target.label}</button>)}
          {entry.adjustment&&<label className="level-review-adjustment">
            <input type="checkbox" data-testid={entry.adjustment.type} checked={selectedIds.includes(entry.adjustment.id)}
              onChange={event=>{
                const id=entry.adjustment.id;
                setActive(entry.id);
                setSelectedIds(event.target.checked?[...selectedIds,id]:selectedIds.filter(item=>item!==id));
                setError('');
              }}/>
            {entry.adjustment.label}
          </label>}
        </article>)}
      </div>
    </div>
    {error&&<p className="level-review-error" role="alert">{error}</p>}
    <footer>
      <button type="button" className="vw-button" onClick={onClose} autoFocus>Вернуться к редактированию</button>
      <button type="button" className="vw-button vw-button-primary" data-testid="apply-level-change"
        onClick={()=>{
          try {onApply(selectedIds);}
          catch (cause) {setError(cause.message);}
        }}>{selectedIds.length?(conflicts?`${applySelectionLabel} с замечаниями`:applySelectionLabel):
          conflicts?'Применить с замечаниями':'Применить изменения'}</button>
    </footer>
  </dialog>;
}
