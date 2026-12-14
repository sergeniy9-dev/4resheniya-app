import {useState} from 'react';
import {meterState,editMeter,demoMeterVolume} from './waterMeter.js';
export default function WaterMeterControls({project,item,onChange}){
 const state=meterState(project,item.id),[error,setError]=useState('');
 const apply=operation=>{try{onChange(operation());setError('');}catch(e){setError(e.message);}};
 return <section aria-label="Показания счётчика"><h4>Учёт воды · м³</h4>
 <output>{state.readingM3.toFixed(3)} м³</output>
 <form key={item.id+':'+state.readingM3+':'+state.channel+':'+state.deviceId} onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);apply(()=>editMeter(project,item.id,{readingM3:Number(data.get('reading')),channel:String(data.get('channel')),deviceId:String(data.get('device'))}));}}>
 <label className="pe-field">Начальные или текущие показания, м³<input name="reading" type="number" step=".001" min={state.readingM3} required defaultValue={state.readingM3}/></label>
 <label className="pe-field">Канал умного дома<select name="channel" defaultValue={state.channel}><option value="none">Не настроен</option><option value="pulse">Импульсный выход</option><option value="mbus">M-Bus · проектное подключение</option><option value="radio">Радиоканал · проектное подключение</option></select></label>
 <label className="pe-field">Идентификатор устройства<input name="device" maxLength={120} defaultValue={state.deviceId}/></label>
 <button className="vw-button">Сохранить параметры</button></form>
 <button className="vw-button" onClick={()=>apply(()=>demoMeterVolume(project,item.id))}>Тест: пропустить 10 л</button>
 <button className="vw-button" onClick={()=>apply(()=>editMeter(project,item.id,{preparedM3:state.readingM3}))}>Подготовить показания</button>
 {state.preparedM3!==null&&<p>Подготовлено: {state.preparedM3.toFixed(3)} м³. Не отправлено.</p>}
 <p>Тестовый объём вводится явно, не вычисляется из стрелок. Канал и идентификатор — параметры проекта: связь с оборудованием, УК и оплатой пока не подключена.</p>
 {error&&<p role="alert">{error}</p>}</section>;
}
