// Geometric cutting scheme only: no certification of stagger, strength or fasteners.
export function partitionSheathing(wall,height,openings=[]){
 const doors=openings.filter(o=>o.wallId===wall.id),length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
 if(!doors.length)return null;
 const warnings=['Раскрой геометрический. Отступ стыков 150 мм — проектный фильтр, не подтверждённая норма. Разбежка, шаг опор, усиления и крепёж к UA требуют подтверждения. Площадь нетто не равна закупочным листам.'];
 if(doors.length!==1||doors[0].type!=='door'||height*1000>wall.frameAssembly.sheetHeightMm)return {status:'incomplete',pieces:[],studs:[],areaM2:null,warnings:[...warnings,'Поддерживается один дверной проём и лист на всю высоту.']};
 const door=doors[0],corners=[door.position,door.position+door.width];
 const pieces=[],seams=[],panels=[];
 for(const side of [-1,1]){
   const offsets=side===-1?[1.2,1.1,1,.9,.8,.7,.6,.5,.4,.3,.2]:[.6,.7,.8,.9,1,1.1,1.2,.5,.4,.3,.2];
   let ends;
   for(const offset of offsets){const candidate=[0];for(let x=offset;x<length-.03;x+=1.2)candidate.push(x);candidate.push(length);
     if(candidate.slice(1,-1).every(x=>corners.every(c=>Math.abs(x-c)>=.15-1e-6)&&seams.every(s=>Math.abs(s-x)>=.15-1e-6))&&candidate.every((x,i)=>!i||x-candidate[i-1]>=.03)) {ends=candidate;break;}}
   if(!ends)return {status:'incomplete',pieces:[],studs:[],areaM2:null,warnings:[...warnings,'Не найдена схема без стыка у угла проёма. Нужен ручной раскрой.']};
   seams.push(...ends.slice(1,-1));
   for(let i=0;i<ends.length-1;i++){
     const from=ends[i],to=ends[i+1],panelId=`cut:${side}:${i}`,bottom=.01,top=height-.005;
     panels.push({id:panelId,side,from,to});
     const cuts=[{from,to,bottom,top}];
     const a=Math.max(from,door.position),b=Math.min(to,door.position+door.width);
     const rectangles=b>a?[
       ...(a>from?[{from,to:a,bottom,top}]:[]),
       ...(b<to?[{from:b,to,bottom,top}]:[]),
       ...(top>door.height?[{from:a,to:b,bottom:Math.max(bottom,door.height),top}]:[]),
     ]:cuts;
     rectangles.forEach((r,n)=>{if(r.to-r.from>1e-6&&r.top-r.bottom>1e-6)pieces.push({id:`${panelId}:${n}`,panelId,side,fromMm:r.from*1000,toMm:r.to*1000,bottomMm:r.bottom*1000,topMm:r.top*1000});});
   }
 }
 // Supports at seams plus intermediate axes, shortened above the opening.
 const axes=[.025,...seams,length-.025].sort((a,b)=>a-b),unique=[...new Set(axes.map(x=>Number(x.toFixed(6))))];
 for(let x=.6;x<length-.025;x+=.6)if(!unique.some(a=>Math.abs(a-x)<.05))unique.push(x);
 const studs=unique.sort((a,b)=>a-b).filter(x=>corners.every(c=>Math.abs(x-c)>.05)).map((x,i)=>({id:`support:${i}`,z:x-length/2,bottom:x>door.position&&x<door.position+door.width?door.height+.04:.005,top:height-.005})).filter(s=>s.top>s.bottom);
 return {status:'geometry',pieces,panels,studs,areaM2:pieces.reduce((s,p)=>s+(p.toMm-p.fromMm)*(p.topMm-p.bottomMm)/1e6,0),warnings};
}
