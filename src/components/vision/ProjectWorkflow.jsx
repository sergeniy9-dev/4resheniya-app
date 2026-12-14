import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardList, Layers3, Palette } from 'lucide-react';
import { SYSTEMS } from './workspaceModel';
import { defaultFinishes, defaultReview } from './projectWorkflow';
import ProjectSurfaceOverview from './ProjectSurfaceOverview.jsx';
import './ProjectWorkflow.css';
import RoomWallFinishes from './RoomWallFinishes.jsx';

const SURFACES = [['floor','Пол'],['wall','Стены'],['ceiling','Потолок']];
export default function ProjectWorkflow({ project, onChange, onClose, onPreview,onOpenFloor,onInspectFloor,onOpenPour,initialTab='finishes',guide }) {
  const [tab,setTab] = useState(initialTab);
  const [error,setError] = useState('');
  const dialog=useRef();
  const finishes = project.finishes || defaultFinishes();
  const review = project.review || defaultReview();
  useEffect(()=>{ const previous=document.activeElement; dialog.current.querySelector('button').focus(); return()=>{if(previous?.isConnected)previous.focus()}; },[]);
  const apply=patch=>{onChange(patch);setError('')};
  const updateReview=(id,patch)=>apply({review:review.map(item=>item.id===id?{...item,...patch}:item)});
  const keys=event=>{
    if(event.key==='Escape'){event.stopPropagation();onClose();}
    if(event.key==='Tab'){
      const targets=[...dialog.current.querySelectorAll('button:not(:disabled),input,select,textarea')].filter(node=>node.getClientRects().length);
      if(event.shiftKey&&document.activeElement===targets[0]){event.preventDefault();targets.at(-1)?.focus();}
      else if(!event.shiftKey&&document.activeElement===targets.at(-1)){event.preventDefault();targets[0]?.focus();}
    }
  };
  return <section className="pw-dialog" role="dialog" aria-modal="true" aria-labelledby="pw-title" ref={dialog} onKeyDown={keys}>
    <header className="pe-header"><div><span>4SOLUTIONS VISION · ПРОРАБОТКА ПРОЕКТА</span><h2 id="pw-title">Отделка, бюджет и контроль</h2></div><button className="vw-button" onClick={onClose}><ArrowLeft size={15}/>В проект</button></header>
    <nav className="pw-tabs">{[['finishes','Отделка',Palette],['tile','Полы и душевые проекта',Layers3],['budget','Условный бюджет',Layers3],['review','Журнал проверок',ClipboardList]].map(([id,label,Icon])=><button key={id} data-workflow-tab={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={16}/>{label}</button>)}</nav>
    <div className="pw-content">
      {error&&<p role="alert" className="pe-error">{error}</p>}
      {tab==='finishes'&&<><RoomWallFinishes project={project} onChange={apply} onPreview={onPreview}/><details className="pw-general-finishes"><summary>Общая отделка проекта · пол, стены и потолок</summary><div className="pw-intro"><p>Эти материалы используются по умолчанию. Индивидуальные назначения поверхностей сохраняются.</p></div>
        <form key={JSON.stringify(finishes)} className="pw-finish-form" onSubmit={event=>{
          event.preventDefault();const data=new FormData(event.currentTarget);
          const next={...finishes};
          for(const [id] of SURFACES)next[id]={material:data.get(id+'Material').trim(),thicknessMm:Number(data.get(id+'Thickness')),color:data.get(id+'Color')};
          apply({finishes:next});
          if(event.nativeEvent.submitter?.dataset.preview){onPreview();onClose();}
        }}><div className="pw-surface-grid">{SURFACES.map(([id,label])=><fieldset key={id}><legend>{label}</legend>
          <label className="pe-field"><span>Материал</span><input name={id+'Material'} defaultValue={finishes[id].material} maxLength={160} required/></label>
          <label className="pe-field"><span>Толщина покрытия, мм</span><input name={id+'Thickness'} type="number" min="0" max="300" step="any" defaultValue={finishes[id].thicknessMm} required/></label>
          <label className="pe-field"><span>Цвет в модели</span><input type="color" name={id+'Color'} defaultValue={finishes[id].color}/></label>
        </fieldset>)}</div><div className="pw-actions"><button className="vw-button vw-button-primary" type="submit">Сохранить отделку</button><button className="vw-button" type="submit" data-preview="true">Посмотреть в 3D</button></div></form>
        </details>
      </>}
      {tab==='tile'&&<ProjectSurfaceOverview project={project} onOpenFloor={onOpenFloor} onInspectFloor={onInspectFloor} onOpenPour={onOpenPour}/>}
      {tab==='budget'&&<><div className="pw-intro"><h3>Сравнение вариантов в условных единицах</h3><p>Задайте свои веса материалов и работ. Сумма используется для сравнения идей. Это не цены поставщиков и не коммерческая смета. Нулевые значения означают, что оценка категории ещё не задана.</p></div>
        <form className="pw-budget-form" key={JSON.stringify(finishes.rates)} onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);const rates=Object.fromEntries([...SURFACES,...SYSTEMS.map(s=>[s.id,s.name])].map(([id])=>[id,Number(data.get(id))]));apply({finishes:{...finishes,rates}})}}>
          <div className="pw-rate-grid">{[...SURFACES.map(([id,name])=>({id,name,unit:'м²'})),...SYSTEMS.map(s=>({...s,unit:'м'}))].map(item=><label key={item.id} className="pe-field"><span>{item.name} · у.е./{item.unit}</span><input type="number" name={item.id} min="0" max="1000000" step="any" defaultValue={finishes.rates[item.id]||0} required/></label>)}</div>
          <button className="vw-button vw-button-primary" type="submit">Сохранить оценку</button></form>
        <p className="pe-hint">Сводная сумма и выгрузка доступны в разделе «Ведомость и документы». Пол и потолок считаются по замкнутым помещениям с вычетом стен, без отделки и дверных порогов. Если контур не распознан, ведомость явно показывает прямоугольную оценку.</p>
      </>}
      {tab==='review'&&<><div className="pw-intro"><h3>Журнал перед закрытием работ</h3><p>Отметки делает ваша команда. Здесь фиксируются наблюдения и незакрытые вопросы; это не акт скрытых работ и не автоматическое подтверждение соблюдения нормативов.</p><strong>{review.filter(item=>item.status==='done').length} из {review.length} отмечено</strong></div>
        <div className="pw-review-list">{review.map(item=><article key={item.id} data-review-id={item.id}><label><input type="checkbox" checked={item.status==='done'} onChange={event=>updateReview(item.id,{status:event.target.checked?'done':'todo'})}/><span><CheckCircle2 size={16}/>{item.title}</span></label>
          <textarea aria-label={'Примечание: '+item.title} placeholder="Результат осмотра, ответственный, что осталось проверить…" defaultValue={item.note} key={item.id+'-'+item.note} maxLength={2000} onBlur={event=>{if(event.target.value!==item.note)updateReview(item.id,{note:event.target.value})}}/>
        </article>)}</div>
        <form className="pw-review-add" onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);const title=data.get('title').trim();if(!title||review.length>=200){setError('Введите название; допускается до 200 пунктов.');return;}apply({review:[...review,{id:'review-'+crypto.randomUUID(),title,status:'todo',note:''}]});event.currentTarget.reset();}}>
          <label className="pe-field"><span>Свой пункт контроля</span><input name="title" maxLength={160} required placeholder="Что нужно проверить"/></label><button className="vw-button" type="submit">Добавить пункт</button>
        </form>
      </>}
    </div>
    {guide}
  </section>;
}

