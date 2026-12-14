import {emptyDrainEnvelope} from './showerDrainEnvelope.js';
import ShowerNumberInput from './ShowerNumberInput.jsx';
import ShowerDrainEnvelopeSection from './ShowerDrainEnvelopeSection.jsx';
export default function ShowerDrainEnvelopeEditor({draft,project,result,onChange,inputEpoch}){
 const n=draft.drainEnvelope;
 if(!n)return <div className="shower-wet-start"><p>Наружная оболочка трубы и её заложение пока не описаны.</p><button type="button" className="vw-button" data-testid="drain-envelope-add" onClick={()=>onChange(emptyDrainEnvelope())}>+ Подводка внутри пола</button></div>;
 const patch=value=>onChange({...n,...value}),layers=project.surfaceFinishes?.find(f=>f.surfaceId===draft.surfaceId)?.construction?.layers||[];
 return <details className="shower-wet-editor" open data-testid="drain-envelope-editor"><summary>Оболочка подводки и слой размещения</summary>
  <p>Подводка до ближайшей сохранённой точки. При явном применении её граница сохраняется; дальнейшая труба остаётся на месте. Диаметр эскизной трассы не подменяет наружный размер изделия.</p>
  {[['outerDiameterMm','Наружный диаметр трубы, мм',.001,500],['protectionMm','Толщина защитной оболочки, мм · 0 если нет',0,100],['clearanceMm','Проектный резерв вокруг оболочки, мм · 0 явно',0,100]].map(([key,label,min,max])=><label className="vw-field" key={key}><span>{label}</span><ShowerNumberInput key={inputEpoch} name={'envelope-'+key} value={n[key]??''} min={min} max={max} step="any" onValue={v=>{if(v===''||Number.isFinite(Number(v)))patch({[key]:v===''?null:Number(v)});}}/></label>)}
  <label className="vw-field"><span>Внутри сборки душевой</span><select name="envelope-showerLayerKey" value={n.showerLayerKey} onChange={e=>patch({showerLayerKey:e.target.value})}><option value="">Слой не выбран</option><option value="baseMm">Основание сборки · не бетонная плита</option><option value="screedMm">Стяжка душевой</option></select></label>
  <label className="vw-field"><span>При выходе в комнату</span><select name="envelope-roomLayerId" value={n.roomLayerId} onChange={e=>patch({roomLayerId:e.target.value})}><option value="">Слой не выбран</option>{n.roomLayerId&&!layers.some(l=>l.id===n.roomLayerId)&&<option value={n.roomLayerId}>Сохранённый слой удалён</option>}{layers.map(l=><option key={l.id} value={l.id}>{l.material} · {l.thicknessMm} мм</option>)}</select></label>
  {[['product','Изделие трубы / оболочки'],['source','Источник наружных размеров и проектного резерва']].map(([key,label])=><label className="vw-field" key={key}><span>{label}</span><input name={'envelope-'+key} maxLength={500} value={n[key]} onChange={e=>patch({[key]:e.target.value})}/></label>)}
  <ShowerDrainEnvelopeSection report={result.envelope}/>
  {n.prefix&&<button type="button" className="vw-button" data-testid="drain-envelope-reset" onClick={()=>patch({prefix:null})}>Сбросить сохранённую границу · трубу не менять</button>}
  <p>Размеры раструбов и фитингов этим описанием не охвачены. Выбранный слой и источник не означают совместимость материалов или допуск к монтажу. Состав пола и труба автоматически не изменяются.</p>
  <button type="button" className="vw-button" onClick={()=>onChange(undefined)}>Убрать описание оболочки из черновика</button>
 </details>;
}
