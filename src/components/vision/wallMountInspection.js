// Disposable presentation crop. Dimensions, openings and layers come from the
// same host as the check. The groove cut never changes model/quantity geometry.
export function wallMountInspection(p) {
  if(!p.wall||!p.face||!p.coords||!(p.radiusM>0)||!p.rows?.length)return null;
  const pad=Math.max(.12,p.radiusM*3),from=Math.max(p.face.from,Math.min(...p.coords.map(c=>c.u))-pad),to=Math.min(p.face.to,Math.max(...p.coords.map(c=>c.u))+pad);
  const bottom=Math.max(p.levels.bottomM,Math.min(...p.coords.map(c=>c.y))-pad),top=Math.min(p.levels.topM,Math.max(...p.coords.map(c=>c.y))+pad);
  if(to<=from||top<=bottom)return null;
  const holes=p.openings.map(o=>({from:o.position,to:o.position+o.width,bottom:o.sillHeight??0,top:(o.sillHeight??0)+o.height})).filter(h=>[h.from,h.to,h.bottom,h.top].every(Number.isFinite)&&h.to>from&&h.from<to&&h.top>bottom&&h.bottom<top);
  const g=p.groove;
  const finite=g&&[g.from,g.to,g.bottom,g.top,g.innerMm,g.outerMm].every(Number.isFinite);
  const xs=[...new Set([from,to,...holes.flatMap(h=>[h.from,h.to]),...(finite?[g.from,g.to]:[])].filter(v=>v>=from&&v<=to))].sort((a,b)=>a-b);
  const ys=[...new Set([bottom,top,...holes.flatMap(h=>[h.bottom,h.top]),...(finite?[g.bottom,g.top]:[])].filter(v=>v>=bottom&&v<=top))].sort((a,b)=>a-b);
  const cells=[];
  if((xs.length-1)*(ys.length-1)*p.rows.length*3>10000)return null;
  for(const row of p.rows){
    const ns=[...new Set([row.bottomMm,row.topMm,...(finite?[g.innerMm,g.outerMm]:[])].filter(v=>v>=row.bottomMm&&v<=row.topMm))].sort((a,b)=>a-b);
    for(let x=1;x<xs.length;x++)for(let y=1;y<ys.length;y++)for(let n=1;n<ns.length;n++){
      const u=(xs[x]+xs[x-1])/2,v=(ys[y]+ys[y-1])/2,d=(ns[n]+ns[n-1])/2;
      if(holes.some(h=>u>h.from&&u<h.to&&v>h.bottom&&v<h.top))continue;
      if(finite&&u>g.from&&u<g.to&&v>g.bottom&&v<g.top&&d>g.innerMm&&d<g.outerMm)continue;
      cells.push({layerId:row.id,material:row.material,from:xs[x-1],to:xs[x],bottom:ys[y-1],top:ys[y],innerMm:ns[n-1],outerMm:ns[n]});
    }
  }
  const centreU=(from+to)/2,centreY=(bottom+top)/2;
  const local=c=>[c.u-centreU,c.y-centreY,c.normalMm/1000];
  const minNormal=Math.min(...p.rows.map(r=>r.bottomMm),p.innerMm)/1000,maxNormal=Math.max(...p.rows.map(r=>r.topMm),p.outerMm)/1000;
  return {cells,start:local(p.coords[0]),end:local(p.coords[1]),centreU,centreY,from,to,bottom,top,minNormal,maxNormal,span:Math.max(to-from,top-bottom,maxNormal-minNormal)};
}
