import {useState} from 'react';
import {partitionAnchorage,validateAnchorage} from './partitionAnchorage.js';
import {editWall} from './planGeometry.js';
export default function PartitionAnchorageEditor({wall,geometry,apply}){
  const [draft,setDraft]=useState(wall.frameAssembly.anchorage||{stockLengthMm:3000,stepMm:1000,endMm:50,fastener:'',source:'',floorBase:'',ceilingBase:''});
  const [error,setError]=useState('');const report=partitionAnchorage(wall,geometry.height,geometry.openings);
  return <section><h4>Крепление ПН к основанию</h4><p className="pe-hint">Шаг ≤1000 мм и минимум три крепления на каждый отрезок ПН. Длина заготовки и отступы — ваши проектные параметры; тип крепежа не подбирается автоматически.</p><form onSubmit={e=>{e.preventDefault();try{const anchorage=validateAnchorage(draft);apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,anchorage}}));setError('');}catch(err){setError(err.message);}}}>
    {Object.entries({stockLengthMm:'Длина заготовки ПН, мм',stepMm:'Максимальный шаг, мм',endMm:'Отступ от конца, мм',floorBase:'Основание пола',ceilingBase:'Основание сверху (не подвесной потолок)',fastener:'Крепёж / артикул',source:'Документ подбора крепежа'}).map(([k,label])=><label key={k} className="pe-field"><span>{label}</span><input name={`anchor-${k}`} required type={k.endsWith('Mm')?'number':'text'} step="any" value={draft[k]} onChange={e=>setDraft(d=>({...d,[k]:k.endsWith('Mm')?Number(e.target.value):e.target.value}))}/></label>)}
    <button className="vw-button">Сохранить крепление ПН</button>
    <button type="button" className="vw-button" onClick={()=>{setDraft(wall.frameAssembly.anchorage||{stockLengthMm:3000,stepMm:1000,endMm:50,fastener:'',source:'',floorBase:'',ceilingBase:''});setError('');}}>Отменить ввод крепления</button>
    {wall.frameAssembly.anchorage&&<button type="button" className="vw-button" onClick={()=>apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,anchorage:undefined}}))}>Убрать крепление ПН</button>}{error&&<p role="alert">{error}</p>}
  </form><p>{report.quantity===null?'Количество не определено':`Позиции крепежа: ${report.quantity} шт. · отрезки ПН: ${report.pieces.length} · лента под ПН: ${report.tapeLengthM.toFixed(2)} м (без запаса).`}</p>
  {report.quantity!==null&&<svg role="img" aria-label="Отрезки ПН и позиции креплений" viewBox="0 0 400 80" style={{width:'100%',background:'#12212a'}}>
    {report.pieces.map(p=>{const scale=380/(Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1)*1000);return <line key={p.id} x1={10+p.fromMm*scale} x2={10+p.toMm*scale} y1={p.base==='floor'?60:20} y2={p.base==='floor'?60:20} stroke="#a3b6c3" strokeWidth="3"/>;})}
    {report.anchors.map(a=><circle key={a.id} cx={10+(a.point[2]+Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1)/2)*380/Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1)} cy={a.base==='floor'?60:20} r="3" fill="#64e4b1"/>)}
  </svg>}{report.quantity!==null&&<p className="pe-hint">Верхний ряд — перекрытие; нижний — пол. Разрыв снизу соответствует двери.</p>}
  {report.warnings.map(w=><p className="pe-hint" key={w}>{w}</p>)}</section>;
}
