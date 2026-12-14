import {useMemo,useState} from 'react';
import {DEFAULT_RAISED_FLOOR,raisedFloorLayout} from './raisedFloor.js';
import {setRaisedFloor} from './surfaceCommands.js';
import {RAISED_FLOOR_DEFAULTS,validateRaisedFloorSpec,loadCheck,raisedFloorQuantities,raisedFloorIssues} from './hvac/raisedFloorSpec.js';

const CUT_FIELDS=[['xMm','X от угла, мм',0],['zMm','Z от угла, мм',0],
  ['widthMm','Ширина, мм',20],['depthMm','Глубина, мм',20]];

export default function RaisedFloorEditor({project,room,onChange}) {
  const saved = project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId)?.raisedFloor;
  const [draft,setDraft] = useState({...DEFAULT_RAISED_FLOOR,...saved});
  const [error,setError] = useState('');
  // Паспорт панели и нагрузка. Пока не сохранены в проект, живут в черновике
  // редактора: расчёт виден сразу, а сохранение не требуется для экспериментов.
  const [section,setSection] = useState({
    designLoadKpa: saved?.designLoadKpa ?? null,
    panelWeightKgM2: saved?.panelWeightKgM2 ?? null,
    panelCapacityKpa: saved?.panelCapacityKpa ?? null,
    cutReservePercent: saved?.cutReservePercent ?? RAISED_FLOOR_DEFAULTS.cutReservePercent,
    fixationPerPanel: saved?.fixationPerPanel ?? RAISED_FLOOR_DEFAULTS.fixationPerPanel,
    source: saved?.source ?? '',
    checkedAt: saved?.checkedAt ?? null,
  });
  const {layout,layoutError}=useMemo(()=>{
    try{return {layout:raisedFloorLayout(room,draft)};}catch(cause){return {layoutError:cause.message};}
  },[room,draft]);
  const adjust = (key,value) => setDraft(current=>({...current,[key]:Number(value),
    ...(key==='panelMm'?{offsetXMm:0,offsetZMm:0}:{}),
    ...(['panelMm','offsetXMm','offsetZMm'].includes(key)?{hatches:[]}:{}),
  }));
  const toggle = id => setDraft(current=>({...current,hatches:current.hatches.includes(id)
    ?current.hatches.filter(key=>key!==id):[...current.hatches,id]}));
  function save(value) {
    try {
      // Паспорт панели сохраняется вместе с раскладкой: иначе расчёт раздела
      // остался бы экранным и пропал при перезагрузке.
      const withSection = value === null ? value : { ...value, ...section };
      onChange({surfaceFinishes:setRaisedFloor(project,room.surfaceId,withSection).surfaceFinishes});
      if(value===null){setDraft(DEFAULT_RAISED_FLOOR);setSection({designLoadKpa:null,panelWeightKgM2:null,panelCapacityKpa:null,cutReservePercent:RAISED_FLOOR_DEFAULTS.cutReservePercent,fixationPerPanel:RAISED_FLOOR_DEFAULTS.fixationPerPanel,source:'',checkedAt:null});}
      setError('');
    } catch (cause) {setError(cause.message);}
  }
  return <details className="floor-inspector__details" open={saved?true:undefined}>
    <summary>Фальшпол · панели, опоры и люки</summary>
    <div className="floor-inspector__section">
      {[['panelMm','Сторона панели, мм',300,1200],['thicknessMm','Толщина панели, мм',15,80],['supportMm','Высота опоры, мм',30,1000],
        ['offsetXMm','Смещение сетки по X, мм',0,draft.panelMm-1],['offsetZMm','Смещение сетки по Z, мм',0,draft.panelMm-1]].map(([key,label,min,max])=>
        <label className="pe-field" key={key}><span>{label}</span><input type="number" min={min} max={max} value={draft[key]} onChange={e=>adjust(key,e.target.value)}/></label>)}
      <details className="floor-inspector__details"><summary>Вырезы под колонны и шахты</summary>
        <p>Координаты считаются от верхнего левого угла схемы.</p>
        {draft.cutouts.map((cut,index)=><fieldset key={index}><legend>Вырез {index+1}</legend>
          {CUT_FIELDS.map(([key,label,min])=><label className="pe-field" key={key}><span>{label}</span>
            <input type="number" min={min} value={cut[key]} onChange={event=>{
              const value=Number(event.target.value);
              setDraft(current=>({...current,cutouts:current.cutouts.map((item,i)=>i===index?{...item,[key]:value}:item)}));
            }}/></label>)}
          <button type="button" className="vw-button" onClick={()=>setDraft(current=>({...current,cutouts:current.cutouts.filter((_,i)=>i!==index)}))}>Убрать вырез {index+1}</button>
        </fieldset>)}
        <button type="button" className="vw-button" disabled={draft.cutouts.length>=24} onClick={()=>setDraft(current=>({...current,
          cutouts:[...current.cutouts,{xMm:500,zMm:500,widthMm:300,depthMm:300}],
        }))}>Добавить вырез</button>
      </details>
      {layout&&<>
        <p>Нажмите на целую панель, чтобы добавить или убрать люк. После смещения сетки или смены модуля отметьте люки заново.</p>
        <svg viewBox={`${layout.x-.08} ${layout.z-.08} ${layout.width+.16} ${layout.depth+.16}`} width="100%" role="group" aria-label="План панелей и опор фальшпола">
          {layout.panels.map(panel=><path key={panel.id}
            d={panel.polygons.map(poly=>'M'+poly.map(p=>p.x+','+p.z).join('L')+'Z').join(' ')}
            fill={panel.hatch?'#ecae54':panel.cut?'#788693':'#b7cfcc'} stroke={panel.cut?'none':'#42565c'} strokeWidth=".02"
            {...(!panel.cut?{className:'raised-floor-panel-button',role:'button',tabIndex:0,'aria-label':'Люк, панель '+panel.id,'aria-pressed':panel.hatch,
              onClick:()=>toggle(panel.id),onKeyDown:event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();toggle(panel.id);}}}: {})}/>)}
          {layout.supports.map((p,i)=><circle key={i} cx={p.x} cy={p.z} r=".025" fill="#344f53" pointerEvents="none"/>)}
        </svg>
        <svg viewBox={`0 0 ${draft.panelMm} ${layout.heightMm+12}`} width="100%" style={{maxHeight:120}}
          role="img" aria-label={`Разрез фальшпола. Опора ${draft.supportMm} мм, панель ${draft.thicknessMm} мм`}>
          <rect width={draft.panelMm} height={draft.thicknessMm} fill="#b7cfcc"/>
          {[draft.panelMm*.1,draft.panelMm*.9].map(x=><line key={x} x1={x} x2={x}
            y1={draft.thicknessMm} y2={layout.heightMm} stroke="#788693" strokeWidth={6}/>)}
          <rect y={layout.heightMm} width={draft.panelMm} height={12} fill="#42565c"/>
        </svg>
        <p>Панелей {layout.panels.length}, подрезок {layout.cutCount}, опорных точек {layout.supports.length}, люков {layout.hatchCount}.</p>
        <p>До верха панели {layout.heightMm} мм от основания. Опоры показаны в узлах сетки, включая края. Раскладку стоек и нагрузку нужно сверить с системой производителя.</p>
        {layout.staleHatches.length>0&&<button type="button" className="vw-button" onClick={()=>setDraft({...draft,hatches:draft.hatches.filter(id=>!layout.staleHatches.includes(id))})}>Снять люки вне целых панелей</button>}
      </>}
      {(error||layoutError)&&<p role="alert">{error||layoutError}</p>}
      {layout&&<RaisedFloorSection
        panelMm={draft.panelMm}
        thicknessMm={draft.thicknessMm}
        supportMm={draft.supportMm}
        layout={layout}
        section={section}
        onSection={next=>setSection(next)}
      />}
      <button type="button" className="vw-button" disabled={!layout||!!layout.staleHatches.length} onClick={()=>save(draft)}>Сохранить раскладку</button>
      {saved&&<button type="button" className="vw-button" onClick={()=>save(null)}>Убрать раскладку</button>}
    </div>
  </details>;
}

// Раздел фальшпола: данных, которых в раскладке нет — марка панели, несущая
// способность, нагрузка и потребность к заказу. Живёт внутри того же раздела,
// а не отдельной панелью: раскладка и её нормативная база — одна вещь.
function RaisedFloorSection({ panelMm, thicknessMm, supportMm, layout, section, onSection }) {
  const patch = next => onSection(current => {
    const merged = { ...current, ...next };
    // Пересчёт раздела откладывается до явного сохранения: полей много, каждый
    // символ не должен ломать валидацию.
    return merged;
  });
  const result = useMemo(() => {
    try {
      const spec = validateRaisedFloorSpec({
        ...RAISED_FLOOR_DEFAULTS,
        ...section,
        panelMm,
        thicknessMm,
        supportMm,
      });
      const check = loadCheck(spec);
      const quantities = raisedFloorQuantities(layout, spec);
      return { spec, check, quantities, issues: raisedFloorIssues(spec, check, { roomsWithout: [] }) };
    } catch (error) {
      return { error: error.message };
    }
  }, [panelMm, thicknessMm, supportMm, layout, section]);

  const field = (key, label, props = {}) => (
    <label className="pe-field" key={key}>
      <span>{label}</span>
      <input
        type="number"
        {...props}
        value={section?.[key] ?? ''}
        onChange={event => patch({ [key]: event.target.value === '' ? null : Number(event.target.value) })}
      />
    </label>
  );

  return (
    <details className="floor-inspector__details">
      <summary>Раздел: панель, нагрузка и закупка</summary>
      <div className="floor-inspector__section">
        <p>Раскладка выше показывает геометрию. Здесь — паспорт панели и проверка, которую без него сделать нельзя.</p>
        {field('designLoadKpa', 'Полезная нагрузка на пол, кПа', { min: 0, max: 50, step: 'any' })}
        {field('panelWeightKgM2', 'Масса панели, кг/м²', { min: 0, max: 200, step: 'any' })}
        {field('panelCapacityKpa', 'Несущая способность панели, кПа', { min: 0, max: 100, step: 'any' })}
        {field('cutReservePercent', 'Запас на подрезку, %', { min: 0, max: 100, step: 1 })}
        {field('fixationPerPanel', 'Креплений на панель, шт', { min: 0, max: 20, step: 1 })}
        <label className="pe-field"><span>Источник данных панели</span>
          <input maxLength={500} value={section?.source ?? ''} onChange={event => patch({ source: event.target.value })} placeholder="марка, паспорт, производитель" />
        </label>
        <label className="pe-field"><span>Дата проверки</span>
          <input type="date" value={section?.checkedAt ?? ''} onChange={event => patch({ checkedAt: event.target.value || null })} />
        </label>
        {result.error && <p role="alert">{result.error}</p>}
        {result.spec && <>
          <p role="status" data-testid="raised-floor-load-status" data-status={result.check.status}>
            {result.check.reason}
          </p>
          <p>Панелей по раскладке {result.quantities.panelsEffective}, подрезок {result.quantities.cutPanels}, люков {result.quantities.hatchPanels}.</p>
          <p>К заказу с запасом {result.quantities.panelsWithReserve} панелей (запас {result.quantities.reservePanels}), опор {result.quantities.supports}, креплений {result.quantities.fixations}.</p>
          {result.quantities.panelMassKg !== null && <p>Масса панелей к заказу {result.quantities.panelMassKg} кг.</p>}
          {result.issues.length > 0 && <ul>{result.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>}
        </>}
      </div>
    </details>
  );
}
