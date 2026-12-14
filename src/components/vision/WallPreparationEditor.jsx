import {useState} from 'react';
import {validatePreparation,preparationQuantity} from './wallPreparation.js';
import {wallRouteBindingReports,previewWallRouteBinding} from './wallRouteBinding.js';
import {WallBindingResult} from './WallRouteBindingPanel.jsx';
import WallMountInspectionDialog from './WallMountInspectionDialog.jsx';
function formPreparation(form) {
  const data=new FormData(form),p={material:data.get('material'),source:data.get('source'),fillMode:data.get('fillMode'),fillProduct:data.get('separate')?{material:data.get('fillMaterial'),source:data.get('fillSource'),kgPerLitre:Number(data.get('fillRate')),bagKg:Number(data.get('fillBag')),wastePct:Number(data.get('fillWaste'))}:null};
  for(const key of ['layers','thicknessMm','kgM2At10Mm','bagKg','wastePct','chaseFillLitres'])p[key]=Number(data.get(key));
  return p;
}
export default function WallPreparationEditor({project,face,value,onCommit,projectForPreparation,onSceneReady}) {
  const [error,setError]=useState('');
  const [separate,setSeparate]=useState(Boolean(value?.fillProduct));
  const [draft,setDraft]=useState(null),[inspection,setInspection]=useState(null);
  const next=draft&&projectForPreparation?projectForPreparation(draft):project;
  const impacts=wallRouteBindingReports(project).filter(r=>r.section.faceId===face.id).map(r=>({...r,preview:r.index>=0?previewWallRouteBinding(next,r.routeId,r.index,r.binding):null}));
  const inspectionPreview=impacts.find(r=>r.routeId===inspection?.routeId&&r.index===inspection.index)?.preview;
  let result=null,calculationError='';
  try {if(value) result=preparationQuantity(project,face,value);} catch(e) {calculationError=e.message;}
  return <details className="vw-finish-details"><summary>Подготовка стены · штукатурка и заделка</summary>
    <p className="vw-muted">Выравнивающий слой на всю высоту грани, отдельно от декоративной отделки. Откосы не включены. Расход — по выбранной смеси; пригодность состава здесь не проверяется.</p>
    <form data-testid="wall-preparation-form" key={JSON.stringify([face.id,value])} onChange={event=>setDraft(formPreparation(event.currentTarget))} onSubmit={event=>{event.preventDefault();try {onCommit(validatePreparation(formPreparation(event.currentTarget)));setError('');setDraft(null);}catch(e){setError(e.message);}}}>
      <label className="vw-field">Расчёт заделки<select name="fillMode" defaultValue={value?.fillMode||'manual'}><option value="manual">Ручной объём</option><option value="routes">По привязанным штробам трасс</option></select></label>
      <label className="vw-field">Смесь<input name="material" required maxLength="500" defaultValue={value?.material||''}/></label>
      <label className="vw-field">Источник расхода<input name="source" required maxLength="500" placeholder="Инструкция или ссылка" defaultValue={value?.source||''}/></label>
      {[['layers','Количество слоёв',1,2],['thicknessMm','Средняя толщина одного слоя, мм',.1,200],['kgM2At10Mm','Расход, кг/м² при 10 мм',.01,100],['bagKg','Масса мешка, кг',.1,1000],['wastePct','Запас, %',0,100],['chaseFillLitres','Чистый объём заделки в основании, л',0,10000]].map(([key,label,min,max])=><label className="vw-field" key={key}>{label}<input name={key} type="number" required min={min} max={max} step="any" defaultValue={value?.[key]??(['layers'].includes(key)?1:['wastePct','chaseFillLitres'].includes(key)?0:'')}/></label>)}
      <label className="vw-field"><span><input name="separate" type="checkbox" checked={separate} onChange={e=>setSeparate(e.target.checked)}/> Другая смесь для заделки</span></label>
      {separate&&<fieldset><legend>Материал заделки</legend><label className="vw-field">Смесь<input name="fillMaterial" required maxLength="500" defaultValue={value?.fillProduct?.material||''}/></label><label className="vw-field">Источник расхода<input name="fillSource" required maxLength="500" defaultValue={value?.fillProduct?.source||''}/></label>{[['fillRate','kgPerLitre','Расход сухой смеси на 1 л заполнения, кг',.001,10],['fillBag','bagKg','Фасовка, кг',.1,1000],['fillWaste','wastePct','Запас, %',0,100]].map(([name,key,label,min,max])=><label className="vw-field" key={name}>{label}<input name={name} type="number" required min={min} max={max} step="any" defaultValue={value?.fillProduct?.[key]??''}/></label>)}</fieldset>}
      <p className="vw-muted">В режиме трасс ручной объём не добавляется. Пересечения борозд блокируют итог. Коробки отдельно пока не считаются. Ручной объём — ниже основания, без штукатурного слоя. Расход заполнения — из инструкции производителя, не плотность готового раствора.</p>
      <button className="vw-button" type="submit">Сохранить расчёт подготовки</button>
      <button className="vw-button" type="button" data-testid="wall-preparation-cancel" onClick={e=>{e.currentTarget.form.reset();setSeparate(Boolean(value?.fillProduct));setDraft(null);setError('');setInspection(null);}}>Отменить ввод</button>
    </form>
    {!!impacts.length&&<details className="wall-preparation-impact" data-testid="wall-preparation-impact" open><summary>Связанный монтаж · {impacts.length} участков</summary><p>Проверка черновика до сохранения. Толщина учитывает все слои подготовки. Трассы не перемещаются; изменение основания требует повторного подтверждения их габарита.</p>{impacts.map(r=><article key={r.routeId+':'+r.sectionIndex}><strong>{r.name} · участок {r.index+1}</strong>{r.preview?<><WallBindingResult preview={r.preview} onInspect={()=>setInspection({routeId:r.routeId,index:r.index})}/>{r.preview.hostSignature!==r.binding.hostSignature&&<p>Снимок монтажа устареет / уже устарел. Перепроверьте участок в инженерии.</p>}</>:<p>{r.message}</p>}</article>)}</details>}
    {inspectionPreview&&<WallMountInspectionDialog preview={inspectionPreview} onClose={()=>setInspection(null)} onSceneReady={onSceneReady}/>}
    {(error||calculationError)&&<p role="alert">{error||calculationError}</p>}
    {result&&<p>Без проёмов: {result.area.toFixed(2)} м² · слой: {result.layerLitres.toFixed(1)} л / {result.layerKg.toFixed(1)} кг · заделка: {result.fillKg.toFixed(1)} кг · с запасом: {result.orderedKg.toFixed(1)} кг · {result.bags} меш.</p>}
    {result?.products.map((r,i)=><p key={i}>{r.operation} · {r.material}: {r.orderedKg.toFixed(2)} кг с запасом · {r.bags} меш. по {r.bagKg} кг.</p>)}
  </details>;
}

