import { useState } from 'react';
import { floorSurfaces } from './surfaceCommands.js';
import { wallFinishFaces } from './wallFinishFaces.js';
import WallFinishQuickEditor from './WallFinishQuickEditor.jsx';
import { defaultFinishes } from './projectWorkflow.js';
import { applyFinishToUnassignedFaces } from './wallFinishQuantities.js';
import WallSystemsPanel from './WallSystemsPanel.jsx';

const fmt = number => number.toLocaleString('ru-RU', { maximumFractionDigits: 2 });

export default function RoomWallFinishes({ project, onChange, onPreview }) {
  const plan = { ...project.geometry, floorSurfaces: floorSurfaces(project) };
  const faces = plan.walls.flatMap(wall => wallFinishFaces(plan, wall));
  const rooms = [...new Map(faces.map(face => [face.roomId, { id: face.roomId, name: face.roomName }])).values()];
  const [roomId, setRoomId] = useState('');
  const [faceId, setFaceId] = useState('');
  const room = rooms.find(item => item.id === roomId) || rooms[0];
  const roomFaces = faces.filter(face => face.roomId === room?.id);
  const face = roomFaces.find(item => item.id === faceId) || roomFaces[0];
  const wall = plan.walls.find(item => item.id === face?.wallId);
  const finishes = project.finishes || defaultFinishes();
  const assignments = finishes.wallAssignments || [];
  const assigned = roomFaces.filter(item => assignments.some(value => value.faceId === item.id && value.material && !value.inheritFinish)).length;
  const source = assignments.find(item => item.faceId === face?.id && !item.inheritFinish && item.material);
  const remaining = roomFaces.filter(item => item.id !== face?.id && !assignments.some(value => value.faceId === item.id && value.material && value.finishType && !value.inheritFinish)).length;

  return <section className="pw-room-finishes" aria-labelledby="room-finishes-title">
    <div className="pw-intro"><span className="pw-eyebrow">Материалы по помещениям</span><h3 id="room-finishes-title">Отделка комнаты</h3><p>Выберите поверхность, затем покрытие и оттенок. Размеры уже взяты из планировки.</p></div>
    {!face ? <p className="pe-hint">Сначала замкните контуры помещений в планировке. После распознавания комнат здесь появятся их поверхности.</p> : <>
      <div className="pw-room-heading"><label className="pe-field"><span>Помещение</span><select aria-label="Помещение отделки" value={room.id} onChange={event => { setRoomId(event.target.value); setFaceId(''); }}>{rooms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><p>{assigned} из {roomFaces.length}<small>поверхностей с индивидуальной отделкой</small></p></div>
      <div className="pw-room-layout"><div className="pw-room-surfaces"><div className="pw-face-list" aria-label="Поверхности помещения">{roomFaces.map((item, index) => {
        const assignment = assignments.find(value => value.faceId === item.id && !value.inheritFinish);
        return <button type="button" key={item.id} aria-pressed={item.id === face.id} onClick={() => setFaceId(item.id)}><i style={{ background: assignment?.color || finishes.wall.color }}/><span><strong>Стена {index + 1} · {fmt(item.to - item.from)} м</strong><small>{assignment?.material || 'Общая отделка'}</small></span></button>;
      })}</div><div className="pw-copy-finish"><strong>Один стиль для комнаты</strong><p>{remaining > 0 ? `Повторить выбранную отделку на ${remaining} стенах без своего материала. Уже оформленные стены сохранятся.` : 'Все стены комнаты уже оформлены. Каждую можно изменить отдельно.'}</p><button className="vw-button" type="button" data-testid="repeat-room-finish" disabled={!source || remaining===0} onClick={()=>{onChange({finishes:applyFinishToUnassignedFaces(finishes,face.id,roomFaces)});onPreview();}}>Применить к остальным{remaining>0 ? ` · ${remaining}` : ''}</button></div></div><div className="pw-face-editor"><WallFinishQuickEditor key={face.id} project={project} wall={wall} face={face} onChange={onChange} onPreview={onPreview}/><WallSystemsPanel key={'systems-'+face.id} project={project} face={face} onChange={onChange} /></div></div>
    </>}
  </section>;
}
