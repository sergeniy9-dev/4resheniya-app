import {useState} from 'react';
import {editWall} from './planGeometry.js';
import {UA_SCREW_SOURCE,validateUaScrews,uaSheathingScrews} from './partitionUaScrews.js';
export default function PartitionUaScrewEditor({wall,geometry,node,apply}){
 const blank={product:'TB25',stepMm:250,edgeMm:15,source:''};
 const [draft,setDraft]=useState(node.sheathingFixing||blank),[error,setError]=useState('');
 const model=uaSheathingScrews(wall,geometry.height,geometry.openings,[node])[0];
 const save=value=>apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,openingNodes:wall.frameAssembly.openingNodes.map(n=>n.openingId===node.openingId?{...n,sheathingFixing:value}:n)}}));
 return <details><summary>Обшивка → UA · шурупы</summary><p className="pe-hint">TB25 с высверливающим концом для стали до 2 мм. Один лист 12,5 мм. Только две стойки проёма, не полный расчёт обшивки.</p><a href={UA_SCREW_SOURCE} target="_blank" rel="noreferrer">Карточка изделия КНАУФ</a>
 <form onSubmit={e=>{e.preventDefault();try{save(validateUaScrews(draft));setError('');}catch(err){setError(err.message);}}}>
 <label className="pe-field"><span>Изделие</span><select name="ua-product" value={draft.product} onChange={e=>setDraft({...draft,product:e.target.value})}><option value="TB25">КНАУФ TB25 · 25 мм</option></select></label>
 {Object.entries({stepMm:'Шаг по вертикали, мм',edgeMm:'Отступ от кромки, мм',source:'Документ монтажного узла'}).map(([k,label])=><label className="pe-field" key={k}><span>{label}</span><input name={`ua-${k}`} required type={k==='source'?'text':'number'} value={draft[k]} onChange={e=>setDraft({...draft,[k]:k==='source'?e.target.value:Number(e.target.value)})}/></label>)}
 <button className="vw-button">Сохранить крепёж обшивки UA</button><button type="button" className="vw-button" onClick={()=>{setDraft(node.sheathingFixing||blank);setError('');}}>Отменить ввод крепежа UA</button>{node.sheathingFixing&&<button type="button" className="vw-button" onClick={()=>save(undefined)}>Убрать крепёж обшивки UA</button>}{error&&<p role="alert">{error}</p>}</form>
 <p>{model.quantity===null?'Количество не определено':`TB25: ${model.quantity} шт. на двух сторонах`}</p>{model.warnings.map(w=><p className="pe-hint" key={w}>{w}</p>)}
 {model.quantity!==null&&[-1,1].map(side=><svg key={side} aria-label={`Крепёж UA: сторона ${side}`} role="img" viewBox={`0 0 ${Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1)} ${geometry.height}`} style={{width:'100%',maxHeight:180}}>{model.positions.filter(s=>s.side===side).map(s=><circle key={s.id} cx={s.point[2]+Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1)/2} cy={geometry.height-s.point[1]} r=".016" fill="#64e4b1"/>)}</svg>)}
 </details>;
}
