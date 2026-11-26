import {useState} from 'react';
import {defaultFinishes} from './projectWorkflow.js';
import {FLOOR_JOINT_SOLUTIONS,jointSignature,validateFloorJoints} from './floorDoorways.js';
import {floorJointLevelSignature,surfaceFloorLevels} from './floorElevation.js';

export default function FloorJointInspector({joint,project,onChange}) {
 const stored=project.finishes?.floorJoints?.find(j=>j.openingId===joint.openingId);
 const [draft,setDraft]=useState(stored||{openingId:joint.openingId,solution:'elastic',widthMm:10,heightMm:0,color:'#a99b82',product:'',source:'',signature:jointSignature(joint)});
 const [error,setError]=useState('');
 const levels=joint.sides.map(side=>({name:side.room.name,...surfaceFloorLevels(side.room.surfaceId,project.surfaceFinishes)}));
 const delta=levels[1].finishedMm-levels[0].finishedMm,levelSignature=floorJointLevelSignature(joint,project.surfaceFinishes);
 const field=(key,value)=>setDraft(d=>({...d,[key]:value}));
 const save=()=>{try{
  if(draft.widthMm>joint.depthM*1000)throw new Error('Ширина вставки превышает глубину проёма.');
  const next=validateFloorJoints([ {...draft,signature:jointSignature(joint),levelSignature} ])[0];
  onChange({finishes:{...(project.finishes||defaultFinishes()),floorJoints:[...(project.finishes?.floorJoints||[]).filter(j=>j.openingId!==joint.openingId),next]}});setError('');
 }catch(e){setError(e.message);}};
 return <section className="vw-property-block"><h2>Стык покрытий</h2><p>{joint.sides.map(s=>s.room.name).join(' ↔ ')}</p><p>Длина: {joint.widthM.toFixed(2)} м. Глубина проёма: {Math.round(joint.depthM*1000)} мм.</p>
 {stored&&stored.signature!==jointSignature(joint)&&<p role="alert">Геометрия изменилась. Проверьте и сохраните решение заново.</p>}
 <div className="floor-elevation" data-testid="floor-joint-levels">{levels.map((level,i)=><p key={i}>{level.name}: чистый пол {level.finishedMm.toLocaleString('ru-RU')} мм{!level.explicit?' · условный ноль':''}.</p>)}<strong>Перепад: {Math.abs(delta).toLocaleString('ru-RU')} мм</strong>{stored&&stored.levelSignature!==levelSignature&&(stored.levelSignature!==undefined||levels.some(l=>l.explicit))&&<p role="status">Привязка решения к текущим отметкам не подтверждена. Проверьте стык и сохраните заново.</p>}{draft.solution==='continuous'&&Math.abs(delta)>.000001&&<p role="status">Покрытия находятся на разных уровнях. Непрерывное покрытие требует отдельного решения.</p>}</div>
 <label>Решение<select value={draft.solution} onChange={e=>field('solution',e.target.value)}>{FLOOR_JOINT_SOLUTIONS.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <p className="vw-muted">{FLOOR_JOINT_SOLUTIONS.find(s=>s.id===draft.solution)?.note}</p>
 {['product','source'].map(key=><label key={key}>{key==='product'?'Материал / артикул':'Источник системы / инструкция'}<input value={draft[key]} maxLength={500} onChange={e=>field(key,e.target.value)}/></label>)}
 {draft.solution!=='continuous'&&<>{['widthMm','heightMm'].map(key=><label key={key}>{key==='widthMm'?'Ширина вставки, мм':'Выступ над покрытием, мм'}<input type="number" min={key==='widthMm'?1:0} max={key==='widthMm'?200:50} value={draft[key]} onChange={e=>field(key,Number(e.target.value))}/></label>)}<label>Цвет<input type="color" value={draft.color} onChange={e=>field('color',e.target.value)}/></label></>}
 {error&&<p role="alert">{error}</p>}<button onClick={save}>Сохранить стык</button>{stored&&<button onClick={()=>onChange({finishes:{...project.finishes,floorJoints:project.finishes.floorJoints.filter(j=>j.openingId!==joint.openingId)}})}>Удалить решение</button>}
 <p className="vw-muted">В ведомости — длина без запаса. Площадь проёма не прибавляется к площади комнат. Перепад получен из модели, не обмера. Допустимость переходного профиля, движение покрытий и открывание двери не проверены.</p></section>;
}
