import {useState} from 'react';

export default function PlacementSelection({project,item,ids,onGroup,onCopy,onChange,onMove,preview,onConfirm,onCancel}) {
  const [query,setQuery]=useState('');
  const grouped=ids.length>1;
  const persistent=item.placementGroupId&&ids.every(id=>project.equipment.find(e=>e.id===id)?.placementGroupId===item.placementGroupId);
  return <section className="vw-arrangement-panel" data-testid="placement-selection">
    {grouped&&<div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
      <button className="vw-button" data-testid="placement-group" disabled={!!preview} onClick={()=>onGroup(!!persistent)}>{persistent?'Разгруппировать':'Сгруппировать'}</button>
      <button className="vw-button" disabled={!!preview} onClick={onCopy}>Копировать группу</button>
    </div>}
    <details>
      <summary>Переместить вместе · {ids.length}</summary>
      <fieldset disabled={!!preview} style={{border:0,padding:0,minWidth:0}}>
        <input aria-label="Поиск предметов" placeholder="Поиск по названию" value={query} onChange={e=>setQuery(e.target.value)}/>
        <div style={{maxHeight:180,overflowY:'auto'}}>
          {project.equipment.filter(e=>e.id!==item.id&&e.name.toLowerCase().includes(query.trim().toLowerCase())).map(e=>
            <label key={e.id} style={{display:'flex',alignItems:'center',gap:6}}>
              <input type="checkbox" style={{width:16,flexShrink:0}} data-placement-member={e.id} checked={ids.includes(e.id)}
                onChange={()=>onChange(e.id)}/>
              {e.name} · {Math.round(e.position[0]*1000)}, {Math.round(e.position[2]*1000)} мм
            </label>)}
        </div>
        {grouped&&!persistent&&<button className="vw-button" onClick={()=>onChange(null)}>Оставить только выбранное</button>}
      </fieldset>
    </details>
    {grouped&&<>
      <p>Потяните выбранный предмет в 3D или задайте смещение от исходного положения.</p>
      <form onSubmit={event=>{
        event.preventDefault();
        const data=new FormData(event.currentTarget);
        onMove(item.id,item.position.map((v,i)=>v+Number(data.get(['x','y','z'][i]))/1000));
      }}>
        {['x','z','y'].map((key,i)=><label key={key}>{['По X','По Z','По высоте'][i]}, мм<input type="number" step="any" name={key} required defaultValue="0"/></label>)}
        <button className="vw-button" data-testid="placement-offset">Предпросмотр смещения</button>
      </form>
      {preview&&<><p role="status">{preview.message}</p><button className="vw-button" disabled={!preview.valid} onClick={onConfirm}>Разместить все</button><button className="vw-button" onClick={onCancel}>Отмена</button></>}
    </>}
  </section>;
}
