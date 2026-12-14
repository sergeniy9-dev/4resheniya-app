import { connectionIssues, isElectricalRoute, validateUserRoute } from './electricalModel.js';
import { equipmentPorts } from './equipmentModel.js';
import { routePortPurposeIssue } from './engineeringSystems.js';
import { routeCollisions, segmentSeparation } from './routeCollisions.js';
import { routeWallCrossings } from './routeGeometryReview.js';
import { installationSectionIndex, validateInstallationSections } from './routeInstallation.js';
import { isServiceRoute, serviceLength, serviceRouteMetrics, slopeSegments, validateServiceRoute } from './servicesModel.js';
import { floorSurfaces } from './surfaceCommands.js';
import { validRoutePoint } from './engineeringDatum.js';
import { wallFinishFaces } from './wallFinishFaces.js';
import { applyWallRouteBinding, previewWallRouteBinding } from './wallRouteBinding.js';

const EPS = 1e-7;
const delta = (a,b) => a.map((v,i)=>v-b[i]);
const distance = (a,b) => Math.hypot(...delta(a,b));
const samePoint = (a,b) => distance(a,b)<EPS;
const sameSegment = (a,b,c,d) => samePoint(a,c)&&samePoint(b,d);
const gravityRoute = route => route.kind==='pipe-sewer'&&route.purpose!=='condensate-pumped';

function affectedMount(project, plan, route, previous) {
  const {index,start,end,binding} = previous;
  const section = route.installationSections?.find(item=>installationSectionIndex(route,item)===index);
  if (!section?.wallBinding || section.wallBinding.hostSignature!==binding.hostSignature ||
    !sameSegment(section.start,section.end,start,end)) {
    throw Error('Участок уже изменился. Откройте актуальный маршрут на плане.');
  }
  const wall = plan.walls.find(item=>item.id===previous.wall.id);
  const faces = wall ? wallFinishFaces(plan,wall).filter(face=>face.side===previous.face.side&&face.roomId===previous.face.roomId) : [];
  const face = faces.find(item=>item.id===previous.face.id) || (faces.length===1 ? faces[0] : null);
  if (!face) throw Error('Прежняя сторона стены не определяется однозначно. Укажите грань на плане.');

  const nextSection = {...section,faceId:face.id};
  const fixedRoute = {...route,installationSections:route.installationSections.map(item=>item===section?nextSection:item)};
  const fixed = previewWallRouteBinding({...project,routes:[fixedRoute]},route.id,index,binding);
  if (fixed.canApply) return {section:nextSection,start,end,previous};
  if (section.chaseGroup) throw Error('Участок входит в общую борозду. Уточните её трассы на плане.');
  const dx=wall.x2-wall.x1, dz=wall.z2-wall.z1, length=Math.hypot(dx,dz);
  const [newStart,newEnd] = previous.coords.map(({u,y,normalMm})=>{
    const offset = normalMm*face.side/1000;
    return [wall.x1+(dx*u-dz*offset)/length,y,wall.z1+(dz*u+dx*offset)/length];
  });
  return {section:nextSection,start:newStart,end:newEnd,previous};
}

function bridge(start,end,variant,gravity) {
  const axes = [[1,0,2],[1,2,0],[0,2,1],[2,0,1]][variant];
  const horizontal = Math.abs(start[0]-end[0])+Math.abs(start[2]-end[2]);
  const order = gravity&&horizontal>EPS ? axes.filter(axis=>axis!==1) : axes;
  const points = [start];
  let travelled = 0;
  for (const axis of order) {
    const last = points.at(-1), point = [...last];
    point[axis] = end[axis];
    if (gravity&&horizontal>EPS) {
      travelled += Math.abs(point[axis]-last[axis]);
      point[1] = start[1]+(end[1]-start[1])*travelled/horizontal;
    }
    if (!samePoint(last,point)) points.push(point);
  }
  return points;
}

function endpointIssues(project,route,ports) {
  const issues = connectionIssues(route,project.devices);
  for (const [field,point] of [['sourcePort',route.points[0]],['destinationPort',route.points.at(-1)]]) {
    const ref = route[field];
    if (!ref) continue;
    const port = ports.find(item=>item.equipmentId===ref.equipmentId&&item.id===ref.portId);
    const equipment = project.equipment.find(item=>item.id===ref.equipmentId);
    if (!port || !samePoint(port.point,point)) issues.push('Один из концов трассы уже не совпадает с назначенным портом.');
    else {
      const issue = route.origin==='user'
        ? (port.system==='electric'?'':'Прибор не совпадает с электрическим портом.')
        : routePortPurposeIssue(route,port,equipment,field);
      if (issue) issues.push(issue);
    }
  }
  return issues;
}

function buildRoute(project, route, mounts, ports, variant) {
  const gravity = gravityRoute(route);
  const sections = route.installationSections.map(section=>({section,index:installationSectionIndex(route,section)}));
  const first = route.points[0], last = route.points.at(-1);
  const terminals = [...ports.map(port=>port.point),...(project.devices||[]).map(item=>item.point)];
  const touchesConnection = point => terminals.some(other=>distance(point,other)<.01) ||
    project.routes.some(item=>item!==route&&item.points.slice(1).some((other,i)=>
      segmentSeparation(point,point,item.points[i],other).distance<.01));
  const nodes = route.points.map((point,index)=>{
    const before = mounts.get(index-1)?.end;
    const after = mounts.get(index)?.start;
    if ((!before||samePoint(before,point))&&(!after||samePoint(after,point))) return point;
    if (before&&after&&!samePoint(before,after)) throw Error('Два участка требуют разного положения общего угла. Уточните узел на плане.');
    const fixedEnd = index===0&&(route.sourcePort||route.sourceId||route.sourceShowerId) ||
      index===route.points.length-1&&(route.destinationPort||route.destinationId);
    const fixedMount = sections.some(item=>!mounts.has(item.index)&&(item.index===index-1||item.index===index));
    return fixedEnd || fixedMount || (route.points.length>2&&(point===first||point===last)) || touchesConnection(point)
      ? point : before||after;
  });
  const points = [nodes[0]], changed = new Set(), mapped = [];
  const appendPath = (path,modified) => {
    for (const point of path.slice(1)) {
      if (modified) changed.add(points.length-1);
      points.push(point);
    }
  };
  const bindings = [];
  for (let index=0; index<nodes.length-1; index+=1) {
    const start=nodes[index],end=nodes[index+1],mount=mounts.get(index);
    if (mount) {
      appendPath(bridge(start,mount.start,variant,gravity),true);
      bindings.push({index:points.length-1,previous:mount.previous});
      mapped.push({...mount.section,start:mount.start,end:mount.end});
      appendPath([mount.start,mount.end],!sameSegment(mount.start,mount.end,...route.points.slice(index,index+2)));
      appendPath(bridge(mount.end,end,variant,gravity),true);
    } else if (sameSegment(start,end,...route.points.slice(index,index+2))) {
      appendPath([start,end],false);
    } else {
      appendPath(bridge(start,end,variant,gravity),true);
    }
  }
  const untouched = sections.filter(item=>!mounts.has(item.index)).map(item=>item.section);
  const candidate = {...route,points,installationSections:validateInstallationSections([...untouched,...mapped])};
  if (changed.size&&route.origin==='user') candidate.routeMode='manual';
  return {route,candidate,changed,bindings};
}

function validateCandidate(project, proposal, ports) {
  const {candidate,changed} = proposal;
  if (isServiceRoute(candidate)&&candidate.origin==='service') validateServiceRoute(candidate,project.geometry.height);
  else if (candidate.origin==='user') validateUserRoute(candidate,project.devices,project.geometry.height);
  else if (!isElectricalRoute(candidate)&&!isServiceRoute(candidate) || candidate.points.length>200 ||
    !candidate.points.every(point=>validRoutePoint(point,project.geometry.height))) {
    throw Error('Точки предложенного пути выходят за пределы модели.');
  }
  const issues = endpointIssues(project,candidate,ports);
  const conflicts = [];
  const points = candidate.points;
  const slopes = gravityRoute(candidate) ? slopeSegments(candidate) : null;
  const target = slopes && serviceRouteMetrics(candidate).sewerTargetSlopePct;
  for (const index of changed) {
    const [start,end] = points.slice(index,index+2);
    const crossing = routeWallCrossings(project.geometry,start,end);
    conflicts.push(...crossing.map(item=>({point:item.point,message:'Пересечение стены '+item.wall.id})));
    if (samePoint(start,end)) issues.push('В новом пути есть участок нулевой длины.');
    if (slopes) {
      const segment = slopes[index];
      if (segment.drop<=EPS || segment.slopePct!==null&&((target&&segment.slopePct+.05<target)||segment.slopePct>15)) {
        issues.push('Для нового самотечного участка не хватает перепада либо требуется проверка уклона.');
      }
    }
    for (let other=0;other<points.length-1;other+=1) {
      if (other===index) continue;
      const [a,b] = points.slice(other,other+2);
      if (Math.abs(other-index)===1) {
        const joint=other<index?start:end;
        const u=delta(samePoint(joint,start)?end:start,joint),v=delta(other<index?a:b,joint);
        const norm=Math.hypot(...u)*Math.hypot(...v);
        if (norm>0&&u.reduce((sum,n,i)=>sum+n*v[i],0)/norm>1-EPS) issues.push('В новом пути участок разворачивается по собственной оси.');
      } else if (segmentSeparation(start,end,a,b).distance<EPS) {
        issues.push('Новый путь пересекает сам себя.');
      }
    }
  }
  return {issues:[...new Set(issues)],conflicts};
}

export function previewWallRouteRelocations(project, previous) {
  const plan = {...project.geometry,floorSurfaces:floorSurfaces(project)};
  const ports = (project.equipment||[]).flatMap(equipmentPorts);
  const groups = new Map();
  for (const item of previous) {
    if (!groups.has(item.routeId)) groups.set(item.routeId,[]);
    groups.get(item.routeId).push(item);
  }
  const entries = [...groups].map(([id,anchors])=>{
    const route = project.routes.find(item=>item.id===id);
    try {
      if (!route) throw Error('Трасса уже удалена.');
      const mounts = new Map(anchors.map(anchor=>[anchor.index,affectedMount(project,plan,route,anchor)]));
      return {id,route,anchors,mounts};
    } catch (error) {
      return {id,route,anchors,issues:[error.message]};
    }
  });
  const priorities = [0,1,2,3];
  const options = entries.map(entry=>priorities.map(variant=>{
      if (entry.issues) return entry;
      try {
        const proposal = buildRoute(project,entry.route,entry.mounts,ports,variant);
        const check = validateCandidate(project,proposal,ports);
        const local = {...project,routes:[proposal.candidate]};
        const previews = proposal.bindings.map(({index,previous:anchor})=>
          previewWallRouteBinding(local,entry.id,index,anchor.binding));
        const issues = [...check.issues,...previews.filter(item=>!item.canApply).flatMap(item=>[...item.errors,...item.unknown])];
        return {...entry,...proposal,...check,issues:[...new Set(issues)],previews};
      } catch (error) {
        return {...entry,issues:[error.message]};
      }
  }));
  const score = row => (row.issues?.length||0)+(row.conflicts?.length||0);
  const variants = priorities.map(variant=>{
    // A route may have a different feasible bend order from the other affected routes.
    const rows = options.map(alternatives=>{
      const choice = alternatives.reduce((best,item)=>score(item)<score(best)?item:best,alternatives[variant]);
      return {...choice,issues:[...choice.issues],conflicts:[...(choice.conflicts||[])]};
    });
    const byId = new Map(rows.map(row=>[row.id,row]));
    const draft = {...project,routes:project.routes.map(route=>byId.get(route.id)?.candidate||route)};
    if (rows.some(row=>row.changed?.size)) {
      const radii = new Map();
      for (const route of draft.routes) {
        for (const section of route.installationSections||[]) {
          if (!section.wallBinding) continue;
          const {outerDiameterMm,clearanceMm} = section.wallBinding;
          radii.set(`${route.id}:${installationSectionIndex(route,section)}`,outerDiameterMm/2000+clearanceMm/1000);
        }
      }
      const collisions = routeCollisions(draft.routes,project.devices,{
        changedSegment:(route,index)=>byId.get(route.id)?.changed?.has(index),
        radiusFor:(route,index)=>radii.get(`${route.id}:${index}`),
      });
      for (const row of rows.filter(item=>item.changed?.size)) {
        row.conflicts.push(...collisions.items.filter(item=>item.id===row.id||item.otherId===row.id)
          .map(item=>({...item,message:'Пересечение трасс: '+item.name})));
        if (collisions.incomplete) row.issues.push('Проверка пересечений не завершена.');
      }
    }
    const problems = rows.reduce((sum,row)=>sum+score(row),0);
    const length = rows.reduce((sum,row)=>sum+(row.candidate?serviceLength(row.candidate):0),0);
    return {rows,draft,problems,length,canApply:rows.length>0&&problems===0};
  });
  return variants.sort((a,b)=>a.problems-b.problems||a.length-b.length)[0];
}

export function applyWallRouteRelocations(project,previous) {
  const result = previewWallRouteRelocations(project,previous);
  if (!result.canApply) throw Error('Устраните замечания к трассам перед применением.');
  return result.rows.flatMap(row=>row.previews).reduce(applyWallRouteBinding,result.draft);
}
