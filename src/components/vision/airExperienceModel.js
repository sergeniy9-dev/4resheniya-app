import {evaluateVentilation, TERMINAL_TYPES} from './ventilationModel.js';
import {floorSurfaces} from './surfaceCommands.js';
import {ceilingContour} from './ceilingSystem.js';
import {equipmentDimensions} from './equipmentModel.js';
import {pointInPolygon, polygonEdges, segmentsIntersect2D} from './polygonGeometry.js';

// Read-only presentation of existing inputs. These paths are direction symbols,
// not streamlines, throw distances, velocities or a calculated temperature field.
export function airTerminals(project, ventilation = evaluateVentilation(project)) {
  const rooms = floorSurfaces(project);
  return (project.equipment || []).filter(e => TERMINAL_TYPES[e.type]).map(item => {
    const candidates = ventilation.branches.filter(b => b.terminalId === item.id);
    const branch = candidates.length === 1 ? candidates[0] : null;
    const room = rooms.find(r => pointInPolygon({x:item.position[0], z:item.position[2]}, r.contour));
    const ready = branch?.bindingStatus === 'bound';
    return {item, branch, room, purpose:TERMINAL_TYPES[item.type], ready,
      errors: branch?.errors || ['Нет однозначной расчётной ветви. Задайте связь и исходные данные.']};
  });
}

export function selectedAirTerminal(terminals, selection) {
  if (selection?.type === 'equipment') return terminals.find(t => t.item.id === selection.id) || null;
  if (selection?.type === 'route') return terminals.find(t => t.branch?.routeId === selection.id) || null;
  return null;
}

function contained(inner, outer) {
  return inner.every(p => pointInPolygon(p, outer, {includeBoundary:false})) &&
    !polygonEdges(inner).some(([a,b]) => polygonEdges(outer).some(([c,d]) => segmentsIntersect2D(a,b,c,d)));
}

export function terminalCeilingInspection(project, terminal) {
  if (!terminal?.item) return {hole:null, reason:'Выберите решётку.'};
  const [x,y,z] = terminal.item.position;
  const matches = (project.ceilings || []).filter(c => pointInPolygon({x,z}, ceilingContour(c)));
  if (matches.length !== 1) return {hole:null, reason:'Потолок над решёткой не определён однозначно.'};
  const ceiling = matches[0], outer = ceilingContour(ceiling);
  if (y < ceiling.bottom - .06) return {hole:null, reason:'Решётка ниже потолка: скрытого участка над ней нет.'};
  const [w,,d] = equipmentDimensions(terminal.item);
  const half = Math.max(.38, Math.min(.65, Math.max(w,d)/2 + .35));
  const contour = [{x:x-half,z:z-half},{x:x+half,z:z-half},{x:x+half,z:z+half},{x:x-half,z:z+half}];
  if (!contained(contour,outer)) return {hole:null, reason:'Участок пересекает край потолка. Локальное раскрытие недоступно.'};
  const inner = ceiling.type === 'hybrid' && ceiling.assembly?.geometry?.mode === 'inner-contour'
    ? ceiling.assembly.geometry.innerContour : null;
  let zone = 'outer';
  if (inner?.length >= 3) {
    if (contained(contour,inner)) zone = 'inner';
    else if (contour.some(p=>pointInPolygon(p,inner)) || inner.some(p=>pointInPolygon(p,contour)) ||
      polygonEdges(contour).some(([a,b])=>polygonEdges(inner).some(([c,d])=>segmentsIntersect2D(a,b,c,d))))
      return {hole:null, reason:'Участок пересекает границу ГКЛ и полотна. Раскрытие не применяется.'};
  }
  return {hole:{ceilingId:ceiling.id, zone, contour, bottom:ceiling.bottom}, reason:'Локальный осмотр, не новый проём и не монтажный узел.'};
}

function clearPoint(project, terminal, point) {
  const [x,y,z] = point;
  if (y <= .15 || !pointInPolygon({x,z}, terminal.room.contour, {includeBoundary:false})) return false;
  // Keep symbols away from the boundary, not merely on the right side of a wall.
  for (const [a,b] of polygonEdges(terminal.room.contour)) {
    const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l));
    if (Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<.12) return false;
  }
  for (const e of project.equipment || []) {
    if (e.id === terminal.item.id) continue;
    const [w,h,d] = equipmentDimensions(e);
    if (y < e.position[1]-.03 || y > e.position[1]+h+.03) continue;
    const a=(e.rotation||0)*Math.PI/180,dx=x-e.position[0],dz=z-e.position[2];
    const lx=dx*Math.cos(a)+dz*Math.sin(a),lz=-dx*Math.sin(a)+dz*Math.cos(a);
    if (Math.abs(lx)<w/2+.04 && Math.abs(lz)<d/2+.04) return false;
  }
  return true;
}

export function terminalDirectionGuides(project, terminal) {
  if (!terminal?.ready || !terminal.room || !(terminal.branch.flowM3h>0)) return [];
  const [x,y,z] = terminal.item.position, paths=[];
  for (const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
    const points=[];
    for (let i=0;i<=24;i++) {
      const t=i/24,r=.32*t*t,p=[x+Math.cos(angle)*r,y-.03-.66*t,z+Math.sin(angle)*r];
      if (!clearPoint(project,terminal,p)) break;
      points.push(p);
    }
    if (points.length>=9) paths.push(terminal.purpose==='supply'?points:points.reverse());
  }
  return paths;
}
