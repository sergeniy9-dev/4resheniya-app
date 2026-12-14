import {useState} from 'react';
import ShowerDrainEnvelopeSection from './ShowerDrainEnvelopeSection.jsx';
// Lightweight plan + elevation views; no second WebGL context in the inspector.
export default function ShowerDrainPreview({proposal,original,room,onApply,onCancel}) {
 const [whole,setWhole]=useState(false);
 const points=proposal.route?.points||[],old=original?.points||[];
 const s=proposal.draft;
 const focus=[[s.x,0,s.z],[s.x+s.widthM,0,s.z+s.depthM],...points.slice(0,3),...old.slice(0,2)];
 const all=whole?[...points,...old,...room.contour.map(p=>[p.x,0,p.z])]:focus;
 const xs=all.map(p=>p[0]),zs=all.map(p=>p[2]);
 const minX=Math.min(...xs),minZ=Math.min(...zs),width=Math.max(.1,Math.max(...xs)-minX),depth=Math.max(.1,Math.max(...zs)-minZ),margin=Math.max(width,depth)*.08;
 const cumulative=[0];points.slice(1).forEach((p,i)=>cumulative.push(cumulative.at(-1)+Math.hypot(p[0]-points[i][0],p[2]-points[i][2])));
 const length=Math.max(.1,cumulative.at(-1)||0),ys=points.map(p=>p[1]),low=Math.min(0,...ys),high=Math.max(.1,...ys),color=proposal.valid?'#83c99e':'#ef9c91';
 const profile=points.map((p,i)=>`${10+cumulative[i]/length*280},${85-(p[1]-low)/(high-low)*65}`).join(' ');
 return <section className="shower-drain-preview" data-testid="shower-drain-preview" data-valid={String(proposal.valid)} aria-label="Предпросмотр подводки трапа">
  <strong role="status">{proposal.valid?'Геометрия проходит доступные проверки':'Подводку пока нельзя применить'}</strong>
  <p>Меняется только первый участок до следующей точки. Остальная труба и её конечный порт остаются на месте.</p>
  {points.length>0&&<>
   <div className="shower-drain-actions" role="group" aria-label="Масштаб плана подводки"><button type="button" className="vw-button" aria-pressed={!whole} onClick={()=>setWhole(false)}>Зона трапа</button><button type="button" className="vw-button" aria-pressed={whole} onClick={()=>setWhole(true)}>Вся трасса</button></div>
   <svg viewBox={`${minX-margin} ${minZ-margin} ${width+2*margin} ${depth+2*margin}`} role="img" aria-label="План предлагаемой подводки">
    <polygon points={room.contour.map(p=>`${p.x},${p.z}`).join(' ')} fill="#24343b" stroke="#91a3a7" strokeWidth={margin*.06}/>
    <rect x={s.x} y={s.z} width={s.widthM} height={s.depthM} fill="#3c71832b" stroke="#6f9dad" strokeWidth={margin*.06}/>
    <polyline points={old.map(p=>`${p[0]},${p[2]}`).join(' ')} fill="none" stroke="#a9a6a1" strokeWidth={margin*.12} strokeDasharray={`${margin*.3} ${margin*.2}`}/>
    <polyline points={points.map(p=>`${p[0]},${p[2]}`).join(' ')} fill="none" stroke={color} strokeWidth={margin*.14}/>
    <circle cx={points[0][0]} cy={points[0][2]} r={margin*.3} fill={color}/>
    <rect x={points.at(-1)[0]-margin*.2} y={points.at(-1)[2]-margin*.2} width={margin*.4} height={margin*.4} fill="#e6d7ba"/>
   </svg>
   <small>Пунктир — сохранённая труба. Круг — выпуск трапа. Квадрат — неподвижный конец. {whole?'Весь маршрут.':'Крупный план зоны; удалённый конец может быть за кадром.'}</small>
   <svg viewBox="0 0 300 110" role="img" aria-label="Высотный профиль канализации" className="shower-drain-profile">
    <path d="M 10 15 V 90 H 290" fill="none" stroke="#667c84"/>
    <polyline points={profile} fill="none" stroke={color} strokeWidth="2"/>
    <text x="10" y="106" fill="#c1cacc" fontSize="9">Развёрнутая горизонтальная длина · {length.toFixed(2)} м</text>
   </svg>
   <p>Выпуск Y: {points[0][1].toFixed(3)} м → отвод Y: {points.at(-1)[1].toFixed(3)} м (координаты сцены).</p>
   <ol>{proposal.segments.map(s=><li key={s.index}>Участок {s.index+1}: {s.horizontal.toFixed(2)} м · падение {(s.drop*1000).toFixed(1)} мм · {s.slopePct===null?'вертикальный':s.slopePct.toFixed(2)+' %'}</li>)}</ol>
  </>}
  {proposal.draft.drainEnvelope&&proposal.envelope&&<ShowerDrainEnvelopeSection report={proposal.envelope}/>}
  {[...new Set(proposal.errors)].map(message=><p className="shower-drain-error" key={message}>{message}</p>)}
  {proposal.warnings.map(message=><p className="vw-muted" key={message}>{message}</p>)}
  <div className="shower-drain-actions"><button type="button" className="vw-button" data-testid="shower-drain-apply" disabled={!proposal.valid} onClick={onApply}>✓ Применить душевую и подводку</button><button type="button" className="vw-button" data-testid="shower-drain-cancel" onClick={onCancel}>Отменить предпросмотр · Esc</button></div>
 </section>;
}
