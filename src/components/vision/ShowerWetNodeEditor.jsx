import {emptyWetNode,WET_EDGES} from './showerWetNode.js';
import ShowerNumberInput from './ShowerNumberInput.jsx';

const fmt=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:3}):'не определено';
export default function ShowerWetNodeEditor({draft,result,onChange,inputEpoch}){
 const n=draft.wetNode,r=result.wetNode;
 const patch=value=>onChange({...n,...value});
 const drain=value=>patch({drain:{...n.drain,...value}});
 const number=(name,label,value,update,max)=><label className="vw-field" key={name}><span>{label}</span><ShowerNumberInput key={inputEpoch} name={'wet-'+name} value={value??''} step="any" min="0.001" max={max} onValue={text=>{if(text===''||Number.isFinite(Number(text)))update(text===''?null:Number(text));}}/></label>;
 if(!n)return <div className="shower-wet-start"><p>Примыкания и монтажный узел трапа пока не описаны.</p><button type="button" className="vw-button" data-testid="wet-add" onClick={()=>onChange(emptyWetNode())}>+ Примыкания и узел трапа</button></div>;
 return <details className="shower-wet-editor" open data-testid="shower-wet-editor"><summary>Гидроизоляция и монтажный узел</summary>
  <p>Данные относятся к черновику. Видно, что задано, что не помещается и что ещё неизвестно. Это не разрешение на монтаж.</p>
  <div className="shower-wet-edges" aria-label="Стороны примыкания к стенам">{r.edges.map(e=><button type="button" key={e.key} className="vw-button" aria-pressed={n.edges.includes(e.key)} disabled={!e.contact&&!n.edges.includes(e.key)} data-testid={'wet-edge-'+e.key} onClick={()=>patch({edges:n.edges.includes(e.key)?n.edges.filter(k=>k!==e.key):[...n.edges,e.key]})}><strong>{WET_EDGES[e.key]}</strong><small>{e.contact?'Стена · '+fmt(e.lengthM)+' м':'Нет контакта со стеной'}</small></button>)}</div>
  <button type="button" className="vw-button" data-testid="wet-sketch" onClick={()=>onChange({...n,edges:r.edges.filter(e=>e.contact).map(e=>e.key),heightMm:200,bandFloorMm:20,bandWallMm:30,drain:{...n.drain,lengthMm:Math.max(100,draft.widthM*1000-80),widthMm:20,flangeMm:15}})}>Использовать эскиз размеров · не монтажный подбор</button>
  <p className="vw-muted">Эскиз задаёт только условную геометрию. Изделия, источник, нахлёст и применимость остаются неизвестными. Свободные края не превращаются в стены.</p>
  {number('height','Заход на стену от чистого пола, мм',n.heightMm,v=>patch({heightMm:v}),3000)}
  {n.heightMm!==null&&<input type="range" min="1" max="3000" step="1" aria-label="Высота захода гидроизоляции" value={n.heightMm} onChange={e=>patch({heightMm:Number(e.target.value)})}/>}
  <label className="vw-field"><span>Материал гидроизоляции</span><input name="wet-material" maxLength={500} value={n.material} onChange={e=>patch({material:e.target.value})}/></label>
  <label className="vw-field"><span>Источник системы / проектный узел</span><input name="wet-source" maxLength={500} value={n.source} onChange={e=>patch({source:e.target.value})}/></label>
  <details className="floor-stack-exact"><summary>Лента и внутренние углы</summary>
   <label className="vw-field"><span>Изделие ленты</span><input name="wet-bandProduct" maxLength={500} value={n.bandProduct} onChange={e=>patch({bandProduct:e.target.value})}/></label>
   {number('bandFloor','Полка ленты по полу, мм',n.bandFloorMm,v=>patch({bandFloorMm:v}),500)}
   {number('bandWall','Полка ленты по стене, мм',n.bandWallMm,v=>patch({bandWallMm:v}),500)}
   <label className="vw-field"><span>Изделие внутреннего угла</span><input name="wet-cornerProduct" maxLength={500} value={n.cornerProduct} onChange={e=>patch({cornerProduct:e.target.value})}/></label>
  </details>
  <details className="floor-stack-exact"><summary>Корпус, фланец и манжета трапа</summary>
   <p>Пока один линейный трап: по центру X, ось в 35 мм от минимального Z. Корпус ограничен уже заданной глубиной {draft.drainDepthMm} мм. Настенный и согнутый фланцы не поддержаны.</p>
   {[['length','Длина корпуса, мм','lengthMm',5000],['width','Ширина корпуса, мм','widthMm',1000],['flange','Плоский фланец вокруг корпуса, мм','flangeMm',500],['lap','Проектный нахлёст манжеты, мм','minLapMm',500]].map(([id,label,key,max])=>number(id,label,n.drain[key],v=>drain({[key]:v}),max))}
   {[['product','Изделие трапа'],['sealProduct','Манжета / комплект сопряжения'],['source','Источник монтажного узла трапа']].map(([key,label])=><label className="vw-field" key={key}><span>{label}</span><input name={'wet-drain-'+key} maxLength={500} value={n.drain[key]} onChange={e=>drain({[key]:e.target.value})}/></label>)}
  </details>
  <svg className="shower-wet-plan" viewBox={`-.06 -.06 ${draft.widthM+.12} ${draft.depthM+.12}`} role="img" aria-label="План примыканий и фланца трапа">
   <rect width={draft.widthM} height={draft.depthM} fill="#284c58" stroke="#7a9ba4" strokeWidth=".008"/>
   {r.upstands.map(e=><line key={e.key} x1={e.a.x-draft.x} y1={e.a.z-draft.z} x2={e.b.x-draft.x} y2={e.b.z-draft.z} stroke="#68c7e1" strokeWidth=".025"/>)}
   {r.drain&&<><rect x={r.drain.bounds.minX} y={r.drain.bounds.minZ} width={r.drain.lengthM+2*r.drain.flangeM} height={r.drain.widthM+2*r.drain.flangeM} fill={r.errors.length?'#a65c51':'#609eaa'}/><rect x={r.drain.cx-r.drain.lengthM/2} y={r.drain.cz-r.drain.widthM/2} width={r.drain.lengthM} height={r.drain.widthM} fill="#19242b"/></>}
  </svg>
  <div data-testid="wet-status" data-status={r.status} role="status"><strong>{r.status==='error'?'Конфликт геометрии':r.status==='geometry-checked'?'Геометрия узла задана · монтаж не подтверждён':'Недостаточно данных узла'}</strong>{[...r.errors,...r.unknown].map(m=><p key={m}>{m}</p>)}</div>
  <details className="floor-stack-calculations"><summary>Количества узла · без повторного объёма пола</summary>
   <p>Наклонная поверхность пола: {fmt(r.quantities.floorAreaM2)} м². Это площадь уже существующего слоя, не дополнительный материал.</p>
   <p>Заходы на стены: {fmt(r.quantities.wallAreaM2)} м². Лента по оси: {fmt(r.quantities.bandLengthM)} м. Углы: {fmt(r.quantities.cornerCount)} шт. Трап: {fmt(r.quantities.drainCount)} шт. Манжета: {fmt(r.quantities.collarCount)} шт.</p>
   {r.warnings.map(m=><p key={m}>{m}</p>)}
  </details>
  <button type="button" className="vw-button" onClick={()=>onChange(undefined)}>Убрать описание узла из черновика</button>
 </details>;
}
