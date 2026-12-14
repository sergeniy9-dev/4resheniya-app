import PdfWallReview from './PdfWallReview.jsx';
import { cropSegments, rotateSegments, wallCandidates } from './pdfGeometry.js';
import { useEffect, useRef, useState } from 'react';
import { calibratedSize, validateUnderlay } from './underlayModel.js';
import { MAX_PLAN_WALLS } from './planGeometry.js';
const canvasOf=(width,height)=>Object.assign(document.createElement('canvas'),{width:Math.ceil(width),height:Math.ceil(height)});
const PDF_LIMIT_MB=128;
function compressed(canvas){
  let current=canvas;
  for(let i=0;i<6;i++){
    const data=current.toDataURL('image/jpeg',.87);
    if(data.length<=1400000)return data;
    const smaller=canvasOf(current.width*.8,current.height*.8);smaller.getContext('2d').drawImage(current,0,0,smaller.width,smaller.height);current=smaller;
  }
  throw new Error('Изображение слишком подробное. Обрежьте меньшую часть листа.');
}
export default function DrawingImport({ value, onChange, onImportWalls, wallCount }) {
  const vectors=useRef({segments:[],limited:false});
  const [review,setReview]=useState(null);
  const [expanded,setExpanded]=useState(false);
  const [preview,setPreview]=useState(null),[points,setPoints]=useState([]),[mode,setMode]=useState('scale');
  const [page,setPage]=useState(1),[pages,setPages]=useState(0),[name,setName]=useState('');
  const [requestedPage,setRequestedPage]=useState('1');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const source=useRef(null),task=useRef(null),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;task.current?.destroy();};},[]);
  function show(canvas){if(!mounted.current)return;source.current=canvas;setPreview({data:canvas.toDataURL('image/jpeg',.9),width:canvas.width,height:canvas.height});setPoints([]);}
  async function renderPage(document,number){
    const pdfPage=await document.getPage(number),size=pdfPage.getViewport({scale:1});
    const viewport=pdfPage.getViewport({scale:Math.min(3,3000/Math.max(size.width,size.height))});
    const {readPdfLines}=await import('./drawingPdf.js');
    vectors.current=await readPdfLines(pdfPage,viewport);
    const canvas=canvasOf(viewport.width,viewport.height);
    await pdfPage.render({canvasContext:canvas.getContext('2d'),viewport,background:'#fff'}).promise;
    show(canvas);
  }
  async function load(file){
    if(!file)return;setReview(null);vectors.current={segments:[],limited:false};setMessage('');setBusy(true);setPreview(null);setPages(0);setPoints([]);
    try{
      const isPdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name);
      const limit=isPdf?PDF_LIMIT_MB:20;
      if(file.size>limit*1024*1024)throw new Error(`Максимальный размер исходного файла — ${limit} МБ.`);
      await task.current?.destroy();task.current=null;
      setName(file.name.slice(0,160));setPage(1);setRequestedPage('1');
      if(isPdf){
        setMessage('Подключаем модуль PDF…');
        const {openDrawingPdf}=await import('./drawingPdf.js');
        if(!mounted.current)return;
        setMessage('Читаем страницы PDF…');
        const loading=openDrawingPdf(new Uint8Array(await file.arrayBuffer()));task.current=loading;
        const document=await loading.promise;if(!mounted.current)return;
        setPages(document.numPages);setMessage('Отрисовываем первый лист…');await renderPage(document,1);setMessage('Выберите фрагмент и задайте масштаб.');
      }else if(['image/png','image/jpeg','image/webp'].includes(file.type)){
        const image=await createImageBitmap(file);
        try{
          if(image.width*image.height>50000000)throw new Error('Изображение слишком большое. Уменьшите его до 50 мегапикселей.');
          const scale=Math.min(1,3000/Math.max(image.width,image.height)),canvas=canvasOf(image.width*scale,image.height*scale),ctx=canvas.getContext('2d');
          ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);show(canvas);
        }finally{image.close();}
      }else throw new Error('Поддерживаются PDF, PNG, JPEG и WebP.');
    }catch(error){if(mounted.current)setMessage(error.name==='PasswordException'?'PDF защищён паролем. Загрузите доступную копию.':error.message);}
    finally{if(mounted.current)setBusy(false);}
  }
  async function changePage(number){
    setBusy(true);setMessage('');setReview(null);
    try{await renderPage(await task.current.promise,number);if(mounted.current){setPage(number);setRequestedPage(String(number));}}
    catch(error){if(mounted.current)setMessage(error.message);}
    finally{if(mounted.current)setBusy(false);}
  }
  function crop(){
    const x=Math.floor(Math.min(points[0][0],points[1][0])),y=Math.floor(Math.min(points[0][1],points[1][1]));
    const width=Math.floor(Math.abs(points[1][0]-points[0][0])),height=Math.floor(Math.abs(points[1][1]-points[0][1]));
    if(width<20||height<20){setMessage('Выберите участок хотя бы 20 × 20 пикселей.');return;}
    vectors.current={...vectors.current,segments:cropSegments(vectors.current.segments,x,y,width,height)};
    const canvas=canvasOf(width,height);canvas.getContext('2d').drawImage(source.current,x,y,width,height,0,0,width,height);show(canvas);setMode('scale');setMessage('Фрагмент выбран. Теперь отметьте размерную линию.');
  }
  function rotate(){const old=source.current,c=canvasOf(old.height,old.width),ctx=c.getContext('2d');ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(old,0,0);vectors.current={...vectors.current,segments:rotateSegments(vectors.current.segments,old.height)};show(c);}
  return <div className="pe-form drawing-import" onKeyDownCapture={e=>{if(expanded&&e.key==='Escape'){e.stopPropagation();setExpanded(false);}}}>
    <h3>Чертёж-подложка</h3>
    <p className="pe-hint">PDF или изображение → нужный фрагмент → масштаб → стены поверх чертежа. Файл обрабатывается на этом устройстве.</p>
    <label className="pe-field"><span>Загрузить чертёж</span><input data-testid="drawing-file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" disabled={busy} onChange={e=>{load(e.target.files[0]);e.target.value='';}} /></label>
    {busy&&<p role="status">Читаем чертёж…</p>}
    {pages>1&&<form onSubmit={e=>{e.preventDefault();const n=Number(requestedPage);if(!busy&&Number.isInteger(n)&&n>=1&&n<=pages)changePage(n);}}>
      <label className="pe-field"><span>Страница PDF из {pages}</span><input aria-label="Страница PDF" type="number" min="1" max={pages} required value={requestedPage} disabled={busy} onChange={e=>setRequestedPage(e.target.value)}/></label>
      <button type="submit" disabled={busy}>Открыть страницу</button>
    </form>}
    {preview&&<>
      <p className="pe-hint">{name} · лист {page}{pages?' из '+pages:''}</p>
      <div className="drawing-actions"><button disabled={busy} aria-pressed={mode==='crop'} onClick={()=>{setMode('crop');setPoints([]);}}>Обрезать</button><button disabled={busy} aria-pressed={mode==='scale'} onClick={()=>{setMode('scale');setPoints([]);}}>Масштаб</button><button disabled={busy} onClick={rotate}>Повернуть 90°</button></div>
      <p className="pe-hint">{mode==='crop'?'Отметьте два противоположных угла нужного фрагмента.':'Отметьте два конца известного размера. Для точности выбирайте длинную размерную линию.'}</p>
      <button onClick={()=>setExpanded(true)}>Увеличить чертёж</button>
      <div className={expanded ? "drawing-preview-expanded" : "drawing-preview-inline"}>
      {expanded&&<><button onClick={()=>setExpanded(false)}>Вернуться к настройкам</button><p>{mode==='crop'?'Отметьте углы фрагмента':'Отметьте концы известного размера'} · {points.length}/2</p></>}
      <svg data-testid="drawing-preview" viewBox={'0 0 '+preview.width+' '+preview.height} style={{width:'100%',background:'#fff',cursor:'crosshair',touchAction:'manipulation'}} onClick={event=>{
        if(busy)return;const svg=event.currentTarget,p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const pos=p.matrixTransform(svg.getScreenCTM().inverse());if(pos.x<0||pos.y<0||pos.x>preview.width||pos.y>preview.height)return;
        setPoints(old=>old.length===2?[[pos.x,pos.y]]:[...old,[pos.x,pos.y]]);
      }}>
        <image href={preview.data} width={preview.width} height={preview.height}/>
        {points.map((p,i)=><circle key={i} cx={p[0]} cy={p[1]} r={preview.width/90} fill="#ee5635" stroke="#fff" strokeWidth={preview.width/400}/>)}
        {points.length===2&&(mode==='crop'?<rect x={Math.min(points[0][0],points[1][0])} y={Math.min(points[0][1],points[1][1])} width={Math.abs(points[0][0]-points[1][0])} height={Math.abs(points[0][1]-points[1][1])} fill="#2585b533" stroke="#2585b5" strokeWidth={preview.width/300}/>:<line x1={points[0][0]} y1={points[0][1]} x2={points[1][0]} y2={points[1][1]} stroke="#ee5635" strokeWidth={preview.width/300}/>)}
      </svg></div>
      {mode==='crop'?<button disabled={busy||points.length!==2} onClick={crop}>Оставить фрагмент</button>:<form onSubmit={event=>{
        event.preventDefault();try{const length=Number(new FormData(event.currentTarget).get('distance'));const size=calibratedSize(preview.width,preview.height,points,length);const underlay=validateUnderlay({name,page,data:compressed(source.current),...size,x:0,z:0,opacity:.65,visible:true});
        if(event.nativeEvent.submitter?.value==='walls'){const result=wallCandidates(vectors.current.segments,size.width/preview.width);setReview({underlay,...result,limited:result.limited||vectors.current.limited});}
        onChange(underlay);setPreview(null);setPoints([]);source.current=null;setMessage('Подложка добавлена. Нажмите «Показать весь план», затем обведите стены.');}catch(error){setMessage(error.message);}
      }}><label className="pe-field"><span>Известное расстояние, м</span><input name="distance" type="number" step="any" min=".01" max="200" required placeholder="Например, 6 — для размера 6000 мм" /></label><button className="vw-button" disabled={busy||points.length!==2} type="submit">Добавить подложку</button>{pages>0&&<button type="submit" value="walls" disabled={busy||points.length!==2}>Найти стены в PDF</button>}</form>}
      <button disabled={busy} onClick={()=>{setPreview(null);setPoints([]);setPages(0);source.current=null;task.current?.destroy();task.current=null;}}>Закрыть чертёж</button>
    </>}
    {review&&<PdfWallReview result={review} capacity={MAX_PLAN_WALLS-wallCount} onCancel={()=>setReview(null)} onApply={(walls,selected)=>{onImportWalls(walls);setReview(current=>({...current,candidates:current.candidates.filter(wall=>!selected.includes(wall.id))}));setMessage('Стены добавлены. Их можно выбрать на плане, уточнить и отменить общей кнопкой отмены.');}}/>}
    {value&&!review&&<>
      <p>{value.name} · лист {value.page}</p><p className="pe-hint">Габарит подложки: {value.width.toFixed(2)} × {value.height.toFixed(2)} м. Масштаб действует только на изображение.</p>
      <label className="pe-field"><span><input type="checkbox" checked={value.visible} onChange={e=>onChange({...value,visible:e.target.checked})}/> Показывать подложку</span></label>
      <label className="pe-field"><span>Видимость</span><input type="range" min=".1" max="1" step=".05" value={value.opacity} onChange={e=>onChange({...value,opacity:Number(e.target.value)})}/></label>
      <form key={value.data.slice(-30)+value.x+':'+value.z} onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);try{onChange(validateUnderlay({...value,x:Number(data.get('x')),z:Number(data.get('z'))}));}catch(error){setMessage(error.message);}}}>
        <div className="pe-fields-grid">{['x','z'].map(axis=><label key={axis} className="pe-field"><span>Сдвиг {axis.toUpperCase()}, м</span><input name={axis} type="number" min="-200" max="200" step="any" defaultValue={value[axis]} required/></label>)}</div><button type="submit">Сместить подложку</button>
      </form><button className="pe-delete" onClick={()=>onChange(null)}>Убрать подложку</button>
      <p className="pe-hint">В JSON сохраняется изображение выбранного фрагмента, а не исходный PDF. Стены и системы остаются отдельными элементами.</p>
    </>}
    {message&&<p role="status" className="pe-hint">{message}</p>}
  </div>;
}
