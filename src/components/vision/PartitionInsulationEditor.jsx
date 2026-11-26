import {useState} from 'react';
import {editWall} from './planGeometry.js';
import {validatePartitionInsulation,partitionInsulation} from './partitionInsulation.js';
export default function PartitionInsulationEditor({wall,geometry,apply}){
 const blank={material:'',source:'',thicknessMm:50,densityKgM3:40};
 const [draft,setDraft]=useState(wall.frameAssembly.insulation||blank),[error,setError]=useState('');
 const model=partitionInsulation(wall,geometry.height,geometry.openings);
 const save=insulation=>apply(()=>editWall(geometry,wall.id,{frameAssembly:{...wall.frameAssembly,insulation}}));
 return <details><summary>Заполнение каркаса · минеральная вата</summary><p>Материал назначается явно. Начальные числа — черновик, не подбор изделия.</p><form onSubmit={e=>{e.preventDefault();try{save(validatePartitionInsulation(draft,wall.frameAssembly.profileMm));setError('');}catch(err){setError(err.message);}}}>
 {Object.entries({material:'Материал / изделие',source:'Документ изделия',thicknessMm:'Толщина, мм',densityKgM3:'Плотность, кг/м³'}).map(([k,label])=><label key={k} className="pe-field"><span>{label}</span><input name={`insulation-${k}`} required type={k==='material'||k==='source'?'text':'number'} step="any" value={draft[k]} onChange={e=>setDraft({...draft,[k]:k==='material'||k==='source'?e.target.value:Number(e.target.value)})}/></label>)}
 <button className="vw-button">Применить изоляцию</button><button type="button" className="vw-button" onClick={()=>setDraft(wall.frameAssembly.insulation||blank)}>Отменить ввод</button>{model&&<button type="button" className="vw-button" onClick={()=>save(undefined)}>Убрать изоляцию</button>}{error&&<p role="alert">{error}</p>}</form>
 {model&&<><p>{model.quantity?`${model.quantity.areaM2.toFixed(2)} м² · ${model.quantity.volumeM3.toFixed(3)} м³ · ${model.quantity.massKg.toFixed(2)} кг`:'Количество не определено'}</p>{model.warnings.map(w=><p key={w}>{w}</p>)}</>}
 </details>;
}
