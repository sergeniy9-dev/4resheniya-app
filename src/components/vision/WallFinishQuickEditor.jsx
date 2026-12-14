import { useRef, useState } from 'react';
import { Paintbrush, RotateCcw } from 'lucide-react';
import { defaultFinishes } from './projectWorkflow.js';
import WallPreparationEditor from './WallPreparationEditor.jsx';
import BoxWorkEditor from './BoxWorkEditor.jsx';
import WallFinishPreview from './WallFinishPreview.jsx';
import WallTexturePicker from './WallTexturePicker.jsx';
import WallMaterialCatalog from './WallMaterialCatalog.jsx';
import WallLayersPreview from './WallLayersPreview.jsx';
import { resetWallFinish, wallFinishArea } from './wallFinishQuantities.js';
import {wallFaceLevels,wallFinishIntervals} from './wallFinishElevation.js';
import { wallConstructionSection } from './wallConstruction.js';
import { WALL_MATERIALS } from '../../data/openingTypes.js';

const PRESETS = [
  { id:'paint', label:'Краска', material:'Интерьерная краска', color:'#ded8cd' },
  { id:'tile', label:'Плитка', material:'Керамическая плитка', color:'#c6b28c' },
  { id:'wallpaper', label:'Обои', material:'Обои', color:'#c9c2b2' },
  { id:'decorative-plaster', label:'Штукатурка', material:'Декоративная штукатурка', color:'#bca98e' },
];

export default function WallFinishQuickEditor({ project, wall, face, onChange, onPreview, catalogFaces, onMaterialDraft,
  initialZone, initialLayersOpen, systemsPanel, assemblyOpen, onAssemblyChange }) {
  const settings = useRef(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [section, setSection] = useState(initialLayersOpen ? 'construction' : 'appearance');
  const [layersOpen, setLayersOpen] = useState(Boolean(initialLayersOpen));
  const [activeZone, setActiveZone] = useState(initialZone === 'upper' ? 'upper' : 'lower');
  const finishes = project.finishes || defaultFinishes();
  const assignments = finishes.wallAssignments || [];
  const current = assignments.find(item => item.faceId === face?.id);
  const levels=face?wallFaceLevels(project,face):{floorM:0,clearHeightM:project.geometry.height};
  const roomHeight=levels.clearHeightM;
  const finishPatch = patch => {
    const item = { faceId:face.id, wallId:wall.id, roomId:face.roomId, side:face.side, from:face.from, to:face.to, finishType:'paint', material:finishes.wall.material, color:finishes.wall.color, heightM:roomHeight, fullHeight:current ? (current.fullHeight ?? (current.heightM===project.geometry.height)) : true, tileWidthMm:600, tileHeightMm:300, jointMm:2, rollWidthM:.53, rollLengthM:10.05, repeatMm:0, matchType:'free', batch:'', ...current, ...patch };
    return { finishes:{ ...finishes, wallAssignments:[...assignments.filter(old => old.faceId !== face.id), item] } };
  };
  const commit = patch => {
    if (!face) return;
    onChange(finishPatch(patch));
    onPreview();
  };
  const submit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const rawHeight = Number(data.get('heightM'));
    const enteredHeight = split ? Math.max(.1, Math.min(roomHeight - .1, Number.isFinite(rawHeight) ? rawHeight : splitHeight)) : rawHeight;
    commit({ inheritFinish:false, finishType:value.finishType, material:String(data.get('material')).trim(), fullHeight:Boolean(split), heightM:split ? roomHeight : enteredHeight, splitFinish:split ? {...split, heightM:enteredHeight} : undefined, color:String(data.get('color')), tileWidthMm:Number(data.get('tileWidthMm')), tileHeightMm:Number(data.get('tileHeightMm')), jointMm:Number(data.get('jointMm')), rollWidthM:Number(data.get('rollWidthM')||.53), rollLengthM:Number(data.get('rollLengthM')||10.05), repeatMm:Number(data.get('repeatMm')||0), matchType:String(data.get('matchType')||'free'), batch:String(data.get('batch')||'').trim() });
  };
  const reset = () => {
    onChange({ finishes:resetWallFinish(finishes, face?.id, roomHeight) });
    onPreview();
  };
  const value = { finishType:'paint', material:finishes.wall.material, color:finishes.wall.color, heightM:roomHeight, tileWidthMm:600, tileHeightMm:300, jointMm:2, rollWidthM:.53, rollLengthM:10.05, repeatMm:0, matchType:'free', batch:'', ...current, ...((current?.fullHeight===true || (current?.fullHeight===undefined && current?.heightM===project.geometry.height))?{heightM:roomHeight}:{}), ...(current?.inheritFinish ? { finishType:'paint', material:finishes.wall.material, color:finishes.wall.color, heightM:roomHeight, texture:undefined, splitFinish:undefined, fullHeight:true } : {}) };
  const split = !current?.inheritFinish && value.splitFinish?.enabled ? value.splitFinish : null;
  const splitHeight = split?.heightM || Math.round(roomHeight * .5 * 100) / 100;
  const upperHeight = Math.max(.1, Math.round((roomHeight - splitHeight) * 100) / 100);
  const zoneValue=split&&activeZone==='upper'?split:value;
  const commitZone=patch=>split&&activeZone==='upper'?commit({inheritFinish:false,heightM:roomHeight,splitFinish:{...split,...patch}}):commit({inheritFinish:false,...patch});
  const editorHeight = split ? splitHeight : value.heightM;
  const zones=face?wallFinishIntervals(project,face,value):[];
  const area = zones.reduce((sum,z)=>sum+wallFinishArea(project.geometry,face,z.topM,z.bottomM),0);
  const repeatM = value.repeatMm / 1000;
  const cutLength = repeatM > 0 ? Math.ceil(value.heightM / repeatM) * repeatM + (value.matchType === 'offset' ? repeatM / 2 : 0) : value.heightM + .1;
  const strips = face ? Math.ceil((face.to - face.from) / value.rollWidthM) : 0;
  const stripsPerRoll = Math.max(0, Math.floor(value.rollLengthM / cutLength));
  const rolls = stripsPerRoll > 0 ? Math.ceil(strips / stripsPerRoll) : null;
  const unified = Boolean(onMaterialDraft);
  const construction = unified && section === 'construction' && wall.construction
    ? wallConstructionSection(wall, project.geometry.height, project.geometry.openings) : null;
  const hasLayers = Boolean(wall.construction || wall.frameAssembly);
  if (catalogOpen && face && onMaterialDraft) return <WallMaterialCatalog project={project} finishes={finishes}
    faces={catalogFaces} face={face} value={zoneValue} zone={split ? activeZone : 'all'}
    onDraft={onMaterialDraft} onApply={next => { onChange({ finishes: next }); onPreview(); }} onClose={() => setCatalogOpen(false)}/>;

  return <section className={'vw-wall-finish-quick'+(unified?' wmc-wall':'')}>
    {unified && <nav className="wmc-options wmc-wall-tabs" aria-label="Разделы стены">
      {[['appearance','Внешний вид'],['construction','Конструкция'],['work','Работы и объёмы']].map(([id,label]) =>
        <button key={id} type="button" aria-pressed={section === id} onClick={() => {
          if (id !== 'construction') {
            if (assemblyOpen) onAssemblyChange(false);
            setLayersOpen(false);
          }
          setSection(id);
        }}>{label}</button>)}
    </nav>}
    {unified && section === 'construction' && <div className="wmc-wall-section">
      <h3>{WALL_MATERIALS[wall.material]?.name || 'Стена'} · {Math.round(wall.thickness * 1000)} мм</h3>
      <dl className="vw-wall-properties">
        <dt>Длина</dt><dd>{Math.hypot(wall.x2-wall.x1, wall.z2-wall.z1).toLocaleString('ru-RU',{maximumFractionDigits:2})} м</dd>
        <dt>Высота</dt><dd>{wall.height ?? project.geometry.height} м</dd>
        <dt>Проёмы</dt><dd>{project.geometry.openings.filter(opening => opening.wallId === wall.id).length}</dd>
      </dl>
      <div className="wmc-construction-actions">
        {hasLayers && <button type="button" className="vw-button" aria-pressed={layersOpen} onClick={()=>{
          if (assemblyOpen) onAssemblyChange(false);
          setLayersOpen(value=>!value);
        }}>{layersOpen?'Скрыть слои':'Разнести слои'}</button>}
        {wall.frameAssembly && <button type="button" className="vw-button" aria-pressed={assemblyOpen} onClick={()=>{
          setLayersOpen(false);
          onAssemblyChange(!assemblyOpen);
        }}>{assemblyOpen?'Закрыть разрез в 3D':'Раскрыть перегородку в 3D'}</button>}
      </div>
      {layersOpen && <WallLayersPreview wall={wall} height={wall.height??project.geometry.height} openings={project.geometry.openings}/>}
      {construction ? <ol className="wmc-layer-list">{construction.rows.map(layer =>
        <li key={layer.id}><span>{layer.material}</span><strong>{layer.thicknessMm} мм</strong></li>
      )}</ol> : wall.frameAssembly ? <ol className="wmc-layer-list">
        <li><span>Две стороны обшивки ГКЛ</span><strong>по 12,5 мм</strong></li>
        <li><span>Металлический каркас</span><strong>{wall.frameAssembly.profileMm} мм</strong></li>
        {wall.frameAssembly.insulation && <li><span>Заполнение каркаса</span><strong>{wall.frameAssembly.insulation.thicknessMm} мм</strong></li>}
      </ol> : <p className="vw-muted">Задайте состав стены в «Планировке и размерах», чтобы посмотреть её по слоям.</p>}
      {systemsPanel}
    </div>}
    <div hidden={unified && section !== 'appearance'}>
    {!unified && <div className="vw-form-divider"><Paintbrush size={14}/> Как будет выглядеть стена</div>}
    {!face && <p className="vw-muted">Выберите сторону стены внутри комнаты.</p>}
    {face && !unified && <WallFinishPreview project={project} face={face} value={value} baseColor={finishes.wall.color}/>}
    {split&&<div className="wf-coverage" aria-label="Редактируемая зона">{[['lower','Нижняя зона'],['upper','Верхняя зона']].map(([id,label])=><button type="button" key={id} aria-pressed={activeZone===id} onClick={()=>setActiveZone(id)}>{label}</button>)}</div>}
    {face&&(!unified || levels.floorM!==0)&&<p className="vw-muted">{face.roomName} · высоты от чистого пола ({Math.round(levels.floorM*1000)} мм от общего нуля).</p>}
    {levels.floorM<0&&<p className="vw-muted">Пол ниже основания стены: участок ниже общего нуля не смоделирован и не входит в площадь/расход смеси.</p>}
    {face && onMaterialDraft && <div className="wmc-current">
      <i style={{backgroundColor:zoneValue.color}} aria-hidden="true"/>
      <div><small>Текущее покрытие</small><strong>{zoneValue.material}</strong>
      {zoneValue.texture && zoneValue.texture.name !== zoneValue.material && <small>{zoneValue.texture.name}</small>}</div>
      <button type="button" className="vw-button" data-testid="open-wall-materials" onClick={() => {
      onPreview();
      setCatalogOpen(true);
    }}><Paintbrush size={15}/>Сменить</button></div>}
    {unified && face && <details className="wf-exact-settings"><summary>Развёртка стены</summary>
      <WallFinishPreview project={project} face={face} value={value} baseColor={finishes.wall.color}/>
    </details>}
    <WallTexturePicker key={(face?.id||wall.id)+'-'+activeZone} showSamples={!unified} value={zoneValue} disabled={!face} onChange={texture=>commitZone({texture})}/>
    {(!unified || (split && activeZone==='upper')) && <details className="wf-exact-settings"><summary>Параметры {split?(activeZone==='upper'?'верхней':'нижней'):'выбранной'} зоны</summary><label className="vw-field"><span>Материал / коллекция</span><input value={zoneValue.material||''} maxLength={500} onChange={e=>commitZone({material:e.target.value})}/></label>{!unified && <label className="vw-field"><span>Свой цвет</span><input type="color" value={zoneValue.color||'#ded8cd'} onChange={e=>commitZone({color:e.target.value})}/></label>}{zoneValue.finishType==='tile'&&[['tileWidthMm','Ширина плитки, мм',600,20,3000],['tileHeightMm','Высота плитки, мм',300,20,3000],['jointMm','Шов, мм',2,0,20]].map(([key,label,fallback,min,max])=><label className="vw-field" key={key}><span>{label}</span><input type="number" min={min} max={max} step=".1" value={zoneValue[key]??fallback} onChange={e=>{const n=Number(e.target.value);if(Number.isFinite(n)&&n>=min&&n<=max)commitZone({[key]:n});}}/></label>)}</details>}
    {!unified && <><p className="wf-step-label">1. Покрытие {split ? (activeZone === 'upper' ? 'верхней зоны' : 'нижней зоны') : ''}</p>
    <div className="vw-finish-palette">{PRESETS.map(preset=><button key={preset.id} type="button" disabled={!face} aria-pressed={split ? (activeZone === 'upper' ? split.finishType===preset.id : value.finishType===preset.id) : value.finishType===preset.id} className={(split ? (activeZone === 'upper' ? split.finishType===preset.id : value.finishType===preset.id) : value.finishType===preset.id)?'active':''} onClick={()=>split && activeZone === 'upper' ? commit({splitFinish:{...split,finishType:preset.id,material:preset.material,color:preset.color,texture:undefined}}) : commit({inheritFinish:false, finishType:preset.id, material:preset.material, color:preset.color, texture:undefined})}><i style={{background:preset.color}}/>{preset.label}</button>)}</div>
    <p className="wf-step-label">2. Оттенок {split ? (activeZone === 'upper' ? 'верхней зоны' : 'нижней зоны') : ''}</p>
    <div className="wf-colors" aria-label="Оттенок покрытия">{[
      ['Молочный','#ded8cd'], ['Песочный','#c6b28c'], ['Серый','#a4a5a1'],
      ['Шалфей','#9da994'], ['Глина','#ba8873'], ['Графит','#555b60'],
    ].map(([name, color]) => <button key={color} type="button" disabled={!face} aria-label={name} aria-pressed={split ? (activeZone === 'upper' ? split.color===color : value.color===color) : value.color===color} title={name} onClick={()=>split && activeZone === 'upper' ? commit({splitFinish:{...split,color}}) : commit({inheritFinish:false, finishType:value.finishType, material:value.material, heightM:value.heightM, color})}><i style={{background:color}}/><span>{name}</span></button>)}</div>
    </>}
    <p className="wf-step-label">{unified ? 'Высота покрытия' : '3. Где применить'}</p>
    <div className="wf-coverage" aria-label="Высота покрытия">{[
      ['На всю высоту', roomHeight, 'full'],
      ['Нижняя половина', Math.round(roomHeight * 50) / 100, 'half'],
    ].map(([label, heightM, id]) => <button key={id} data-coverage={id} type="button" disabled={!face} aria-pressed={id === 'half' ? Boolean(split) : !split && Math.abs(value.heightM-heightM)<.001} onClick={()=>id === 'half' ? commit({inheritFinish:false, heightM:roomHeight, splitFinish:split || { enabled:true, heightM, finishType:'paint', material:'Интерьерная краска', color:'#ded8cd' }}) : commit({inheritFinish:false, finishType:value.finishType, material:value.material, color:value.color, heightM, fullHeight:true, splitFinish:undefined})}>{id === 'half' ? 'Разделить 50/50' : label}<small>{heightM.toLocaleString('ru-RU')} м</small></button>)}<button type="button" disabled={!face} onClick={()=>{settings.current.open=true;settings.current.querySelector('[name="heightM"]').focus();}}>Своя высота</button></div>
    {!unified && <div className="wf-split-card"><div><strong>Вторая часть стены</strong><small>Нижняя и верхняя зоны могут иметь разные материалы и оттенки.</small></div><button type="button" className={split ? 'active' : ''} disabled={!face} onClick={()=>commit(split ? { splitFinish: undefined } : { splitFinish:{ enabled:true, heightM:Math.round(roomHeight*.5*100)/100, finishType:'tile', material:'Керамическая плитка', color:'#c6b28c', tileWidthMm:600, tileHeightMm:300, jointMm:2 } })}>{split ? 'Убрать разделение' : 'Разделить стену'}</button></div>}
    {split && <div className="wf-split-editor"><div className="wf-zone-heights"><label className="vw-field"><span>Низ, м</span><input type="number" min=".1" max={roomHeight-.1} step=".01" value={splitHeight} onChange={event=>{const raw=Number(event.target.value); if(Number.isFinite(raw)) commit({splitFinish:{...split,heightM:Math.max(.1,Math.min(roomHeight-.1,raw))}});}}/></label><label className="vw-field"><span>Верх, м</span><input type="number" min=".1" max={roomHeight-.1} step=".01" value={upperHeight} onChange={event=>{const raw=Number(event.target.value); if(Number.isFinite(raw)) commit({splitFinish:{...split,heightM:Math.max(.1,Math.min(roomHeight-.1,roomHeight-raw))}});}}/></label></div><p className="vw-muted">Верхняя зона автоматически занимает оставшуюся высоту до потолка.</p><div className="wf-split-preview"><span style={{background:value.color}}>Низ · {value.material}</span><span style={{background:split.color}}>Верх · {split.material}</span></div>{!unified && <><p className="wf-step-label">Нижняя зона · {value.material}</p><div className="vw-finish-palette">{PRESETS.map(preset=><button key={preset.id} type="button" className={value.finishType===preset.id?'active':''} onClick={()=>commit({finishType:preset.id,material:preset.material,color:preset.color,texture:undefined})}><i style={{background:preset.color}}/>{preset.label}</button>)}</div><div className="wf-colors">{[['Молочный','#ded8cd'],['Песочный','#c6b28c'],['Серый','#a4a5a1'],['Шалфей','#9da994'],['Глина','#ba8873'],['Графит','#555b60']].map(([name,color])=><button key={color} type="button" aria-pressed={value.color===color} onClick={()=>commit({color})}><i style={{background:color}}/><span>{name}</span></button>)}</div></>}</div>}
    {!unified && value.finishType==='tile' && <div className="wf-formats"><p className="wf-step-label">Формат плитки</p><div>{[[600,300],[600,600],[1200,600]].map(([width,height])=><button type="button" key={width+'x'+height} disabled={!face} aria-pressed={value.tileWidthMm===width&&value.tileHeightMm===height} onClick={()=>commit({inheritFinish:false,tileWidthMm:width,tileHeightMm:height})}>{width/10} × {height/10} см</button>)}</div><small>Форматы для эскиза. Размер и шов уточняются по выбранной коллекции.</small></div>}
    {!unified && face && <div className="vw-finish-summary"><strong>{area.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} м²</strong><span>покрытия · проёмы уже вычтены</span><small>Изменения применяются сразу к этой поверхности.</small></div>}
    <details className="wf-exact-settings" ref={settings}><summary>{split?'Нижняя зона: раскладка, рулоны и граница зон':'Название, свой цвет и точные параметры'}</summary>
    <form data-testid="wall-finish-parameters" key={(face?.id||wall.id)+'-'+JSON.stringify(current)} onSubmit={submit}>
      <label className="vw-field"><span>Материал / коллекция</span><input name="material" defaultValue={value.material} required/></label>
      <div className="vw-finish-row"><label className="vw-field"><span>{split ? 'Граница зон, м от пола' : 'Высота, м'}</span><input name="heightM" required type="number" min=".1" max={roomHeight - (split ? .1 : 0)} step=".01" defaultValue={editorHeight}/></label><label className="vw-field"><span>Цвет</span><input name="color" type="color" defaultValue={value.color}/></label></div>
      {(value.finishType==='tile')&&<details className="vw-finish-details"><summary>Раскладка плитки</summary><div className="vw-finish-row"><label className="vw-field"><span>Ширина, мм</span><input name="tileWidthMm" type="number" min="20" max="3000" defaultValue={value.tileWidthMm}/></label><label className="vw-field"><span>Высота, мм</span><input name="tileHeightMm" type="number" min="20" max="3000" defaultValue={value.tileHeightMm}/></label></div><label className="vw-field"><span>Шов, мм</span><input name="jointMm" type="number" min="0" max="20" step=".1" defaultValue={value.jointMm}/></label></details>}
      {(value.finishType==='wallpaper')&&<details className="vw-finish-details" open><summary>Рулон и совмещение рисунка</summary><div className="vw-finish-row"><label className="vw-field"><span>Ширина рулона, м</span><input name="rollWidthM" type="number" min=".3" max="2" step=".01" defaultValue={value.rollWidthM}/></label><label className="vw-field"><span>Длина рулона, м</span><input name="rollLengthM" type="number" min="1" max="100" step=".01" defaultValue={value.rollLengthM}/></label></div><div className="vw-finish-row"><label className="vw-field"><span>Раппорт, мм</span><input name="repeatMm" type="number" min="0" max="3000" defaultValue={value.repeatMm}/></label><label className="vw-field"><span>Совмещение</span><select name="matchType" defaultValue={value.matchType}><option value="free">Свободное</option><option value="straight">Прямое</option><option value="offset">Смещённое</option></select></label></div><label className="vw-field"><span>Партия / batch</span><input name="batch" defaultValue={value.batch} placeholder="Одинаковая партия для всех рулонов"/></label><p className="vw-muted">{rolls === null ? 'Из этого рулона не получается ни одного целого полотна. Увеличьте длину рулона или измените параметры.' : `Предварительно: ${strips} полотен · ${stripsPerRoll} из рулона · ${rolls} рул. Без оптимизации обрезков и вычета проёмов.`}</p></details>}
      {value.finishType!=='tile'&&<><input type="hidden" name="tileWidthMm" value={value.tileWidthMm}/><input type="hidden" name="tileHeightMm" value={value.tileHeightMm}/><input type="hidden" name="jointMm" value={value.jointMm}/></>}
      {value.finishType!=='wallpaper'&&<><input type="hidden" name="rollWidthM" value={value.rollWidthM}/><input type="hidden" name="rollLengthM" value={value.rollLengthM}/><input type="hidden" name="repeatMm" value={value.repeatMm}/><input type="hidden" name="matchType" value={value.matchType}/><input type="hidden" name="batch" value={value.batch}/></>}
      <div className="vw-finish-actions"><button className="vw-button" type="submit">Применить параметры</button>{current&&!current.inheritFinish&&<button className="vw-button" type="button" onClick={reset}><RotateCcw size={13}/>Вернуть общий материал</button>}</div>
    </form>
    </details>
    </div>
    <div hidden={unified && section !== 'work'}>
    {unified && face && <div className="vw-finish-summary"><strong>{area.toLocaleString('ru-RU', {maximumFractionDigits:2})} м²</strong>
      <span>Выбранная грань · за вычетом проёмов</span><small>Расход финишного покрытия в этой карточке не рассчитан.</small></div>}
    <details className="wf-installation" open={unified || undefined}><summary>Подготовка и монтаж{current?.preparation ? ' · расчёт задан' : ''}</summary><p className="vw-muted">Для ведомости работ: смесь, расход и подрозетники. Площадь берётся из проекта; данные продукта — из его инструкции.</p>
    {face&&<WallPreparationEditor key={'preparation-'+face.id} project={project} face={face} value={current?.preparation} projectForPreparation={preparation=>({...project,...finishPatch({preparation})})} onCommit={preparation=>commit({preparation})}/>}
    {face&&<BoxWorkEditor key={'boxes-'+face.id} value={current?.boxWork} onCommit={boxWork=>commit({boxWork})}/>}
    </details>
    </div>
  </section>;
}


