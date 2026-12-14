import { useState } from 'react';
import { WALL_MATERIALS } from '../../data/openingTypes.js';
export default function PdfWallReview({ result, capacity, onApply, onCancel }) {
  const [selected,setSelected]=useState([]),[expanded,setExpanded]=useState(false),[error,setError]=useState('');
  const {underlay,candidates,limited}=result;
  function toggle(id){setSelected(old=>old.includes(id)?old.filter(item=>item!==id):[...old,id]);}
  return <section className="pdf-wall-review" onKeyDownCapture={event=>{if(expanded&&event.key==='Escape'){event.stopPropagation();setExpanded(false);}}}>
    <h3>Проверка найденных стен</h3>
    <p className="pe-hint">Найдено кандидатов: {candidates.length}. Нажмите на подходящие линии. Это предположения по парам граней, а не готовое распознавание стен. Размерные линии и таблицы могут дать ложные результаты.</p>
    <p className="pe-hint">Ищем горизонтальные и вертикальные пары граней: толщина 7–60 см, длина от 70 см. Наклонные стены, дуги и проёмы нужно добавить вручную.</p>
    {limited&&<p role="status">Достигнут предел анализа. Выберите меньший фрагмент для полной проверки.</p>}
    <button onClick={()=>setExpanded(true)}>Рассмотреть кандидаты</button>
    <div className={expanded?'drawing-preview-expanded':''}>
      {expanded&&<><button onClick={()=>setExpanded(false)}>Вернуться к выбору материала</button><p>Выбрано: {selected.length}. Нажмите на линии стен.</p></>}
      <svg data-testid="pdf-wall-candidates" viewBox={'0 0 '+underlay.width+' '+underlay.height} style={{width:'100%',background:'#fff'}}>
        <image href={underlay.data} width={underlay.width} height={underlay.height} opacity=".6"/>
        {candidates.map(wall=><line key={wall.id} data-candidate-id={wall.id} onClick={()=>toggle(wall.id)} x1={wall.x1} y1={wall.z1} x2={wall.x2} y2={wall.z2} stroke={selected.includes(wall.id)?'#da8c19':'#00849a'} strokeWidth={Math.max(wall.thickness,.08)} style={{cursor:'pointer'}}><title>{selected.includes(wall.id)?'Выбрана':'Выбрать'} · толщина {wall.thickness.toFixed(2)} м</title></line>)}
      </svg>
    </div>
    <p>Выбрано {selected.length} · доступно мест для стен {capacity}</p>
    <button onClick={()=>setSelected(candidates.map(w=>w.id))}>Выбрать все кандидаты</button> <button onClick={()=>setSelected([])}>Снять выбор</button>
    <form onSubmit={event=>{
      event.preventDefault();try{const data=new FormData(event.currentTarget);onApply(candidates.filter(w=>selected.includes(w.id)).map(wall=>({...wall,id:'wall-'+crypto.randomUUID(),material:data.get('material'),type:data.get('type')})),selected);setSelected([]);setError('');}catch(cause){setError(cause.message);}
    }}>
      <label className="pe-field"><span>Материал выбранных стен</span><select name="material" defaultValue="" required><option value="" disabled>Укажите материал</option>{Object.entries(WALL_MATERIALS).map(([key,item])=><option key={key} value={key}>{item.name}</option>)}</select></label>
      <label className="pe-field"><span>Назначение по проекту</span><select name="type" defaultValue="" required><option value="" disabled>Укажите назначение</option><option value="partition">Перегородки</option><option value="bearing">Несущие стены</option></select></label>
      <p className="pe-hint">Материал, несущая роль, проёмы и высоты из линий PDF не определяются. Высота будет взята из текущего проекта. Проверьте эти данные по исходникам.</p>
      <button data-testid="apply-pdf-walls" type="submit" disabled={!selected.length||selected.length>capacity}>Добавить выбранные стены в 3D</button>
    </form>
    <button onClick={onCancel}>Закрыть подбор стен</button>{error&&<p role="alert">{error}</p>}
  </section>;
}