import {useState} from 'react';
import {LAYER_ROLES} from './constructionLayers.js';
import {validateWallConstruction,wallConstructionSection} from './wallConstruction.js';
import {editWall} from './planGeometry.js';

export default function WallConstructionEditor({wall,geometry,apply}) {
  const [layers,setLayers]=useState(wall.construction?.layers || []);
  const [error,setError]=useState('');
  const patch=(i,key,value)=>setLayers(items=>items.map((l,n)=>n===i?{...l,[key]:value}:l));
  const section=wall.construction?wallConstructionSection(wall,geometry.height,geometry.openings):null;
  return <details className="pe-form"><summary>Послойный состав стены</summary>
    <p className="pe-hint">Порядок от локальной стороны −X к +X относительно оси стены. Сумма должна совпадать с её толщиной. Это состав, не подтверждённая монтажная система.</p>
    <form onSubmit={e=>{e.preventDefault();try{const construction=validateWallConstruction({reference:'wall-axis',layers:layers.map(l=>({...l,thicknessMm:Number(l.thicknessMm),densityKgM3:l.densityKgM3===''?null:l.densityKgM3}))},wall.thickness);setError('');apply(()=>editWall(geometry,wall.id,{construction}));}catch(err){setError(err.message);}}}>
      {layers.map((l,i)=><fieldset key={l.id}><legend>Слой {i+1}</legend>
        <label className="pe-field"><span>Назначение</span><select value={l.role} onChange={e=>patch(i,'role',e.target.value)}>{Object.entries(LAYER_ROLES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label className="pe-field"><span>Материал</span><input required value={l.material} onChange={e=>patch(i,'material',e.target.value)}/></label>
        <label className="pe-field"><span>Толщина, мм</span><input required type="number" min="0.01" max="500" step="any" value={l.thicknessMm} onChange={e=>patch(i,'thicknessMm',e.target.value)}/></label>
        <label className="pe-field"><span>Источник / система</span><input value={l.source} onChange={e=>patch(i,'source',e.target.value)}/></label>
        <button type="button" className="vw-button" onClick={()=>setLayers(items=>items.filter((_,n)=>n!==i))}>Удалить слой</button>
      </fieldset>)}
      <button type="button" className="vw-button" onClick={()=>setLayers(items=>[...items,{id:crypto.randomUUID(),role:'other',material:'',thicknessMm:'',densityKgM3:null,source:''}])}>Добавить слой</button>
      <button type="submit" className="vw-button vw-button-primary">Сохранить слои стены</button>
      <button type="button" className="vw-button" onClick={()=>{setLayers(wall.construction?.layers||[]);setError('');}}>Отменить ввод</button>
      {wall.construction&&<button type="button" className="vw-button" onClick={()=>apply(()=>editWall(geometry,wall.id,{construction:undefined}))}>Убрать послойный состав</button>}
      {error&&<p role="alert">{error}</p>}
    </form>
    {section&&<><p>Площадь с вычетом проёмов: {section.areaM2.toFixed(2)} м². Объёмы брутто, без вычета каркаса и инженерии.</p>{section.rows.map(l=><p key={l.id}>{l.material}: {l.thicknessMm} мм · {l.volumeM3.toFixed(3)} м³</p>)}</>}
    <p className="pe-hint">В 3D «Сквозь стены» показывает границы заданных слоёв. Стойки, крепёж и узлы пока не выводятся из этого состава автоматически.</p>
  </details>;
}
