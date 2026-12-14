const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const clamp=v=>Math.max(0,Math.min(1,v));
export function segmentSeparation(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),aa=dot(u,u),bb=dot(u,v),cc=dot(v,v),dd=dot(u,w),ee=dot(v,w);
  const candidates=[[0,cc?clamp(ee/cc):0],[1,cc?clamp((ee+bb)/cc):0],[aa?clamp(-dd/aa):0,0],[aa?clamp((bb-dd)/aa):0,1]];
  const den=aa*cc-bb*bb;
  if(den>1e-12){const s=(bb*ee-cc*dd)/den,t=(aa*ee-bb*dd)/den;if(s>=0&&s<=1&&t>=0&&t<=1)candidates.push([s,t]);}
  return candidates.map(([s,t])=>{const p=a.map((n,i)=>n+s*u[i]),q=c.map((n,i)=>n+t*v[i]);return {distance:Math.hypot(...sub(p,q)),point:p,otherPoint:q};}).sort((a,b)=>a.distance-b.distance)[0];
}
export function routeCollisions(routes,devices=[],{changedSegment,radiusFor}={}){
  const segments=[];
  routes.forEach(route=>route.points.slice(1).forEach((point,i)=>{
    const a=route.points[i],b=point,radius=radiusFor?.(route,i)??(Number.isFinite(route.diameterMm)?route.diameterMm/2000:0);
    segments.push({route,a,b,radius,changed:changedSegment?.(route,i),min:a.map((v,j)=>Math.min(v,b[j])-radius),max:a.map((v,j)=>Math.max(v,b[j])+radius)});
  }));
  if(segments.length>20000)return {items:[],incomplete:true};
  segments.sort((a,b)=>a.min[0]-b.min[0]);
  const items=[],seen=new Set();let comparisons=0;
  for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length&&segments[j].min[0]<=segments[i].max[0]+1e-6;j++){
    if(++comparisons>250000)return {items,incomplete:true};
    const a=segments[i],b=segments[j];if(a.route.id===b.route.id)continue;
    if(changedSegment&&!a.changed&&!b.changed)continue;
    const key=JSON.stringify([a.route.id,b.route.id].sort());if(seen.has(key))continue;
    if([1,2].some(axis=>a.min[axis]>b.max[axis]+1e-6||b.min[axis]>a.max[axis]+1e-6))continue;
    const close=segmentSeparation(a.a,a.b,b.a,b.b);
    if(close.distance>a.radius+b.radius+1e-6)continue;
    const shared=[a.route.sourceId,a.route.destinationId].filter(Boolean).filter(id=>[b.route.sourceId,b.route.destinationId].includes(id));
    if(shared.some(id=>{
      const device=devices.find(device=>device.id===id);if(!device)return false;
      const near=p=>Math.hypot(...sub(device.point,p))<1e-5;
      if(!near(close.point)||!near(close.otherPoint)||!(near(a.a)||near(a.b))||!(near(b.a)||near(b.b)))return false;
      const u=sub(near(a.a)?a.b:a.a,device.point),v=sub(near(b.a)?b.b:b.a,device.point);
      // A common terminal is allowed; a shared overlapping segment is still reported.
      return dot(u,v)<=0 || dot(u,v)**2 < dot(u,u)*dot(v,v)-1e-10;
    }))continue;
    seen.add(key);
    const axisOnly=!a.radius||!b.radius;
    items.push({id:a.route.id,otherId:b.route.id,name:(a.route.name||a.route.id)+' ↔ '+(b.route.name||b.route.id),point:close.point,
      message:(axisOnly?'Пересечение осей / заданных габаритов; часть диаметров не задана.':'Пересечение габаритов трасс по заданным диаметрам.')+' Высота около '+close.point[1].toFixed(2)+' м. Проверьте узел или измените путь.'});
    if(items.length>=200)return {items,incomplete:true};
  }
  return {items,incomplete:false};
}
