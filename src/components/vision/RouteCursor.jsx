import {useRouteCamera} from "./useRouteCamera.js";
import {useMemo,useRef,useState} from 'react';
import {Plane,Raycaster,Vector3} from 'three';
import {fixtureConnectionOptions,planFixtureConnection} from './fixtureConnections.js';
import {serviceRouteMetrics,serviceRoutePoints} from './servicesModel.js';
import {routeWallCrossings} from './routeGeometryReview.js';
import './RouteCursor.css';

function snapPoint(geometry,point,offset){
  let [x,y,z]=point,best=.18,result={point};
  for(const w of geometry.walls){
    const dx=w.x2-w.x1,dz=w.z2-w.z1,len=Math.hypot(dx,dz);
    if(!len)continue;
    const u=dx/len,v=dz/len,t=(x-w.x1)*u+(z-w.z1)*v;
    const d=(z-w.z1)*u-(x-w.x1)*v,gap=Math.abs(d)-w.thickness/2;
    if(t<0||t>len||gap>best)continue;
    const side=(d<0?-1:1)*(w.thickness/2+offset);
    best=gap;
    result={point:[w.x1+u*t-v*side,y,w.z1+v*t+u*side],wall:w.id};
  }
  return result;
}

export default function RouteCursor({project,scene,lens,maxX,maxZ,onCancel,onSave,cut,setCut}){
  const dialog=useRef(),press=useRef();
  const [kind,setKind]=useState('pipe-cws'),[source,start]=useState(null),[target,end]=useState(null);
  const [height,setHeight]=useState('150'),[diameter,setDiameter]=useState('16'),[material,setMaterial]=useState('');
  const [level,setLevel]=useState(false);
  const [bends,setBends]=useState([]),[hover,aim]=useState(null),[snap,setSnap]=useState(true);
  const [error,warn]=useState('');
  const [id]=useState(()=>crypto.randomUUID());
  const nav=useRouteCamera(scene,lens,dialog,project.geometry,maxX,maxZ,aim);
  const {view}=nav;
  const options=useMemo(()=>fixtureConnectionOptions(project,kind),[project,kind]);
  const ports=(source?options.destinations:options.sources).filter(p=>!p.routeIds.length&&p.equipmentId!==source?.equipmentId);
  const color=kind==='pipe-cws'?'#38baff':'#ff765e';
  const valid=height!==''&&+height>=0&&+height<=project.geometry.height*1000&&+diameter>0;
  function projectPoint([x,y,z]){
    const {rect,camera}=view;
    const p=new Vector3(x-maxX/2,y,z-maxZ/2).project(camera);
    return [rect.left+(1+p.x)*rect.width/2,rect.top+(1-p.y)*rect.height/2,p.z];
  }
  function locate(e){
    if(!view||!valid||!source||target||e.target!==dialog.current)return null;
    const {rect,camera}=view;
    const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
    if(x<0||x>1||y<0||y>1)return null;
    const ray=new Raycaster();
    ray.setFromCamera({x:x*2-1,y:1-y*2},camera);
    const p=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),-height/1000),new Vector3());
    if(!p||p.distanceTo(ray.ray.origin)>Math.max(30,maxX*2,maxZ*2))return null;
    const point=[p.x+maxX/2,height/1000,p.z+maxZ/2];
    return snap?snapPoint(project.geometry,point,+diameter/2000+.005):{point};
  }
  function pick(p){
    aim(null);warn('');
    if(source)end(p);
    else{setLevel(false);start(p);setHeight(String(Math.round(p.point[1]*1000)));}
  }
  function back(){
    warn('');aim(null);
    if(target)end(null);
    else if(bends.length)setBends(bends.slice(0,-1));
    else start(null);
  }
  const last=target||hover;
  // A level run rises or drops at each port. Explicit intermediate elevations stay intact.
  const atLevel=p=>[p[0],+height/1000,p[2]];
  const waypoints=level&&valid&&source?[atLevel(source.point),...bends,...(last?[atLevel(last.point)]:[])]:bends;
  const points=source?serviceRoutePoints({kind},[source.point,...waypoints,...(last?[last.point]:[])]):[];
  const metrics=points.length>1?serviceRouteMetrics({kind,points}):null;
  const crossings=points.slice(1).flatMap((p,i)=>routeWallCrossings(project.geometry,points[i],p));
  function save(){
    try{
      const next=planFixtureConnection(project,{kind,id,source,destination:target,bends:waypoints,diameterMm:+diameter,material});
      onSave(next);
    }catch(e){warn(e.message);}
  }
  const marks=[];
  if(view&&!target)for(const [i,p] of ports.entries()){
    const [x,y,z]=projectPoint(p.point);
    if(Math.abs(z)>1||x<0||x>innerWidth||y<0||y>innerHeight)continue;
    let top=y;
    while(marks.some(m=>Math.hypot(m.x-x,m.top-top)<29))top-=30;
    marks.push({p,i,x,y,top});
  }
  // Clip at the near plane before projection so a pipe behind the eye never flips across the screen.
  const strokes=[];
  if(view&&metrics){
    const c=view.camera;
    const local=([x,y,z])=>new Vector3(x-maxX/2,y,z-maxZ/2).applyMatrix4(c.matrixWorldInverse);
    const screen=p=>{
      p.applyMatrix4(c.projectionMatrix);
      return [view.rect.left+(p.x+1)*view.rect.width/2,view.rect.top+(1-p.y)*view.rect.height/2].join(',');
    };
    for(let i=1;i<points.length;i++){
      const a=local(points[i-1]),b=local(points[i]);
      if(a.z>-c.near&&b.z>-c.near)continue;
      if(a.z>-c.near)a.lerp(b,(-c.near-a.z)/(b.z-a.z));
      if(b.z>-c.near)b.lerp(a,(-c.near-b.z)/(a.z-b.z));
      strokes.push('M'+screen(a)+' L'+screen(b));
    }
  }
  return <dialog ref={dialog} className="assembly-cursor route-cursor" data-docked={view&&innerWidth-view.rect.right>=310} style={{'--pipe':color}}
    onCancel={e=>{e.preventDefault();onCancel();}}
    onContextMenu={e=>e.preventDefault()} onPointerCancel={()=>{nav.stop();press.current=null;}}
    onKeyDown={e=>{e.stopPropagation();nav.key(e);if(e.key==='Backspace'&&e.target.tagName!=='INPUT'){e.preventDefault();back();}}}
    onPointerMove={e=>{if(!nav.motion(e))aim(locate(e));}}
    onPointerDown={e=>{if(nav.begin(e)){press.current=null;return;}press.current=e.target===dialog.current&&e.button===0?[e.clientX,e.clientY]:null;}}
    onPointerUp={e=>{
      nav.stop();const hit=locate(e),a=press.current;press.current=null;
      if(hit&&a&&Math.hypot(e.clientX-a[0],e.clientY-a[1])<4){
        if(bends.length>=62)return warn('Достигнут предел 62 точек.');
        setBends([...bends,hit.point]);aim(null);warn('');
      }
    }}>
    {view&&<svg width="100%" height="100%" style={{pointerEvents:'none',position:'absolute',inset:0}}>
      {metrics&&[8,4].map(w=><path key={w} fill="none" stroke={w===8?'#12212d':color} strokeWidth={w} strokeLinejoin="round"
        d={strokes.join(' ')}/>)}
      {points.filter(p=>Math.abs(projectPoint(p)[2])<=1).map((p,i)=><circle key={i} cx={projectPoint(p)[0]} cy={projectPoint(p)[1]} r="4" fill="white" stroke="#12212d"/>)}
      {crossings.filter(({point})=>Math.abs(projectPoint(point)[2])<=1).map(({point},i)=><circle key={i} cx={projectPoint(point)[0]} cy={projectPoint(point)[1]} r="7" fill="#ffb535"/>)}
      {marks.map(m=><line key={m.i} x1={m.x} x2={m.x} y1={m.y} y2={m.top} stroke={color} strokeWidth="2"/>)}
    </svg>}
    {marks.map(({p,i,x,top})=><button key={i} className="route-pin" title={p.label} aria-label={p.label} data-port-item={p.equipmentId}
      style={{left:x,top}} onClick={()=>pick(p)}>{i+1}</button>)}
    <section>
      <div><strong>Труба в 3D</strong><button onClick={onCancel}>Отмена · Esc</button></div>
      <div>{[['top','Сверху'],['orbit','Обзор'],['eye','От глаз']].map(([mode,label])=>
        <button key={mode} data-route-view={mode} aria-pressed={view?.mode===mode} onClick={()=>nav.preset(mode,target?.point||bends.at(-1)||source?.point,project.equipment.find(e=>e.id===(target?.equipmentId||(!bends.length&&source?.equipmentId)))?.rotation)}>{label}</button>)}</div>
      <button data-testid="route-cut" aria-pressed={cut} onClick={()=>setCut(!cut)}>{cut?'✓ Сквозь стены':'Сквозь стены'}</button>
      <small>ПКМ — {view?.mode==='top'?'сдвиг':'осмотр'} · колесо — {view?.mode==='eye'?'шаг':'масштаб'} · WASD — движение</small>
      <div>{['pipe-cws','pipe-hws'].map(k=><button key={k} data-pipe={k} aria-pressed={kind===k} onClick={()=>{
        setKind(k);start(null);end(null);setBends([]);aim(null);warn('');
      }}>{k==='pipe-cws'?'ХВС':'ГВС'}</button>)}
      <button disabled={!source} onClick={back}>↶ Назад</button></div>
      {source&&<small>Из · {source.label}</small>}
      {target?<small>В · {target.label}</small>:<>
        <span>{source?'Щелчок — изгиб. Выберите вход прибора':'Выберите выход на модели или в списке'}</span>
        <select aria-label="Свободные порты" value="" onChange={e=>pick(ports[+e.target.value])}>
          <option value="" disabled>{ports.length?(source?'Куда подключить':'Откуда вести трубу'):'Нет свободных портов'}</option>
          {ports.map((p,i)=><option key={i} value={i}>{i+1}. {p.label}</option>)}
        </select>
      </>}
      {source&&!target&&<div><label>Высота, мм<input type="number" onFocus={e=>e.target.select()} step="1" value={height} onChange={e=>{setHeight(e.target.value);setLevel(true);}}/></label>
        <button onClick={()=>{setHeight(String(+diameter/2+5));setLevel(true);}}>У пола</button>
        <button aria-pressed={snap} onClick={()=>setSnap(!snap)}>К стене</button></div>}
      {source&&!target&&<label><input type="checkbox" checked={level} onChange={e=>setLevel(e.target.checked)}/> Подводы на заданной высоте</label>}
      <div><label>Ø, мм<input type="number" onFocus={e=>e.target.select()} value={diameter} disabled={!!bends.length||level} onChange={e=>setDiameter(e.target.value)}/></label>
        <label>Материал<input value={material} placeholder="Не задан" maxLength={160} onChange={e=>setMaterial(e.target.value)}/></label></div>
      {metrics&&<small data-testid="pipe-length">{metrics.lengthM.toFixed(2)} м · поворотов {metrics.bends}{hover?.wall?' · у стены':''}</small>}
      {!!crossings.length&&<small>Проверьте проходы через стены · {crossings.length}</small>}
      {(!valid||error)&&<small role="alert">{error||'Проверьте диаметр и высоту'}</small>}
      {target&&<button data-testid="pipe-save" disabled={!valid} onClick={save}>Подключить и сохранить</button>}
    </section>
  </dialog>;
}
