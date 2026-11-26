import {useState} from 'react';
import {Box,ArrowRight,FolderOpen,Plus,Compass} from 'lucide-react';
import {createEmptyProject,MAX_PROJECTS} from './workspaceModel.js';
import {EXHIBITION_ID,openExhibition} from './visionExhibition.js';
import './VisionWelcome.css';

export default function VisionWelcome({workspace,status,warning,onOpen,onCreate,onLibrary,onDownload}) {
 const [creating,setCreating]=useState(false),[error,setError]=useState('');
 const entries=Object.entries(workspace.projects),full=entries.length>=MAX_PROJECTS;
 const create=(operation,options)=>{try{onCreate(operation(),options);}catch(e){setError(e.message);}};
 const active=workspace.projects[workspace.activePlanId];
 const exhibitionExists=Object.hasOwn(workspace.projects,EXHIBITION_ID);
 return <main className="vision-welcome"><header><div className="welcome-brand"><Box/><span>4Solutions <b>VISION</b></span></div><button onClick={onLibrary}><FolderOpen size={16}/>Проекты и резервные копии</button></header><div className="welcome-content"><section className="welcome-hero"><p className="welcome-eyebrow">ВАШЕ ПРОСТРАНСТВО ДЛЯ РЕМОНТА</p><h1>От идеи —<br/>к понятному проекту.</h1><p>Планировка, инженерные сети и отделка в одной модели. Начните с квартиры или продолжите то, над чем работали.</p><div className="welcome-actions"><button className="welcome-primary" onClick={()=>onOpen(workspace.activePlanId)}>Продолжить проект<ArrowRight size={18}/></button><button disabled={full} onClick={()=>setCreating(!creating)}><Plus size={18}/>Новый проект</button><button data-testid="welcome-project-guide" onClick={()=>onOpen(workspace.activePlanId,{guide:true})}><Compass size={18}/>Пройти с подсказками</button></div><small>{active.name} · {status}</small><p className="welcome-disclaimer">Рабочий прототип. Проверки модели не заменяют проектирование и строительный контроль специалистом.</p></section><aside className="welcome-demo">
 <p className="welcome-eyebrow">ДЕМОНСТРАЦИОННЫЙ ПРОЕКТ</p>
 <h2>Выставочный зал VISION</h2>
 <p>Открытая разводка на стендах и меблированная квартира. Обе части можно осмотреть в одном 3D-туре.</p>
 <button data-testid="welcome-exhibition" disabled={full&&!exhibitionExists} onClick={()=>create(()=>openExhibition(workspace),{presentation:true})}>Открыть выставку<ArrowRight size={16}/></button>
 </aside></div>
 {warning&&<section className="welcome-alert" role="alert"><p>{warning}</p><button onClick={onDownload}>Скачать текущий JSON</button></section>}{error&&<p className="welcome-alert" role="alert">{error}</p>}
 {creating&&<form className="welcome-create" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);create(()=>createEmptyProject(workspace,{name:d.get('name'),width:Number(d.get('width')),depth:Number(d.get('depth')),height:Number(d.get('height'))}),{guide:d.has('guide')});}}><h2>Новая квартира</h2><label>Название<input name="name" required maxLength={160} defaultValue="Моя квартира"/></label>{[['width','Ширина, м',10,2,100],['depth','Глубина, м',8,2,100],['height','Высота, м',3,2,6]].map(([key,label,value,min,max])=><label key={key}>{label}<input name={key} type="number" min={min} max={max} step=".1" defaultValue={value} required/></label>)}<label className="welcome-guide-option"><input type="checkbox" name="guide" defaultChecked/>Помогать пошагово · можно выключить в любой момент</label><button className="welcome-primary" disabled={full}>Создать проект</button></form>}
 <section className="welcome-projects"><h2>Ваши проекты</h2><div>{entries.map(([id,p])=><button key={id} onClick={()=>onOpen(id)}><Box size={20}/><span><strong>{p.name}</strong><small>{id===workspace.activePlanId?'Последний открытый':'Открыть проект'}</small></span><ArrowRight size={18}/></button>)}</div>{full&&<p>В библиотеке 20 проектов. Для создания нового освободите место через управление проектами.</p>}</section></main>;
}
