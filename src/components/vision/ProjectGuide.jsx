import {useEffect,useRef,useState} from 'react';
import {ArrowRight,Check,ChevronDown,ChevronLeft,Compass,Play,X} from 'lucide-react';
import {GUIDE_STEPS,normalizeGuide,readGuide,writeGuide} from './projectGuide.js';
import './ProjectGuide.css';
import {useSceneTouch} from './sceneInput.js';
function storage(){try{return window.localStorage;}catch{return null;}}
const visible=node=>node?.getClientRects().length&&getComputedStyle(node).visibility!=='hidden';
export function useProjectGuide(projectId,startToken){
 const [saved,setSaved]=useState(()=>({projectId,state:readGuide(storage(),projectId)}));
 const [storageFailed,setStorageFailed]=useState(false),signal=useRef({projectId,token:0});
 const state=saved.projectId===projectId?saved.state:readGuide(storage(),projectId);
 const setState=update=>setSaved(previous=>{const current=previous.projectId===projectId?previous.state:readGuide(storage(),projectId);return {projectId,state:normalizeGuide(typeof update==='function'?update(current):update)};});
 useEffect(()=>{if(signal.current.projectId!==projectId)signal.current={projectId,token:0};if(startToken&&signal.current.token!==startToken){signal.current.token=startToken;setState(s=>({...s,active:true,folded:false}));}},[projectId,startToken]);
 useEffect(()=>{if(saved.projectId===projectId)setStorageFailed(!writeGuide(storage(),projectId,saved.state));},[saved,projectId]);
 return {state,setState,storageFailed};
}
export default function ProjectGuide({state,setState,storageFailed,context,onNavigate,blocked=false}){
 const touchMode=useSceneTouch();
 const [rect,setRect]=useState(null);
 const target=useRef(null);
 const index=GUIDE_STEPS.findIndex(s=>s.id===state.step),step=GUIDE_STEPS[index];
 const inTool=context===step.context,canNavigate=!blocked&&(context==='workspace'||inTool);
 useEffect(()=>{
  if(!state.active||state.folded){target.current=null;setRect(null);return;}
  function update(){
   const modal=context==='workspace'?null:[...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(visible).at(-1);
   const nextHost=modal||document.body;
   const selectors=inTool?step.target:context==='workspace'?[`[data-guide="tool-${step.id}"]`]:[];
   target.current=selectors.flatMap(s=>[...nextHost.querySelectorAll(s)]).find(visible)||null;
   const b=target.current?.getBoundingClientRect();
   const next=b?{left:Math.max(4,b.left-4),top:Math.max(4,b.top-4),width:Math.min(b.width+8,innerWidth-8),height:Math.min(b.height+8,innerHeight-8)}:null;
   setRect(r=>JSON.stringify(r)===JSON.stringify(next)?r:next);
  }
  update();const timer=setInterval(update,300);return()=>clearInterval(timer);
 },[state.active,state.folded,step,inTool,context]);
 const patch=p=>setState(s=>normalizeGuide({...s,...p}));
 const advance=()=>setState(s=>({...s,seen:[...new Set([...s.seen,s.step])],step:GUIDE_STEPS[index+1]?.id||s.step,folded:index===GUIDE_STEPS.length-1}));
 const navigate=()=>{
  if(!canNavigate)return;
  if(inTool&&context!=='workspace'&&target.current){target.current.scrollIntoView({block:'center'});target.current.focus();}
  else onNavigate(step.id);
 };
 if(!state.active)return null;
 const complete=state.seen.length===GUIDE_STEPS.length;
 return <>
  {rect&&!state.folded&&<div className="pg-highlight" style={rect} aria-hidden="true"/>}
  <aside className={`project-guide ${state.folded?'pg-folded':''}`} data-testid="project-guide" data-step={step.id} data-context={context} aria-label="Пошаговое знакомство с проектом" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();patch({folded:true});}}}>
   {state.folded?<><button className="pg-resume" onClick={()=>patch({folded:false})}><Compass size={18}/>{complete?'Знакомство завершено':`Подсказки · ${index+1} / ${GUIDE_STEPS.length}`}<ChevronDown size={15}/></button><button aria-label="Закрыть подсказки" onClick={()=>patch({active:false})}><X size={15}/></button></>:<>
    <header><span><Compass size={17}/>ЗНАКОМСТВО · {index+1} / {GUIDE_STEPS.length}</span><button data-testid="guide-fold" aria-label="Свернуть подсказки" onClick={()=>patch({folded:true})}><ChevronDown size={16}/></button><button aria-label="Закрыть подсказки" onClick={()=>patch({active:false})}><X size={16}/></button></header>
    <nav className="pg-progress" aria-label="Шаги знакомства">{GUIDE_STEPS.map((s,i)=><button key={s.id} data-guide-step={s.id} title={s.title} aria-label={`${i+1}. ${s.title}`} aria-current={s.id===step.id?'step':undefined} className={state.seen.includes(s.id)?'seen':''} onClick={()=>patch({step:s.id})}>{state.seen.includes(s.id)?<Check size={10}/>:i+1}</button>)}</nav>
    <h3>{step.title}</h3><p>{touchMode&&step.id==='overview'?'Один палец — вращение модели, два — масштаб и сдвиг. В туре свайпом осматривайтесь, кругом внизу идите, касанием выбирайте предмет. Комнаты — на мини-плане; настройки — в «Вид», редакторы — в «Инструменты».':step.text}</p>
    {!canNavigate&&<p className="pg-hint" role="status">{blocked?'Подтвердите или отмените черновик расстановки.':'Закройте текущий инструмент через «В проект», сохранив или отменив его черновик. Затем откройте следующий шаг.'}</p>}
    <button className="pg-action" data-testid="guide-action" disabled={!canNavigate} onClick={navigate}><Play size={14}/>{inTool&&context!=='workspace'?'Показать, где работать':step.action}<ArrowRight size={15}/></button>
    <footer><button aria-label="Предыдущий шаг" disabled={index===0} onClick={()=>patch({step:GUIDE_STEPS[index-1].id})}><ChevronLeft size={17}/></button><button className="pg-skip" onClick={()=>index===GUIDE_STEPS.length-1?patch({folded:true}):patch({step:GUIDE_STEPS[index+1].id})}>Пропустить</button><button className="pg-next" data-testid="guide-next" onClick={advance}>{index===GUIDE_STEPS.length-1?'Закончить знакомство':'Дальше'}<ArrowRight size={14}/></button></footer>
    <small>{storageFailed?'Прогресс только на время этой вкладки.':'Можно свернуть и продолжить позже.'} Подсказки не подтверждают готовность работ.</small>
   </>}
  </aside>
 </>;
}
