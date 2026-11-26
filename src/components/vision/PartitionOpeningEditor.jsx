import {useState} from 'react';
import {editWall} from './planGeometry.js';
import {validateOpeningNodes,partitionOpeningNodes} from './partitionOpeningNodes.js';
import PartitionBracketEditor from './PartitionBracketEditor.jsx';
import PartitionUaScrewEditor from './PartitionUaScrewEditor.jsx';
function NodeForm({wall,geometry,opening,apply}){
 const saved=wall.frameAssembly.openingNodes?.find(n=>n.openingId===opening.id);
 const [mass,setMass]=useState(saved?.massKg||''),[source,setSource]=useState(saved?.source||''),[returns,setReturns]=useState(saved?.returnMm||150),[error,setError]=useState('');
 return <form data-testid="opening-node-form" onSubmit={e=>{e.preventDefault();try{const openingNodes=validateOpeningNodes([...(wall.frameAssembly.openingNodes||[]).filter(n=>n.openingId!==opening.id),{...saved,openingId:opening.id,jamb:'ua',massKg:Number(mass),returnMm:Number(returns),source}]);apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,openingNodes}}));}catch(err){setError(err.message);}}}>
 <h4>Проём {opening.id} · {(opening.width*1000).toFixed(0)} × {(opening.height*1000).toFixed(0)} мм</h4>
 <p className="pe-hint">UA выбран явно. Допустимость по массе/ширине не подтверждена автоматически.</p>
 {[[mass,setMass,'Масса полотна, кг','number'],[returns,setReturns,'Отгиб перемычки, мм','number'],[source,setSource,'Документ узла / проектное решение','text']].map(([value,setter,label,type])=><label className="pe-field" key={label}><span>{label}</span><input required type={type} step="any" value={value} onChange={e=>setter(e.target.value)}/></label>)}
 <button className="vw-button">Сохранить UA-узел проёма</button>{saved&&<button type="button" className="vw-button" onClick={()=>apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,openingNodes:wall.frameAssembly.openingNodes.filter(n=>n.openingId!==opening.id)}}))}>Убрать UA-узел</button>}{error&&<p role="alert">{error}</p>}
 </form>;
}
export default function PartitionOpeningEditor({wall,geometry,apply}){
 const doors=geometry.openings.filter(o=>o.wallId===wall.id&&o.type==='door'),nodes=partitionOpeningNodes(wall,geometry.height,geometry.openings);
 if(!doors.length&&!nodes.length)return null;
 return <section><h4>Узлы дверных проёмов</h4>{doors.map(o=><NodeForm key={o.id} wall={wall} geometry={geometry} opening={o} apply={apply}/>)}{nodes.map(n=><div key={n.openingId}><p>{n.openingId}: {n.quantity?`UA ${n.quantity.uaCount} шт. / ${n.quantity.uaLengthM.toFixed(2)} м · заготовка перемычки ${n.quantity.lintelBlankM.toFixed(2)} м`:'Неполный/устаревший узел'}. {n.warnings.join(' ')}</p><PartitionBracketEditor wall={wall} geometry={geometry} node={n} apply={apply}/><PartitionUaScrewEditor wall={wall} geometry={geometry} node={n} apply={apply}/></div>)}</section>;
}
