import {useState,useRef,useEffect} from 'react';
import {WALL_MATERIAL_SAMPLES,sampleTexture,validateWallTexture,paintWallSample} from './wallMaterialLibrary.js';

function Sample({sample,color}){
 const ref=useRef(null);useEffect(()=>{paintWallSample(ref.current.getContext('2d'),{color,finishType:sample.type,texture:sampleTexture(sample)},96);},[sample,color]);
 return <canvas ref={ref} width="96" height="96" aria-hidden="true" style={{width:'100%',height:48,display:'block',borderRadius:4}}/>;
}

export default function WallTexturePicker({value,onChange,disabled,showSamples=true}) {
 const [error,setError]=useState('');
 const texture=value.texture;
 const update=patch=>{try{const next={...texture,...patch};validateWallTexture(next);onChange(next);setError('');}catch(e){setError(e.message);}};
 const upload=async event=>{
  const file=event.target.files?.[0];if(!file)return;
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>500000)throw new Error('Выберите PNG, JPEG или WebP до 500 КБ.');
   const imageData=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Не удалось прочитать файл.'));reader.readAsDataURL(file);});
   const image=new Image();image.src=imageData;await image.decode();
   if(image.width>4096||image.height>4096)throw new Error('Размер изображения — не более 4096 × 4096.');
   const next={kind:'image',imageData,name:file.name,source:'Изображение пользователя',repeatWidthM:.53,repeatHeightM:.53};validateWallTexture(next);onChange(next);setError('');
  }catch(e){setError(e.message);}finally{event.target.value='';}
 };
 return <details className="wf-texture-library"><summary>{showSamples ? 'Фактура и изображение материала' : 'Своё изображение и масштаб'}</summary>{showSamples && <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8}}>{WALL_MATERIAL_SAMPLES.filter(s=>s.type===value.finishType).map(s=><button disabled={disabled} type="button" key={s.id} data-texture={s.id} aria-pressed={texture?.sampleId===s.id} onClick={()=>onChange(sampleTexture(s))}><Sample sample={s} color={value.color}/>{s.name}</button>)}</div>}<p className="vw-muted">Образцы — для эскиза. Для конкретной коллекции загрузите своё бесшовное изображение и укажите источник. Фотография не подтверждает характеристики изделия.</p><label className="vw-field"><span>Своя текстура (PNG / JPEG / WebP, до 500 КБ)</span><input disabled={disabled} type="file" accept="image/png,image/jpeg,image/webp" onChange={upload}/></label>
 {texture&&<><p>{texture.name}</p>{texture.kind==='image'&&<img src={texture.imageData} alt={texture.name} style={{width:'100%',maxHeight:160,objectFit:'contain'}}/>}<label className="vw-field"><span>Название коллекции / образца</span><input maxLength={500} value={texture.name} onChange={e=>update({name:e.target.value})}/></label><label className="vw-field"><span>Источник изображения</span><input maxLength={500} value={texture.source} onChange={e=>update({source:e.target.value})}/></label>{value.finishType!=='tile'&&['repeatWidthM','repeatHeightM'].map((key,i)=><label className="vw-field" key={key}><span>{i?'Высота':'Ширина'} образца в реальности, м</span><input type="number" min=".02" max="20" step=".01" value={texture[key]} onChange={e=>update({[key]:Number(e.target.value)})}/></label>)}<p className="vw-muted">Плитка: одно изображение на плитку заданного формата. Другие покрытия: повтор по размеру образца, не расчёт раппорта и раскроя. Изображение сохраняется в проекте; много крупных текстур может заполнить хранилище браузера.</p><button type="button" onClick={()=>onChange(undefined)}>Убрать фактуру</button></>}{error&&<p role="alert">{error}</p>}</details>;
}
