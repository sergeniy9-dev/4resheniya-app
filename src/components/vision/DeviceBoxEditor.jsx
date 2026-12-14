import {useMemo,useState} from 'react';
import {floorSurfaces} from './surfaceCommands.js';
import {wallFinishFaces} from './wallFinishFaces.js';
import {validateDeviceBox,deviceBoxPlacement} from './deviceBox.js';
export default function DeviceBoxEditor({project,device,onCommit}) {
  const [error,setError]=useState('');
  const faces=useMemo(()=>{const plan={...project.geometry,floorSurfaces:floorSurfaces(project)};return plan.walls.flatMap(w=>wallFinishFaces(plan,w));},[project]);
  const box=device.mountingBox;
  const placement=box?deviceBoxPlacement(device,project.geometry,faces):null;
  return <details><summary>Подрозетник этого прибора</summary><p>Один корпус связан с прибором и следует за ним. При переносе к другой стене требуется новая привязка. Удалите дублирующую ручную позицию из ведомости грани.</p><form key={JSON.stringify(box)} className="pe-form" onSubmit={e=>{e.preventDefault();try{const d=new FormData(e.currentTarget),value={name:d.get('name'),faceId:d.get('faceId')};for(const k of ['holeDiameterMm','holeDepthMm','boxDiameterMm','boxDepthMm']) value[k]=Number(d.get(k));onCommit(validateDeviceBox(value));setError('');}catch(c){setError(c.message);}}}>
    <label className="pe-field">Изделие<input name="name" required maxLength="100" defaultValue={box?.name||''}/></label>
    <label className="pe-field">Грань<select name="faceId" required defaultValue={box?.faceId||''}><option value="">Выберите</option>{box&&!faces.some(f=>f.id===box.faceId)&&<option value={box.faceId}>Устаревшая грань</option>}{faces.map(f=><option key={f.id} value={f.id}>{f.roomName} · {f.wallId} · {f.from.toFixed(2)}–{f.to.toFixed(2)}</option>)}</select></label>
    {[['holeDiameterMm','Диаметр отверстия'],['holeDepthMm','Глубина отверстия'],['boxDiameterMm','Диаметр корпуса'],['boxDepthMm','Глубина корпуса']].map(([k,label])=><label key={k} className="pe-field">{label}, мм<input name={k} type="number" required min=".1" max="1000" step="any" defaultValue={box?.[k]??''}/></label>)}
    <button className="vw-button" type="submit">Сохранить подрозетник</button>{box&&<button className="vw-button" type="button" onClick={()=>onCommit(null)}>Убрать подрозетник</button>}
  </form>{error&&<p role="alert">{error}</p>}{placement&&<p role={placement.error?'alert':'status'}>{placement.error||'Геометрическая привязка подтверждена. Допустимость отверстия в конструкции требует отдельной проверки.'}</p>}</details>;
}
