import {useEffect,useRef,useState} from 'react';
import {assemblyCenter,assemblySnapshot,insertAssembly,listAssemblies,removeAssembly,saveAssembly} from './assemblyLibrary.js';
import {routeLength} from './workspaceModel.js';
import './AssemblyLibrary.css';

export default function AssemblyLibrary({project,ids,onClose,onInsert,onPlace}){
  const dialog=useRef(null);
  const [items,setItems]=useState([]),[selected,setSelected]=useState('');
  const [chosen,setChosen]=useState(ids),[name,setName]=useState('Щит воды');
  const [point,setPoint]=useState(()=>assemblyCenter(project));
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [creating,setCreating]=useState(ids.length>0);
  const [deleting,setDeleting]=useState(false);
  useEffect(()=>{
    const d=dialog.current;
    d.showModal();
    listAssemblies().then(data=>{setItems(data);setSelected(data[0]?.id||'');if(!data.length)setCreating(true);}).catch(e=>setError(e.message));
    return ()=>d.close();
  },[]);
  const current=items.find(a=>a.id===selected);
  const run=async fn=>{
    setBusy(true);setError('');setNotice('');
    try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}
  };
  const save=()=>run(async()=>{
    const template=assemblySnapshot(project,chosen,name);
    if(items.some(a=>a.name.toLowerCase()===template.name.toLowerCase()))throw Error('Это название занято. Укажите другое.');
    await saveAssembly(template);
    setItems([...items,template]);setSelected(template.id);setCreating(false);
    setNotice('Сохранено. Откройте «Сборки» в другой квартире на этом же устройстве.');
  });
  const switchMode=value=>{setCreating(value);setError('');setNotice('');setDeleting(false);};
  const internal=project.routes.filter(r=>chosen.includes(r.sourcePort?.equipmentId)&&chosen.includes(r.destinationPort?.equipmentId));
  return <dialog ref={dialog} className="assembly-lib" aria-label="Библиотека сборок" onCancel={e=>{e.preventDefault();onClose();}}>
    <header><h2>Библиотека сборок</h2><button aria-label="Закрыть библиотеку" onClick={onClose}>×</button></header>
    <nav><button aria-pressed={!creating} onClick={()=>switchMode(false)}>Мои сборки · {items.length}</button>
      <button aria-pressed={creating} onClick={()=>switchMode(true)}>Сохранить из проекта</button></nav>
    <fieldset disabled={busy}>
      {creating?<><label>Название<input data-testid="assembly-name" value={name} onChange={e=>setName(e.target.value)} maxLength={100}/></label>
        <p>Отметьте детали щита. В сборку войдут трассы между выбранными портами.</p>
        <div className="assembly-list">{project.equipment.map(e=><label key={e.id}>
          <input data-assembly-member={e.id} type="checkbox" checked={chosen.includes(e.id)} onChange={ev=>setChosen(ev.target.checked?[...chosen,e.id]:chosen.filter(id=>id!==e.id))}/>
          <span>{e.name}<small>X {Math.round(e.position[0]*1000)} · Z {Math.round(e.position[2]*1000)} мм</small></span></label>)}
          {!project.equipment.length&&<p>Пока нет оборудования. Добавьте приборы в разделе «Сети» или выберите сохранённую сборку.</p>}</div>
        <p>Приборов · {chosen.length}　Внутренних трасс · {internal.length}</p>
        {!!chosen.length&&!internal.length&&<p>Внутренних соединений нет. Проверьте привязки труб к портам.</p>}
        <button className="primary" data-testid="assembly-save" disabled={!chosen.length||!name.trim()} onClick={save}>Сохранить в библиотеку</button></>:
        current?<><select aria-label="Сборка" value={selected} onChange={e=>{setSelected(e.target.value);switchMode(false);}}>
          {items.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <p>Габарит в плане · {Math.round(current.width*1000)} × {Math.round(current.depth*1000)} мм</p>
          <div className="assembly-list">{current.equipment.map(e=><p key={e.id}>{e.name} · 1 шт.</p>)}
            {current.routes.map(r=><p key={r.id}>{r.name} · Ø {r.diameterMm} мм · {routeLength(r).toFixed(2)} м</p>)}</div>
          {!!current.external.length&&<p>Подключить в новой квартире — {current.external.join(', ')}</p>}
          <p>Центр сборки в плане, мм. Высоты сохраняются от нуля проекта. После вставки потяните за любой прибор.</p>
          <nav><button className="primary" data-testid="assembly-place-3d" onClick={()=>onPlace(current)}>Поставить мышкой в 3D</button></nav>
          <nav>{['X','Z'].map((k,i)=><label key={k}>{k}<input type="number" step="any" value={point[i]} onChange={e=>setPoint(point.map((v,j)=>i===j?e.target.value:v))}/></label>)}</nav>
          <nav><button data-testid="assembly-insert" disabled={point.includes('')} onClick={()=>run(()=>onInsert(insertAssembly(project,current,...point.map(v=>Number(v)/1000))))}>Поставить в квартиру</button>
          <button onClick={()=>deleting?run(async()=>{await removeAssembly(current.id);const rest=items.filter(a=>a.id!==selected);setItems(rest);setSelected(rest[0]?.id||'');setDeleting(false);}):setDeleting(true)}>{deleting?'Подтвердить удаление':'Удалить шаблон'}</button></nav>
        </>:<p>Сборок пока нет. Сохраните первый щит из проекта.</p>}
    </fieldset>
    {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
    <small>Шаблоны хранятся в этом браузере для этого адреса сайта. Давление вводов задайте заново в другой квартире. Внешние сети, автоматика и акты не копируются.</small>
  </dialog>;
}
