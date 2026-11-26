const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const point=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
const dark=color=>{if(!/^#[a-f0-9]{6}$/i.test(color))return false;const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));return Math.max(...rgb)<190&&Math.max(...rgb)-Math.min(...rgb)<25;};
// PDF.js 6 DrawOPS: move 0, line 1, cubic 2, quadratic 3, close 4.
// Text, images, curves and coloured engineering overlays are not interpreted as walls.
export function extractPdfSegments(list,OPS,viewport){
  let state={matrix:[1,0,0,1,0,0],stroke:'#000000',fill:'#000000',dashed:false};const stack=[],segments=[];
  for(let index=0;index<list.fnArray.length;index++){
    const op=list.fnArray[index],args=list.argsArray[index];
    if(op===OPS.save){stack.push({...state,matrix:[...state.matrix]});continue;}
    if(op===OPS.restore){state=stack.pop()||state;continue;}
    if(op===OPS.transform){state.matrix=multiply(state.matrix,args);continue;}
    if(op===OPS.setStrokeRGBColor){state.stroke=args[0];continue;}
    if(op===OPS.setFillRGBColor){state.fill=args[0];continue;}
    if(op===OPS.setDash){state.dashed=args[0].some(n=>n>0);continue;}
    if(op!==OPS.constructPath)continue;
    const [paint,data]=args;
    const stroked=[OPS.stroke,OPS.closeStroke,OPS.fillStroke,OPS.eoFillStroke,OPS.closeFillStroke,OPS.closeEOFillStroke].includes(paint);
    const filled=[OPS.fill,OPS.eoFill,OPS.fillStroke,OPS.eoFillStroke,OPS.closeFillStroke,OPS.closeEOFillStroke].includes(paint);
    if(!(stroked&&!state.dashed&&dark(state.stroke))&&!(filled&&dark(state.fill)))continue;
    const path=data?.[0];if(!path||typeof path.length!=='number')continue;
    const matrix=multiply(viewport,state.matrix);let current=null,start=null;
    const add=next=>{if(current&&Math.hypot(next[0]-current[0],next[1]-current[1])>.1)segments.push([current,next]);current=next;};
    for(let i=0;i<path.length;){
      const command=path[i++];
      if(command===0){if(filled&&start)add(start);current=point(matrix,path[i++],path[i++]);start=current;}
      else if(command===1)add(point(matrix,path[i++],path[i++]));
      else if(command===2){i+=4;current=point(matrix,path[i++],path[i++]);}
      else if(command===3){i+=2;current=point(matrix,path[i++],path[i++]);}
      else if(command===4){if(start)add(start);}
      else break;
    }
    if((filled||stroked&&[OPS.closeStroke,OPS.closeFillStroke,OPS.closeEOFillStroke].includes(paint))&&start)add(start);
    if(segments.length>250000)return {segments:segments.slice(0,250000),limited:true};
  }
  return {segments,limited:false};
}
export function cropSegments(segments,x,y,width,height){
  const result=[];
  for(const [a,b] of segments){
    const dx=b[0]-a[0],dy=b[1]-a[1];let low=0,high=1,valid=true;
    for(const [p,q] of [[-dx,a[0]-x],[dx,x+width-a[0]],[-dy,a[1]-y],[dy,y+height-a[1]]]){
      if(Math.abs(p)<1e-10){if(q<0)valid=false;continue;}
      const t=q/p;if(p<0)low=Math.max(low,t);else high=Math.min(high,t);
    }
    if(valid&&low<high)result.push([[a[0]+low*dx-x,a[1]+low*dy-y],[a[0]+high*dx-x,a[1]+high*dy-y]]);
  }
  return result;
}
export const rotateSegments=(segments,height)=>segments.map(line=>line.map(([x,y])=>[height-y,x]));
export function wallCandidates(segments,metresPerPixel){
  if(!Number.isFinite(metresPerPixel)||metresPerPixel<=0)throw new Error('Сначала задайте масштаб по известному размеру.');
  const groups=new Map();
  for(const line of segments){
    const [a,b]=line.map(p=>p.map(v=>v*metresPerPixel)),dx=Math.abs(a[0]-b[0]),dz=Math.abs(a[1]-b[1]);
    let axis;if(dz<=.008&&dx>=.7)axis=0;else if(dx<=.008&&dz>=.7)axis=1;else continue;
    const fixed=(a[1-axis]+b[1-axis])/2,key=axis+':'+Math.round(fixed/.005),start=Math.min(a[axis],b[axis]),end=Math.max(a[axis],b[axis]);
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push({axis,fixed,start,end});
  }
  const lines=[];
  for(const group of groups.values()){
    group.sort((a,b)=>a.start-b.start);let merged={...group[0]};
    for(const line of group.slice(1)){if(line.start<=merged.end+.02)merged.end=Math.max(merged.end,line.end);else{lines.push(merged);merged={...line};}}lines.push(merged);
  }
  lines.sort((a,b)=>a.axis-b.axis||a.fixed-b.fixed);
  const nearest=new Map();let comparisons=0,limited=false;
  outer:for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
    const a=lines[i],b=lines[j],gap=b.fixed-a.fixed;
    if(a.axis!==b.axis||gap>.6)break;if(gap<.07)continue;
    if(++comparisons>500000){limited=true;break outer;}
    const start=Math.max(a.start,b.start),end=Math.min(a.end,b.end),length=end-start;
    if(length<.7||length<.65*Math.min(a.end-a.start,b.end-b.start))continue;
    for(const [from,to] of [[i,j],[j,i]])if(!nearest.has(from)||nearest.get(from).gap>gap)nearest.set(from,{to,gap,start,end});
  }
  const candidates=[];
  for(const [i,pair] of nearest){
    const j=pair.to;if(i>=j||nearest.get(j)?.to!==i)continue;
    const a=lines[i],fixed=(a.fixed+lines[j].fixed)/2;
    const coordinates=a.axis===0?[pair.start,fixed,pair.end,fixed]:[fixed,pair.start,fixed,pair.end];
    if(coordinates.some(n=>n<0||n>100))continue;
    candidates.push({id:'candidate-'+candidates.length,x1:coordinates[0],z1:coordinates[1],x2:coordinates[2],z2:coordinates[3],thickness:pair.gap});
    if(candidates.length>=300){limited=true;break;}
  }
  return {candidates,limited};
}