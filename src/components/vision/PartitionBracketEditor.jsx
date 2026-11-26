import {useState} from 'react';
import {editWall} from './planGeometry.js';
import {validateBrackets,openingBrackets} from './partitionBrackets.js';
export default function PartitionBracketEditor({wall,geometry,node,apply}){
 const blank={product:'',source:'',bolt:'',anchor:'',widthMm:'',heightMm:'',footMm:'',thicknessMm:'',boltsPerBracket:'',anchorsPerBracket:''};
 const [draft,setDraft]=useState(node.brackets||blank),[error,setError]=useState('');
 const fixing=openingBrackets(node);
 return <details><summary>Уголки и крепёж · {node.openingId}</summary><p className="pe-hint">Четыре позиции: сверху и снизу каждой UA-стойки. Размеры и крепления задаются по документу изделия/узла. Несущая способность автоматически не проверяется.</p>
 <form onSubmit={e=>{e.preventDefault();try{const brackets=validateBrackets(draft);apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,openingNodes:wall.frameAssembly.openingNodes.map(n=>n.openingId===node.openingId?{...n,brackets}:n)}}));setError('');}catch(err){setError(err.message);}}}>
 {Object.entries({product:'Уголок / артикул',source:'Документ узла',bolt:'Болт / комплект гайка-шайба',anchor:'Крепёж к основанию',widthMm:'Ширина, мм',heightMm:'Высота полки, мм',footMm:'Длина опоры, мм',thicknessMm:'Толщина, мм',boltsPerBracket:'Болтов на уголок',anchorsPerBracket:'Креплений к основанию на уголок'}).map(([k,label])=><label key={k} className="pe-field"><span>{label}</span><input name={`bracket-${k}`} required type={k.endsWith('Mm')||k.endsWith('Bracket')?'number':'text'} step="any" value={draft[k]} onChange={e=>setDraft(d=>({...d,[k]:k.endsWith('Mm')||k.endsWith('Bracket')?Number(e.target.value):e.target.value}))}/></label>)}
 <button className="vw-button">Сохранить уголки UA</button><button type="button" className="vw-button" onClick={()=>{setDraft(node.brackets||blank);setError('');}}>Отменить ввод уголков</button>
 {node.brackets&&<button type="button" className="vw-button" onClick={()=>apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,openingNodes:wall.frameAssembly.openingNodes.map(n=>n.openingId===node.openingId?{...n,brackets:undefined}:n)}}))}>Убрать уголки UA</button>}{error&&<p role="alert">{error}</p>}
 </form><p>{fixing.quantity?`Уголки: ${fixing.quantity.brackets} шт. · болтовые комплекты: ${fixing.quantity.bolts} шт. · крепления к основанию: ${fixing.quantity.anchors} шт.`:'Крепления усилений не заданы'}</p>{fixing.warning&&<p className="pe-hint">{fixing.warning}</p>}
 </details>;
}
