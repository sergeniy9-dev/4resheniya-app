import {useEffect,useMemo,useRef,useState} from 'react';
import {editEquipment,equipmentDimensions,equipmentPort,equipmentPorts,isWaterManifold} from './equipmentModel.js';
import {insertServicePoint,serviceLength} from './servicesModel.js';
import {insertWaterAssembly,layBasinWaterRoute,moveWaterAssemblyPoint} from './waterAssembly.js';
import {orthogonalRoutePoints} from './orthogonalRoutes.js';
import WaterNetworkControls from './WaterNetworkControls.jsx';
import './WaterAssemblyEditor.css';
import {isDeleteKey,isEditingTarget} from './editorKeyboard.js';

const colors={'pipe-cws':'#56b7ef','pipe-hws':'#f28a7d'};
const families=[['water-meter','Счётчик'],['pressure-reducer','Редуктор'],['check-valve','Обратный клапан'],['pressure-gauge','Манометр'],['flush-filter','Промывной фильтр']];
const waterLabels={'pipe-cws':'ХВС','pipe-hws':'ГВС'};
const portKey=(equipmentId,portId)=>JSON.stringify([equipmentId,portId]);

export default function WaterAssemblyEditor({project,apply,onChange,onClose,onInspect,undo,redo,canUndo,canRedo}) {
 const anchors=project.equipment.filter(e=>e.type==='water-cabinet-back');
 const [anchorId,setAnchorId]=useState(anchors[0]?.id||project.equipment.find(e=>e.type.startsWith('water-'))?.id);
 const anchor=project.equipment.find(e=>e.id===anchorId),angle=(anchor?.rotation||0)*Math.PI/180;
 const [selected,setSelected]=useState(null),[family,setFamily]=useState('water-meter'),[preview,setPreview]=useState(null),[error,setError]=useState(''),[drag,setDrag]=useState(null);
 const [system,setSystem]=useState('all');
 const [run,setRun]=useState(null);
 const [zoom,setZoom]=useState(1),[center,setCenter]=useState([500,355]),[pan,setPan]=useState(false);
 const svg=useRef(null),gesture=useRef(null),properties=useRef(null);
 useEffect(()=>{const stop=()=>{gesture.current=null;setDrag(null);};window.addEventListener('blur',stop);return()=>window.removeEventListener('blur',stop);},[]);
 const cos=Math.cos(angle),sin=Math.sin(angle),origin=anchor?.position||[0,0,0];
 const local=p=>[(p[0]-origin[0])*cos+(p[2]-origin[2])*sin,p[1],-(p[0]-origin[0])*sin+(p[2]-origin[2])*cos];
 const world=(u,y,depth)=>[origin[0]+u*cos-depth*sin,y,origin[2]+u*sin+depth*cos];
 const span=Math.max(3.5,(anchor?equipmentDimensions(anchor)[0]:2)+1),scale=780/span;
 const screen=p=>{const [u,y]=local(p);return [500+u*scale,640-y*scale];};
 const near=p=>{const [u,,depth]=local(p);return Math.abs(u)<span*.6&&Math.abs(depth)<1;};
 const localEquipment=project.equipment.filter(e=>e.id!==anchorId&&near(e.position)&&equipmentPorts(e).some(p=>['cws','hws'].includes(p.system)));
 const localIds=new Set(localEquipment.map(e=>e.id));
 const routes=project.routes.filter(r=>colors[r.kind]&&(system==='all'||r.kind===system)&&(localIds.has(r.sourcePort?.equipmentId)||localIds.has(r.destinationPort?.equipmentId)||r.points.some(near)));
 const route=project.routes.find(r=>r.id===selected?.id&&selected.type==='route');
 const item=project.equipment.find(e=>e.id===selected?.id&&selected.type==='equipment');
 const shown=preview?.project||project;
 const displayRoutes=shown.routes.filter(r=>routes.some(old=>old.id===r.id)||preview&&r.id===preview.tailId);
 const selectedIndex=drag?.index??null;
 const pick=value=>{setSelected(value);setPreview(null);setError('');properties.current?.scrollTo({top:0});};
 const basins=localEquipment.filter(e=>e.type==='basin');
 const outlets=(kind,replacing)=>localEquipment.filter(e=>isWaterManifold(e.type)).flatMap(e=>
  equipmentPorts(e).filter(p=>p.system===kind.slice(5)&&/^(cws|hws)-\d+$/.test(p.id)).map(p=>{
   const key=portKey(e.id,p.id);
   return {...p,key,occupied:project.routes.some(r=>r.id!==replacing&&
    [r.sourcePort,r.destinationPort].some(ref=>ref&&portKey(ref.equipmentId,ref.portId)===key))};
  }));
 const startRun=(kind,basinId)=>{
  const basin=basins.find(e=>e.id===basinId);
  if(!basin)return;
  const current=project.routes.find(r=>r.kind===kind&&r.destinationPort?.equipmentId===basin.id&&
   r.destinationPort.portId===kind.slice(5));
  const options=outlets(kind,current?.id).filter(p=>!p.occupied);
  const from=options.find(p=>p.equipmentId===current?.sourcePort?.equipmentId&&p.id===current?.sourcePort?.portId)||options[0];
  const destination=equipmentPort(basin,kind.slice(5));
  const depthPoint=current?.points[2]||from?.point||destination.point;
  pick(null);
  setRun({kind,basinId,sourceKey:from?.key||'',replaceId:current?.id,bends:[],
   depthMm:String(Math.round(local(depthPoint)[2]*1000)),diameterMm:String(current?.diameterMm||16),
   material:current?.material||'Трубопровод · образец'});
  setPan(false);
 };
 const runOutlets=run?outlets(run.kind,run.replaceId):[];
 const runFrom=runOutlets.find(p=>p.key===run?.sourceKey&&!p.occupied);
 const runBasin=basins.find(e=>e.id===run?.basinId);
 const runTo=runBasin&&equipmentPort(runBasin,run.kind.slice(5));
 const runPath=runFrom&&runTo?orthogonalRoutePoints([runFrom.point,...run.bends,runTo.point]):null;
 const updateRun=patch=>setRun(current=>({...current,...patch}));
 const cursorAt=event=>{
  const point=svg.current.createSVGPoint();
  point.x=event.clientX;
  point.y=event.clientY;
  return point.matrixTransform(svg.current.getScreenCTM().inverse());
 };
 const addBend=event=>{
  if(!run||pan)return;
  event.stopPropagation();
  if(!runFrom||!runTo)return;
  if(run.bends.length>=64){setError('Допускается до 64 точек подводки.');return;}
  const cursor=cursorAt(event),y=Math.round((640-cursor.y)/scale*100)/100;
  if(y<0||y>project.geometry.height){setError('Выберите точку между полом и верхом помещения.');return;}
  if(!run.depthMm.trim()||!Number.isFinite(Number(run.depthMm))){setError('Укажите отступ в миллиметрах.');return;}
  const u=Math.round((cursor.x-500)/scale*100)/100;
  updateRun({bends:[...run.bends,world(u,y,Number(run.depthMm)/1000)]});
  setError('');
 };
 const stage=()=>{try{const tailId='service-route-'+crypto.randomUUID();const result=insertWaterAssembly(project,route.id,`water-${family}-${route.kind.slice(5)}`,'equipment-'+crypto.randomUUID(),tailId);setPreview({...result,tailId});setError('');}catch(e){setError(e.message);}};
 const commit=operation=>{const success=apply(operation);if(success){setError('');setPreview(null);}return success;};
 const finishRun=()=>{
  if(!runFrom||!runTo||!run.bends.length)return;
  const id=run.replaceId||'service-route-'+crypto.randomUUID();
  if(commit(()=>layBasinWaterRoute(project,{
   kind:run.kind,basinId:run.basinId,source:{equipmentId:runFrom.equipmentId,portId:runFrom.id},
   bends:run.bends,diameterMm:Number(run.diameterMm),material:run.material,replaceId:run.replaceId,id,
  }))){
   setRun(null);
   setSystem(run.kind);
   setSelected({type:'route',id});
  }
 };
 const handleMove=event=>{
  if(!gesture.current)return;
  if(gesture.current.type==='pan'){
   const {client,startCenter}=gesture.current,box=svg.current.getBoundingClientRect();
   const units=Math.max(1000/zoom/box.width,710/zoom/box.height);
   setCenter([startCenter[0]-(event.clientX-client[0])*units,startCenter[1]-(event.clientY-client[1])*units]);return;
  }
  if(gesture.current.type==='equipment'&&Math.hypot(event.clientX-gesture.current.client[0],event.clientY-gesture.current.client[1])<4)return;
  const p=cursorAt(event);
  const {start,index,routeId,type,itemId,grab}=gesture.current,u=Math.round((p.x-500-(grab?.[0]||0))/scale*100)/100,y=Math.round((640-p.y+(grab?.[1]||0))/scale*100)/100,depth=local(start)[2];
  setDrag({type,itemId,index,routeId,point:world(u,y,depth)});
 };
 const dragResult=useMemo(()=>{if(!drag)return null;try{return {project:drag.type==='equipment'?editEquipment(project,drag.itemId,{position:drag.point}):moveWaterAssemblyPoint(project,drag.routeId,drag.index,drag.point)};}catch(e){return {error:e.message};}},[project,drag]);
 const dragProject=dragResult?.project;
 const activeRoutes=dragProject?displayRoutes.map(r=>dragProject.routes.find(next=>next.id===r.id)||r):displayRoutes;
 const clearTransient=()=>{gesture.current=null;setDrag(null);setPreview(null);setRun(null);};
 return <section className="wa-editor" aria-label="Монтаж воды спереди" onKeyDown={event=>{
  if(isEditingTarget(event.target))return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();clearTransient();}
  if(isDeleteKey(event)){event.preventDefault();event.stopPropagation();setError('Для удаления откройте свойства выбранной детали или трубы. Подключения нужно проверить перед удалением.');}
  if((event.ctrlKey||event.metaKey)&&['z','y'].includes(event.key.toLowerCase()))clearTransient();
 }}>
  <header className="wa-header"><div><span>МОНТАЖ ВОДЫ</span><h3>Щит спереди</h3><p>Прокладывайте подводки и перетаскивайте изгибы прямо на чертеже.</p></div><button className="vw-button" onClick={()=>{clearTransient();if(route)onInspect({type:'route',id:route.id});else onClose();}}>Вернуться к плану</button></header>
  <div className="wa-toolbar">
   {anchors.length>1&&<label>Щит<select value={anchorId} onChange={e=>{clearTransient();setAnchorId(e.target.value);pick(null);}}>{anchors.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
   {basins.length>0&&<button className="vw-button vw-button-primary" aria-expanded={Boolean(run)} onClick={()=>run?clearTransient():startRun(system==='all'?'pipe-cws':system,basins[0].id)}>{run?'Закрыть черновик':'Проложить к умывальнику'}</button>}
   <label>Система<select aria-label="Система монтажного вида" disabled={Boolean(run)} value={system} onChange={e=>{setSystem(e.target.value);pick(null);}}><option value="all">ХВС + ГВС</option><option value="pipe-cws">Только ХВС</option><option value="pipe-hws">Только ГВС</option></select></label>
   <button className="vw-button" disabled={!canUndo} onClick={()=>{clearTransient();undo();}}>Отменить монтаж</button><button className="vw-button" disabled={!canRedo} onClick={()=>{clearTransient();redo();}}>Повторить монтаж</button>
   <button className="vw-button" aria-label="Приблизить щит" disabled={zoom>=4} onClick={()=>setZoom(z=>Math.min(4,z*1.4))}>＋</button><button className="vw-button" aria-label="Отдалить щит" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z/1.4))}>−</button><button className="vw-button" aria-pressed={pan} onClick={()=>setPan(p=>!p)}>Двигать вид</button><button className="vw-button" onClick={()=>{setZoom(1);setCenter([500,355]);setPan(false);}}>Весь щит</button>
   <span>Сетка 10 см · перемещение 1 см</span>
  </div>
  <div className="wa-body"><div className="wa-canvas">
   <svg ref={svg} viewBox={`${center[0]-500/zoom} ${center[1]-355/zoom} ${1000/zoom} ${710/zoom}`} role="group" aria-label="Водяной щит — вид спереди" className={run&&!pan?'wa-drawing':undefined} onClickCapture={addBend} onPointerDownCapture={event=>{if(!pan)return;event.preventDefault();event.stopPropagation();gesture.current={type:'pan',client:[event.clientX,event.clientY],startCenter:center};svg.current.setPointerCapture(event.pointerId);}} onPointerMove={handleMove} onPointerUp={()=>{if(drag&&dragProject)commit(()=>dragProject);else if(dragResult?.error)setError(dragResult.error);gesture.current=null;setDrag(null);}} onPointerCancel={()=>{gesture.current=null;setDrag(null);}}>
    <defs><pattern id="water-assembly-grid" width={scale*.1} height={scale*.1} patternUnits="userSpaceOnUse"><path d={`M ${scale*.1} 0 H 0 V ${scale*.1}`} fill="none" stroke="#d6e1e6" strokeWidth=".7"/></pattern><clipPath id="water-assembly-clip"><rect width="1000" height="710"/></clipPath></defs>
    <g clipPath="url(#water-assembly-clip)"><rect width="1000" height="710" fill="#edf3f5"/><rect width="1000" height="710" fill="url(#water-assembly-grid)"/>
    {anchor&&(()=>{const size=equipmentDimensions(anchor),[x,y]=screen([origin[0],origin[1]+size[1],origin[2]]);return <rect x={x-size[0]*scale/2} y={y} width={size[0]*scale} height={size[1]*scale} rx="8" fill="#c4cfc9" fillOpacity=".5" stroke="#9daea5"/>;})()}
    {[0,.5,1,1.5,2].map(y=><g key={y}><line x1="0" x2="1000" y1={640-y*scale} y2={640-y*scale} stroke="#afc0c7" strokeDasharray="4 8"/><text x="12" y={630-y*scale} fontSize="14" fill="#526a76">{y.toFixed(1)} м</text></g>)}
    {activeRoutes.map(r=><g key={r.id} role="button" tabIndex={run?-1:0} aria-label={'Выбрать трубу: '+r.name} opacity={run?.replaceId===r.id ? .28 : 1} onClick={()=>!run&&pick({type:'route',id:r.id})} onKeyDown={e=>{if(!run&&['Enter',' '].includes(e.key)){e.preventDefault();pick({type:'route',id:r.id});}}}><title>{r.name}</title><polyline points={r.points.map(p=>screen(p).join(',')).join(' ')} stroke={r.id===route?.id?'#c3903c':colors[r.kind]} strokeWidth={r.id===route?.id?7:4} fill="none"/><polyline points={r.points.map(p=>screen(p).join(',')).join(' ')} stroke="transparent" strokeWidth="18" fill="none"/></g>)}
    {[...localEquipment.map(e=>dragProject?.equipment.find(next=>next.id===e.id)||e),...(preview?[preview.item]:[])].map((e,index)=>{
     const [w,h]=equipmentDimensions(e),[x,y]=screen([e.position[0],e.position[1]+h,e.position[2]]),pins=equipmentPorts(e),portXs=pins.map(p=>screen(p.point)[0]),width=Math.max(w*scale,Math.max(...portXs)-Math.min(...portXs));
     return <g key={e.id} role="button" tabIndex={run?-1:0} aria-label={'Выбрать деталь: '+e.name}
      onClick={()=>{if(!preview&&!run)pick({type:'equipment',id:e.id});}}
      onKeyDown={event=>{if(!run&&['Enter',' '].includes(event.key)){event.preventDefault();if(!preview)pick({type:'equipment',id:e.id});}}}
      onPointerDown={event=>{
       if(preview||pan||run)return;event.preventDefault();event.stopPropagation();
       const p=svg.current.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const cursor=p.matrixTransform(svg.current.getScreenCTM().inverse()),base=screen(e.position);
       gesture.current={type:'equipment',itemId:e.id,start:e.position,client:[event.clientX,event.clientY],grab:[cursor.x-base[0],cursor.y-base[1]]};event.currentTarget.setPointerCapture(event.pointerId);
      }} opacity={preview&&e.id===preview.item.id? .75:1}>
      <title>{e.name}</title><rect x={x-width/2} y={y} width={width} height={h*scale} rx="5" stroke={item?.id===e.id?'#9d7227':'#7a8d91'} strokeWidth="2" fill={preview&&e.id===preview.item.id?'#c0ead6':'#faf5e9'}/>
      <text x={x} y={y+h*scale/2+5} textAnchor="middle" fontSize="14" fill="#334f59">{e.type.includes('water-meter')?'м³':index+1}</text>
      {pins.filter(p=>['cws','hws'].includes(p.system)).map(p=>{const [px,py]=screen(p.point);return <circle key={p.id} cx={px} cy={py} r="4" fill={colors['pipe-'+p.system]}/>;})}
     </g>;
    })}
    {runPath&&<g pointerEvents="none" aria-hidden="true">
     <polyline points={runPath.map(p=>screen(p).join(',')).join(' ')} stroke={colors[run.kind]} strokeWidth="6" strokeDasharray="9 6" fill="none"/>
     {[runFrom.point,...run.bends,runTo.point].map((point,index)=>{
      const [x,y]=screen(point),label=index===0?'Выход':index===run.bends.length+1?'Умывальник':index;
      return <g key={index}><circle cx={x} cy={y} r="6" fill="#fff" stroke="#365365" strokeWidth="2"/><text x={x+9} y={y-8} fontSize="14" fill="#133c51">{label}</text></g>;
     })}
    </g>}
    {route&&!preview&&(dragProject?.routes.find(r=>r.id===route.id)||route).points.map((p,i)=>{if(!i||i===route.points.length-1)return null;const [x,y]=screen(p);return <circle key={i} role="button" tabIndex="0" aria-label={'Узел трубы '+(i+1)} cx={x} cy={y} r={selectedIndex===i?10:7} stroke="#a57932" strokeWidth="2" fill="#fff7de" style={{cursor:'grab'}} onPointerDown={e=>{e.preventDefault();e.stopPropagation();gesture.current={start:p,index:i,routeId:route.id};setDrag({point:p,index:i,routeId:route.id});e.currentTarget.setPointerCapture(e.pointerId);}}/>;})}
    </g>
   </svg><p className="wa-caption">{dragResult?.error|| (preview?'Предпросмотр — проект ещё не изменён':pan?'Перетаскивайте чертёж для перемещения вида':run?'Нажимайте на чертеже, чтобы поставить точки подводки':route?route.name:item?item.name:'Выберите деталь или трубу на щите либо в списке справа')}</p>
  </div><aside className="wa-properties" ref={properties}>
   {error&&<p className="pe-error" role="alert">{error}</p>}
   {run?<div className="wa-run" aria-label="Подводка к умывальнику">
    <h3>Подводка к умывальнику</h3>
    <label className="pe-field">Тип подводки<select value={run.kind} onChange={e=>startRun(e.target.value,run.basinId)}>
     {Object.entries(waterLabels).map(([kind,label])=><option key={kind} value={kind}>{label}</option>)}
    </select></label>
    {basins.length>1&&<label className="pe-field">Умывальник<select value={run.basinId} onChange={e=>startRun(run.kind,e.target.value)}>
     {basins.map(basin=><option key={basin.id} value={basin.id}>{basin.name}</option>)}
    </select></label>}
    <label className="pe-field">Выход коллектора<select value={run.sourceKey} onChange={e=>updateRun({sourceKey:e.target.value})}>
     <option value="" disabled>Выберите выход</option>
     {runOutlets.map(p=><option key={p.key} value={p.key} disabled={p.occupied}>{p.label}{p.occupied?' · занят':''}</option>)}
    </select></label>
    <label className="pe-field">Отступ точки вперёд от щита, мм<input type="number" step="10" value={run.depthMm} onChange={e=>updateRun({depthMm:e.target.value})}/></label>
    <div className="wa-run-fields">
     <label className="pe-field">Материал<input maxLength="160" value={run.material} onChange={e=>updateRun({material:e.target.value})}/></label>
     <label className="pe-field">Диаметр, мм<input type="number" min="5" max="500" value={run.diameterMm} onChange={e=>updateRun({diameterMm:e.target.value})}/></label>
    </div>
    <p aria-live="polite">{runPath?<>Длина {serviceLength({points:runPath}).toFixed(2)} м · точек изгиба {run.bends.length}</>:'Выберите свободный выход коллектора.'}</p>
    {run.replaceId&&<p>При подтверждении изменится существующая подводка к этому умывальнику.</p>}
    <button className="vw-button vw-button-primary" disabled={!runPath||!run.bends.length} onClick={finishRun}>{run.replaceId?'Заменить подводку':'Проложить подводку'}</button>
    <button className="vw-button" disabled={!run.bends.length} onClick={()=>updateRun({bends:run.bends.slice(0,-1)})}>Убрать последнюю точку</button>
    <button className="vw-button" onClick={()=>{setRun(null);setError('');}}>Отменить подводку</button>
   </div>:route?<><h3>{route.name}</h3><p>{(serviceLength(route)*1000).toFixed(0)} мм · {route.kind==='pipe-cws'?'ХВС':'ГВС'}</p>
    <label className="pe-field">Вставить в трубу<select value={family} onChange={e=>{setFamily(e.target.value);setPreview(null);}}>{families.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    {!preview?<button className="vw-button vw-button-primary" onClick={stage}>Показать монтаж детали</button>:<><p>Деталь и две подключённые трубы. Смещение по высоте: {Math.round(preview.offset*1000)} мм.</p><button className="vw-button vw-button-primary" onClick={()=>{if(commit(()=>insertWaterAssembly(project,route.id,preview.item.type,preview.item.id,preview.tailId,{offset:preview.offset}).project))setSelected({type:'equipment',id:preview.item.id});}}>Подтвердить монтаж</button><button className="vw-button" onClick={()=>setPreview(null)}>Отменить предпросмотр</button></>}
    {!preview&&<><h4>Подводка</h4><p>Тяните светлые узлы на чертеже. Высота и горизонтальное положение меняются вместе; концы остаются у приборов.</p><button className="vw-button" onClick={()=>commit(()=>insertServicePoint(project,route.id,Math.floor((route.points.length-2)/2)))}>Добавить узел подводки</button><button className="vw-button" onClick={()=>onInspect({type:'route',id:route.id})}>Точные координаты и глубина</button></>}
   </>:item?<><h3>{item.name}</h3><WaterNetworkControls project={project} item={item} onChange={onChange}/><button className="vw-button" onClick={()=>onInspect({type:'equipment',id:item.id})}>Все свойства детали</button></>:<><h3>Собирайте прямо на щите</h3><p>Сначала выберите трубу. Деталь встанет с подводками и подключениями; перед сохранением вы увидите результат.</p></>}
   {!run&&<><details><summary>Детали щита · {localEquipment.length}</summary><div className="wa-list">{localEquipment.map((e,i)=><button key={e.id} onClick={()=>pick({type:'equipment',id:e.id})}>{i+1}. {e.name}</button>)}</div></details>
   <h4>Трубы рядом со щитом</h4><div className="wa-list">{routes.map(r=><button key={r.id} aria-pressed={r.id===route?.id} onClick={()=>pick({type:'route',id:r.id})}><i style={{background:colors[r.kind]}}/>{r.name}</button>)}</div></>}
   <p className="wa-note">Вид спереди скрывает глубину. Проверяйте её и пересечения труб в 3D. Радиусы изгиба, фитинги и монтажные зазоры пока не подбираются.</p>
  </aside></div>
 </section>;
}
