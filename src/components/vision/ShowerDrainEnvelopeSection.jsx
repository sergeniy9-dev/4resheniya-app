const fmt=v=>Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:2}):'не определено';
export default function ShowerDrainEnvelopeSection({report:r}){
 const intervals=r?.intervals||[],values=intervals.flatMap(i=>i.ends.flatMap(e=>[e.axisMm-r.reserveRadiusM*1000,e.axisMm+r.reserveRadiusM*1000,e.bottomMm,e.topMm]));
 const low=Math.min(...values),high=Math.max(...values),span=Math.max(1,high-low),y=v=>90-(v-low)/span*70;
 return <section className="shower-envelope-section" data-testid="drain-envelope-status" data-status={r.status}>
  <strong>{r.status==='error'?'Конфликт оболочки':r.status==='geometry-checked'?'Оболочка помещается в выбранных слоях · монтаж не подтверждён':'Заложение ещё не подтверждено'}</strong>
  {[...r.errors,...r.unknown].map(m=><p key={m}>{m}</p>)}
  {!!intervals.length&&<svg viewBox="0 0 320 110" role="img" aria-label="Профиль оболочки в выбранных слоях пола">{intervals.map((i,k)=>{
   const [a,b]=i.ends,x=10+k*300/intervals.length,w=300/intervals.length,color=i.conflict?'#e48e80':'#81c2a4',reserve=r.reserveRadiusM*1000;
   return <g key={k}><polygon points={`${x},${y(a.bottomMm)} ${x+w},${y(b.bottomMm)} ${x+w},${y(b.topMm)} ${x},${y(a.topMm)}`} fill={i.zone==='shower'?'#3a6c7c':'#777062'} stroke="#b1b7b2" strokeWidth=".5"/><polygon points={`${x},${y(a.axisMm-reserve)} ${x+w},${y(b.axisMm-reserve)} ${x+w},${y(b.axisMm+reserve)} ${x},${y(a.axisMm+reserve)}`} fill={color} fillOpacity=".45" stroke={color}/><line x1={x} y1={y(a.axisMm)} x2={x+w} y2={y(b.axisMm)} stroke={color}/></g>;
  })}<text x="10" y="106" fontSize="9" fill="#c6d0ce">От общего нуля: {fmt(low)}…{fmt(high)} мм · ширина участков условная</text></svg>}
  {!!intervals.length&&<details><summary>Участки и свободное место</summary>{intervals.map((i,k)=><p key={k}>{k+1}. {i.name}: снизу {fmt(Math.min(...i.ends.map(e=>e.bottomGapMm)))} мм, сверху {fmt(Math.min(...i.ends.map(e=>e.topGapMm)))} мм после введённого резерва.</p>)}</details>}
  <p>Длина описанной прямой подводки: {fmt(r.lengthM)} м. Не вся трасса и не добавка к уже посчитанным метрам канализации.</p>
 </section>;
}
