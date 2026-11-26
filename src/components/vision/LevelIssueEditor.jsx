import {useEffect,useRef,useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import ElectricalEditor from './ElectricalEditor.jsx';
import ServicesEditor from './ServicesEditor.jsx';
import ShowerAssemblyEditor from './ShowerAssemblyEditor.jsx';
import './LevelChangeReview.css';

export default function LevelIssueEditor({issue,plan,project,onChange,onClose}) {
  const returnLabel=issue.returnLabel||'К проверке отметок';
  const dialog=useRef(null);
  const [view,setView]=useState({mode:issue.mode,selection:issue.selection});
  useEffect(()=>{dialog.current.showModal();},[]);
  const openOtherEditor=selection=>setView({
    mode:view.mode==='electrical'?'services':'electrical',selection:selection||null,
  });
  const segmentIndex=view.selection?.segmentIndex;
  const points=project.routes.find(route=>route.id===view.selection?.id)?.points;
  const start=points?.[segmentIndex],end=points?.[segmentIndex+1];
  let initialView;
  if (start&&end) {
    const extent=Math.max(3,Math.abs(end[0]-start[0])+2,Math.abs(end[2]-start[2])+2);
    initialView={x:(start[0]+end[0]-extent)/2,y:(start[2]+end[2]-extent)/2,extent};
  }
  const editorProps={plan,project,onChange,onClose,initialSelection:view.selection,onSwitchEditor:openOtherEditor,
    closeLabel:returnLabel,levelContext:issue.target.context,initialView};
  const room=issue.mode==='shower'&&plan.floorSurfaces.find(item=>item.surfaceId===issue.target.surfaceId);
  return <dialog ref={dialog} className="level-issue-editor" aria-label={issue.title||'Исправить замечание проверки отметок'}
    data-testid="level-issue-editor" data-source={issue.source} data-mode={view.mode} data-segment-index={view.selection?.segmentIndex}
    onCancel={event=>{event.preventDefault();onClose();}}>
    {view.mode==='electrical'&&<ElectricalEditor {...editorProps}/>}
    {view.mode==='services'&&<ServicesEditor {...editorProps}/>}
    {view.mode==='shower'&&<section className="level-issue-shower">
      <header className="pe-header"><div>
        <span>{issue.target.context}</span><h2>{room?.name||'Душевая'}</h2>
      </div><button className="vw-button" type="button" onClick={onClose}><ArrowLeft size={15}/>{returnLabel}</button></header>
      <div className="level-issue-shower-content">
        <p className="pe-hint">Здесь показаны отметки сохранённого пола. Черновую отметку сверим при возврате к проверке.</p>
        {room?<ShowerAssemblyEditor project={project} room={room} onChange={onChange} initialOpen/>:
          <p>Помещение душевой изменилось. Вернитесь к проверке.</p>}
      </div>
    </section>}
  </dialog>;
}
