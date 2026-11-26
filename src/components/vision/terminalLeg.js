import { segmentSeparation } from './routeCollisions.js';

const EPS=1e-5;
const planDistance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const distance=(a,b)=>Math.hypot(...a.map((value,axis)=>value-b[axis]));

// Keep the authored trunk. Replace a vertical tail or append a new vertical leg.
export function terminalLeg(original,point,atStart=false,radius=0) {
  const ordered=atStart?original.toReversed():original;
  const vertical=planDistance(ordered.at(-2),ordered.at(-1))<EPS;
  const points=vertical?ordered.slice(0,-1):[...ordered];
  const index=distance(points.at(-1),point)>EPS?points.length-1:null;
  if (index!==null) points.push(point);
  if (points.length<2) throw Error('Новый конец совпадает с противоположной точкой трассы.');
  let selfIntersection=false;
  if (index!==null) {
    const [start,end]=points.slice(index,index+2);
    const prior=points[index-1];
    const doublesBack=prior&&planDistance(prior,start)<EPS&&(end[1]-start[1])*(prior[1]-start[1])>EPS*EPS;
    selfIntersection=Boolean(doublesBack||points.slice(1,index).some((stop,i)=>
      segmentSeparation(start,end,points[i],stop).distance<Math.max(EPS,2*radius)));
  }
  return {points:atStart?points.toReversed():points,changedIndex:index===null?null:atStart?0:index,selfIntersection};
}
