import {useMemo, useState} from 'react';
import {Sofa, Wind, Thermometer, X, ChevronRight, Layers3, Route, Info} from 'lucide-react';
import {airTerminals, selectedAirTerminal, terminalCeilingInspection} from './airExperienceModel.js';
import {calculateClimate} from './climateModel.js';
import {DoorControls} from './ClimatePanel.jsx';
import './AirExperience.css';

const fmt = (v, digits=1) => Number.isFinite(v) ? v.toLocaleString('ru-RU',{maximumFractionDigits:digits}) : '—';
const STATUS = {unconfigured:'Задайте исходные данные', invalid:'Ошибка исходных данных', incomplete:'Баланс неполный', infeasible:'Расходы не согласованы', undetermined:'Тепловой баланс не определён', calculated:'Эскизный баланс рассчитан'};

export default function AirExperience({project, mode, onMode, selection, onSelect, focusRoomId, onFocus, inspection, onInspection, onCalculation, onProperties, onDoorAngle, disabled=false, hidden=false, onHidden,compact=false,panelOpen=false,onPanelToggle}) {
  const active=mode!=='interior', heat=mode==='heat';
  const terminals=useMemo(()=>active?airTerminals(project):[],[project,active]);
  const result=useMemo(()=>active?calculateClimate(project):{rooms:[],status:'unconfigured'},[project,active]);
  const terminal=selectedAirTerminal(terminals,selection), branch=terminal?.branch;
  const cut=useMemo(()=>terminalCeilingInspection(project,terminal),[project,terminal]);
  const [collapsed,setCollapsed]=useState(false);
  const room=result.rooms.find(r=>r.roomId===(terminal?.room?.id || focusRoomId));
  const door=selection?.type==='door' && project.climate?.doors.some(d=>d.openingId===selection.id);
  const selected=terminal || door;
  return <div className="air-experience" data-testid="air-experience" data-mode={mode}>
    {active && (!compact||panelOpen) && <aside className={`air-card ${!compact&&collapsed?'is-collapsed':''}`} aria-label="Воздух и тепло в 3D" data-testid="air-card">
      <div className="air-card-heading"><span>{heat?<Thermometer size={15}/>:<Wind size={15}/>} {heat?'Тепло помещений':'Воздух в интерьере'}</span><button aria-label={compact?'Закрыть данные воздуха':collapsed?'Развернуть карточку воздуха':'Свернуть карточку воздуха'} aria-expanded={compact||!collapsed} onClick={()=>compact?onPanelToggle?.():setCollapsed(v=>!v)}>{!compact&&collapsed?<ChevronRight size={17}/>:<X size={17}/>}</button></div>
      {(compact||!collapsed) && <>
        <label className="air-picker"><span>Точка вентиляции</span><select data-testid="air-terminal-picker" value={terminal?.item.id || ''} disabled={disabled} onChange={e=>{onInspection(false);onSelect(e.target.value?{type:'equipment',id:e.target.value}:null);}}><option value="">Выберите решётку в 3D или здесь</option>{terminals.map(t=><option key={t.item.id} value={t.item.id}>{t.purpose==='supply'?'Приток':'Вытяжка'} · {t.room?.name || t.item.name}</option>)}</select></label>
        {terminal && <>
          <h2>{terminal.purpose==='supply'?'Приточная решётка':'Вытяжная решётка'}</h2><p className="air-room">{terminal.room?.name || 'Помещение не определено'}</p>
          <div className="air-node-preview" aria-label="Схема подключения, не чертёж изделия"><span className="air-node-duct"/><span className="air-node-grille"/><small>Схема: воздуховод · порт · решётка</small></div>
          <div className="air-metrics"><div><b data-testid="air-prescribed-flow">{terminal.ready?fmt(branch.flowM3h):'—'} <small>м³/ч</small></b><span>Заданный расход</span></div><div><b>{terminal.purpose==='supply'&&terminal.ready?fmt(branch.supplyC):'—'} <small>°C</small></b><span>{terminal.purpose==='supply'?'Температура притока':'Не задана для вытяжки'}</span></div></div>
          <p className={`air-binding ${terminal.ready?'is-ready':''}`} data-testid="air-binding" data-status={terminal.ready?'bound':'incomplete'}><i/>{terminal.ready?'Связь актуальна':'Связь / исходные данные неполные'}</p>
          {!terminal.ready && <p className="air-notice">{terminal.errors.join(' ')}</p>}
          {!cut.hole && <p className="air-notice">{cut.reason}</p>}
          <div className="air-actions"><button disabled={disabled||!branch} data-testid="air-select-route" onClick={()=>onSelect({type:'route',id:branch.routeId})}><Route size={14}/>Выбрать трассу</button><button data-testid="air-inspect-ceiling" aria-pressed={inspection} disabled={disabled||!cut.hole} title={cut.reason} onClick={()=>onInspection(!inspection)}><Layers3 size={14}/>{inspection?'Закрыть потолок':'Раскрыть подключение'}</button><button disabled={disabled||!terminal.room} onClick={()=>onFocus(terminal.room.id,terminal.item.position)}>Показать в комнате<ChevronRight size={14}/></button></div>
          <details className="air-details"><summary>Данные ветви и границы расчёта</summary><p>{branch?`Длина ${fmt(branch.lengthM,2)} м · диаметр ${fmt(branch.diameterMm)} мм`:'Расчётная ветвь не задана.'}</p><p>{branch?.loss.status==='calculated'?`Скорость в воздуховоде ${fmt(branch.loss.velocityMs,2)} м/с · локальные потери ветви ${fmt(branch.loss.totalLossPa,2)} Па`:'Потери воздуховода не рассчитаны.'}</p><p>{branch?.source || 'Источник исходных данных не задан.'}</p><p>Другой конец ветви не подтверждает подключение к установке или общедомовой шахте. Направления около решётки — условные указатели, не аэродинамический расчёт.</p><button onClick={onProperties} disabled={disabled}>Свойства объекта</button></details>
        </>}
        {door && <DoorControls project={project} openingId={selection.id} calculated={result} onDoorAngle={onDoorAngle} disabled={disabled}/>}
        {heat && room && <div className="air-room-heat"><span>{room.name}</span><b>{fmt(room.temperatureC)} <small>°C</small></b><p>Средняя стационарная температура комнаты. Не температура поверхности и не поле по точкам.</p></div>}
        {!selected && <div className="air-onboarding"><Wind size={26}/><h2>{heat?'Тепло без лишней раскраски':'Инженерия внутри интерьера'}</h2><p>{heat?'Выберите комнату на мини-плане: увидите её среднюю температуру.':'Выберите решётку: увидите расход, связанную трассу и участок потолка. Двери можно выбрать и открыть в этой же сцене.'}</p></div>}
        <p className="air-calculation-status" data-status={result.status}><Info size={13}/>{STATUS[result.status]}{result.status!=='calculated'&&' · нет рассчитанных направлений'}</p>
        <button className="air-open-calculation" disabled={disabled} data-testid="air-open-calculation" onClick={onCalculation}>Открыть расчёт<ChevronRight size={15}/></button>
      </>}
    </aside>}
    <div className="air-mode-dock"><nav aria-label="Интерьер, воздух и тепло">{[['interior','Интерьер',Sofa],['air','Воздух',Wind],['heat','Тепло',Thermometer]].map(([id,label,Icon])=><button key={id} data-testid={'air-mode-'+id} aria-pressed={mode===id&&!(id==='interior'&&hidden)} disabled={disabled} onClick={()=>onMode(id)}><Icon size={16}/>{label}</button>)}</nav>{active?<>{compact&&<button className="air-mobile-details" data-testid="air-mobile-details" aria-expanded={panelOpen} onClick={onPanelToggle}><Info size={14}/>Данные {heat?'тепла':'воздуха'}</button>}<small>{heat?'Средние температуры · не CFD':'Указатели направлений · не CFD'}</small></>:onHidden&&<button className="air-hidden-toggle" onClick={onHidden} disabled={disabled}>{hidden?'Вернуть интерьер':'Показать скрытое'}</button>}</div>
  </div>;
}
