import {useEffect,useRef,useState,useId} from 'react';
import {LAYER_ROLES} from './constructionLayers.js';
import {FLOOR_PRESENTATION_MODES,floorPresentation} from './floorPresentation.js';
const fmt=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:3});
export default function FloorLayerRibbon({roomName,section,levels,mode,onMode,layerId,onLayer,onEdit,onClose,nodeControl,nodeActive=false}) {
 const {selected,index,stageLabel}=floorPresentation(section,{mode,layerId});
 const list=useRef(null);
 const [collapsed,setCollapsed]=useState(false),contentId=useId();
 useEffect(()=>{list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});},[layerId,mode]);
 return <section className="vw-floor-ribbon" aria-label="Просмотр конструкции пола" data-testid="floor-layer-ribbon" data-mode={mode} data-collapsed={collapsed}>
  <header><div><span className="vw-floor-ribbon__eyebrow">{mode==='stages'?'Проектная последовательность':'Как устроено'}</span><strong>{roomName} · пол</strong></div><div className="vw-floor-ribbon__utilities">{onEdit&&<button type="button" onClick={()=>onEdit(selected?.id||'')} data-testid="floor-layer-edit">Изменить состав</button>}{!nodeActive&&<button type="button" data-testid="floor-layer-collapse" aria-expanded={!collapsed} aria-controls={contentId} aria-label={collapsed?'Развернуть просмотр пола':'Свернуть просмотр пола'} onClick={()=>setCollapsed(value=>!value)}>{collapsed?'⌄':'⌃'}</button>}{onClose&&<button type="button" aria-label="Закрыть просмотр пола" onClick={onClose}>×</button>}</div></header>
  {nodeControl&&<div className="vw-floor-ribbon__node">{nodeControl}</div>}
  <div id={contentId} hidden={collapsed||nodeActive}>
  <div className="vw-floor-ribbon__modes" role="group" aria-label="Представление пола">{FLOOR_PRESENTATION_MODES.map(([id,label])=><button key={id} type="button" disabled={!section&&id!=='finish'} aria-pressed={mode===id} onClick={()=>onMode(id)}>{label}</button>)}</div>
  {levels?.explicit&&<p data-testid="floor-ribbon-level">От общего нуля: основание {fmt(levels.baseMm)} мм → чистый пол {fmt(levels.finishedMm)} мм. Привязка задана в модели, не подтверждает фактический обмер.</p>}
  {mode!=='finish'&&section&&<>
   <div ref={list} className="vw-floor-ribbon__layers" role="group" aria-label="Слои выбранной комнаты"><button type="button" aria-pressed={!selected} onClick={()=>onLayer('')}>Все слои<small>{fmt(section.thicknessMm)} мм</small></button>{section.rows.map((l,i)=><button type="button" key={l.id} data-role={l.role} data-testid={`floor-layer-${i}`} aria-pressed={selected?.id===l.id} onClick={()=>onLayer(l.id)}><i aria-hidden="true"/><small>{i+1} · {LAYER_ROLES[l.role]||'Слой'}</small><span>{l.material}</span><small>{fmt(l.thicknessMm)} мм</small></button>)}</div>
   {mode==='stages'&&<div className="vw-floor-ribbon__progress" aria-label="Последовательность сборки"><button type="button" aria-label="Предыдущий слой" disabled={index===0||!section.rows.length} onClick={()=>onLayer(section.rows[index<0?section.rows.length-1:index-1].id)}>←</button><span>{stageLabel}</span><button type="button" aria-label="Следующий слой" disabled={index<0||index===section.rows.length-1} onClick={()=>onLayer(section.rows[index+1].id)}>→</button></div>}
   {selected&&<div className="vw-floor-ribbon__details" aria-live="polite"><strong>{selected.material}</strong><dl><div><dt>Отметки от чистого пола</dt><dd>{fmt(selected.bottomMm)}…{fmt(selected.topMm)} мм</dd></div><div><dt>Объём брутто</dt><dd>{fmt(selected.volumeM3)} м³</dd></div><div><dt>Масса</dt><dd>{selected.massKg==null?'Нет плотности':`${fmt(selected.massKg)} кг`}</dd></div></dl><small>Источник: {selected.source||'не задан — параметры требуют уточнения'}</small></div>}
   <p>{mode==='stages'?'Показано накопление слоёв в порядке проекта, не факт выполнения работ и не проверенная технология монтажа.':'Выберите слой для отдельного просмотра. Разнесение только визуальное: проектные отметки и количества не меняются.'}</p>
  </>}
  {mode==='finish'&&section&&<p>{section.rows.length} слоёв · {fmt(section.thicknessMm)} мм. Раскройте конструкцию, чтобы посмотреть материалы и отметки.</p>}
  {!section&&<p>Конструкция ещё не задана. Добавьте её в разделе «Полы» — отсутствующие слои не подставляются автоматически.</p>}
  </div>
 </section>;
}
