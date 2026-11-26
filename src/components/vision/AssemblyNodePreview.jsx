import {useMemo,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls,Edges,Line} from '@react-three/drei';
import {WallWithOpenings} from './WallWithOpenings.jsx';
import ElectricalDevices from './ElectricalDevices.jsx';
import {constructionSection} from './constructionLayers.js';
import {partitionFrameDetails} from './partitionFrame.js';
import PartitionFastenerList from './PartitionFastenerList.jsx';
export function assemblyNodeData(plan,wall,devices,routes,roomId){
 const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1),dx=(wall.x2-wall.x1)/length,dz=(wall.z2-wall.z1)/length;
 const local=p=>[(p[0]-(wall.x1+wall.x2)/2)*dz-(p[2]-(wall.z1+wall.z2)/2)*dx,p[1],(p[0]-(wall.x1+wall.x2)/2)*dx+(p[2]-(wall.z1+wall.z2)/2)*dz];
 const near=devices.filter(d=>!d.equipmentId&&!d.baseboardId&&['socket','switch','thermostat','junction'].includes(d.type)).filter(d=>{const p=local(d.point);return Math.abs(p[0])<=wall.thickness/2+.06&&Math.abs(p[2])<=length/2;});
 const ids=new Set(near.map(d=>d.id));
 const linked=routes.filter(r=>ids.has(r.destinationId)||ids.has(r.sourceId));
 const room=plan.floorSurfaces?.find(r=>r.id===roomId);
 const finish=plan.surfaceFinishes?.find(f=>f.surfaceId===room?.surfaceId);
 return {length,local,devices:near.map(d=>({...d,point:local(d.point),rotation:(d.rotation||0)-Math.atan2(dx,dz)})),routes:linked.map(r=>({...r,points:r.points.map(local)})),section:finish?.construction?constructionSection(finish.construction.layers):null};
}
export default function AssemblyNodePreview({plan,wall,devices,routes,roomId,onSceneReady,initialStage=1}){
 const [floorRoom,setFloorRoom]=useState(roomId||plan.floorSurfaces?.[0]?.id||'');
 const [stage,setStage]=useState(initialStage),[center,setCenter]=useState(.5),[floorExploded,setFloorExploded]=useState(false);
 const [fastenerFilter,setFastenerFilter]=useState('all');
 const frame=useMemo(()=>wall.frameAssembly?partitionFrameDetails(wall,plan.height,plan.openings):null,[wall,plan.height,plan.openings]);
 const positioned=frame?.fasteners.filter(group=>group.positions.length)||[];
 const visibleCount=positioned.filter(group=>fastenerFilter==='all'||fastenerFilter===group.id)
   .reduce((sum,group)=>sum+group.positions.length,0);
 const showingFasteners=stage===3;
 const data=assemblyNodeData(plan,wall,devices,routes,floorRoom);
 const distance=Math.max(plan.height,data.length*.65)*1.2;
 const cut={from:Math.max(0,data.length*center-.6),to:Math.min(data.length,data.length*center+.6),bottom:.1,top:Math.min(plan.height-.1,2.1)};
 return <details open style={{maxWidth:440,background:'#17242b',padding:10,color:'#dfe5e8'}}><summary>Узел · перегородка, пол, электрика</summary><div className="vw-fastener-toolbar">{(frame?['Собрать','Снять обшивку','Открыть каркас','Крепёж']:['Собрать','Снять обшивку','Открыть каркас']).map((label,i)=><button key={label} className="vw-button" data-testid={`partition-stage-${i}`} aria-pressed={stage===i} onClick={()=>setStage(i)}>{label}</button>)}</div>
 {showingFasteners?<div className="vw-fastener-legend"><label><span>Показать крепёж в 3D</span><select value={fastenerFilter} onChange={e=>setFastenerFilter(e.target.value)}>
   <option value="all">Весь с координатами</option>
   {positioned.map(group=><option key={group.id} value={group.id}>{group.item} · {group.work}{group.openingId&&` · ${group.openingId}`}</option>)}
   <option value="off">Скрыть</option>
 </select></label><output data-testid="partition-fastener-visible" data-count={visibleCount}>На сцене {visibleCount.toLocaleString('ru-RU')} точек</output></div>:
 <label>Участок стены<input aria-label="Положение разреза" type="range" min="0" max="1" step=".01" value={center} onChange={e=>setCenter(Number(e.target.value))} style={{width:'100%'}}/></label>}
 <div className="vw-assembly-preview-canvas"><Canvas onCreated={onSceneReady} camera={{position:[distance,plan.height*.65,distance*.65],near:.01,fov:50}}><ambientLight intensity={1.6}/><directionalLight position={[3,4,2]} intensity={2}/><WallWithOpenings wall={{...wall,x1:0,z1:-data.length/2,x2:0,z2:data.length/2}} openings={(plan.openings||[])} height={plan.height} inspectionWindow={stage&&!showingFasteners?cut:null} removeInsulation={stage===2} frameOnly={showingFasteners} selected={showingFasteners} fastenerFilter={showingFasteners?fastenerFilter:'off'} frameDetails={frame}/>
 {!showingFasteners&&<ElectricalDevices devices={data.devices} onSelect={()=>{}} showInstallation={stage>0}/>}
 {!showingFasteners&&data.section?.rows.map((l,i)=><mesh key={l.id} position={[wall.thickness/2+.4,(l.bottomMm+l.topMm)/2000+(floorExploded?i*.035:0),0]}><boxGeometry args={[.8,l.thicknessMm/1000,.6]}/><meshStandardMaterial color={['#899294','#b9a683','#729597','#c9bfa8','#ac805b'][i%5]} roughness={.95}/><Edges color="#46515a"/></mesh>)}
 {!showingFasteners&&stage>0&&data.routes.filter(r=>r.points.length>=2).map(r=><Line key={r.id} points={r.points} color="#d6ac62" lineWidth={2}/>)}
 <OrbitControls target={[0,plan.height/2,0]} minDistance={.25} maxDistance={Math.max(8,distance*3)}/></Canvas></div>
 {showingFasteners&&frame?<PartitionFastenerList groups={frame.fasteners}/>:<>
 <label>Состав пола из помещения<select value={floorRoom} onChange={e=>setFloorRoom(e.target.value)} style={{width:'100%'}}><option value="">Не выбран</option>{(plan.floorSurfaces||[]).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button className="vw-button" onClick={()=>setFloorExploded(v=>!v)}>{floorExploded?'Собрать слои пола':'Разнести слои пола'}</button>{floorExploded&&<small style={{display:'block'}}>Зазоры 35 мм добавлены только для осмотра; проектные отметки не меняются.</small>}
 <p>{data.section?`Образец пола: ${data.section.thicknessMm} мм, чистый пол 0 мм.`:'Состав пола не задан — слои не дорисовываются.'}</p><p>Приборов у грани: {data.devices.length}. Подрозетник виден только при заданном mountingBox. Пол — образец состава, не вырез помещения. Линии — оси связанных кабелей, не габарит оболочки.</p></>}
 </details>;
}
