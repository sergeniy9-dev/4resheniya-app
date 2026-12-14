import { snapMeters, validPlanCoordinate } from './planCoordinates.js';
import { OPENING_TYPES, WALL_MATERIALS } from '../../data/openingTypes.js';
import {validateWallConstruction} from './wallConstruction.js';
import {validatePartitionFrame} from './partitionFrame.js';

const finite = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const near = (a, b) => Math.abs(a - b) < 0.00001;

export const OPENING_SNAP_MM = 10;
export const OPENING_MIN_WIDTH_M = 0.2;
export const MAX_PLAN_WALLS = 400;
export const wallLength = wall => Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
export const geometryFromPlan = plan => ({
  height: plan.height,
  walls: plan.walls.map(wall => ({ ...wall })),
  openings: plan.openings.map(opening => ({ sillHeight: opening.type === 'window' ? 0.9 : 0, ...opening })),
});
export function planBounds(geometry) {
  return {
    width: Math.max(1, ...geometry.walls.flatMap(wall => [wall.x1, wall.x2])),
    depth: Math.max(1, ...geometry.walls.flatMap(wall => [wall.z1, wall.z2])),
  };
}
// Read-only world-space audit: different wall IDs are not different physical openings.
export function openingWorldConflicts(geometry={}) {
  const walls=new Map((geometry.walls||[]).map(w=>[w.id,w])),items=[];
  const spans=(geometry.openings||[]).map(o=>{
    const w=walls.get(o.wallId);if(!w)return null;
    const length=wallLength(w),ux=(w.x2-w.x1)/length,uz=(w.z2-w.z1)/length;
    return {o,ux,uz,a:[w.x1+ux*o.position,w.z1+uz*o.position],b:[w.x1+ux*(o.position+o.width),w.z1+uz*(o.position+o.width)]};
  }).filter(Boolean);
  for(let i=0;i<spans.length;i++)for(let j=i+1;j<spans.length;j++){
    const a=spans[i],b=spans[j];if(a.o.wallId===b.o.wallId)continue;
    if(Math.abs(a.ux*b.uz-a.uz*b.ux)>1e-7)continue;
    if(b.a.concat(b.b).some(v=>!Number.isFinite(v)))continue;
    if([b.a,b.b].some(p=>Math.abs((p[0]-a.a[0])*a.uz-(p[1]-a.a[1])*a.ux)>1e-5))continue;
    const projection=p=>(p[0]-a.a[0])*a.ux+(p[1]-a.a[1])*a.uz;
    const lo=Math.max(0,Math.min(projection(b.a),projection(b.b))),hi=Math.min(a.o.width,Math.max(projection(b.a),projection(b.b)));
    const overlapY=Math.min(a.o.sillHeight+a.o.height,b.o.sillHeight+b.o.height)-Math.max(a.o.sillHeight,b.o.sillHeight);
    if(hi-lo>1e-5&&overlapY>1e-5)items.push({id:a.o.id,otherId:b.o.id,wallId:a.o.wallId,overlapM:hi-lo,overlapHeightM:overlapY,message:'Проёмы на совпадающих участках разных стен перекрываются. Проверьте дублирующиеся стены и проёмы.'});
  }
  return items;
}

export function wallSolidParts(wall, openings, height) {
  const parts = [];
  let cursor = 0;
  for (const opening of openings.filter(item => item.wallId === wall.id).sort((a, b) => a.position - b.position)) {
    const type = OPENING_TYPES[opening.type] || OPENING_TYPES.door;
    const to = opening.position + (opening.width || type.defaultWidth);
    const sill = opening.sillHeight ?? type.defaultSill;
    const top = sill + (opening.height || type.defaultHeight);
    if (opening.position > cursor) parts.push({ from: cursor, to: opening.position, y: 0, h: height });
    if (sill > 0) parts.push({ from: opening.position, to, y: 0, h: sill });
    if (top < height) parts.push({ from: opening.position, to, y: top, h: height - top });
    cursor = to;
  }
  const length = wallLength(wall);
  if (cursor < length) parts.push({ from: cursor, to: length, y: 0, h: height });
  return parts;
}

function wallRectangle(wall, axis, from, to) {
  const center = (from + to) / 2;
  return {
    axis,
    x: wall.x1 + axis.x * center,
    z: wall.z1 + axis.z * center,
    halfLength: (to - from) / 2,
    halfThickness: wall.thickness / 2,
  };
}

function wallRectanglesOverlap(a, b) {
  const normal = ({ x, z }) => ({ x: -z, z: x });
  const aNormal = normal(a.axis), bNormal = normal(b.axis);
  const dot = (a, b) => a.x * b.x + a.z * b.z;
  const radius = (rectangle, normal, axis) =>
    rectangle.halfLength * Math.abs(dot(rectangle.axis, axis)) +
    rectangle.halfThickness * Math.abs(dot(normal, axis));
  const delta = { x: a.x - b.x, z: a.z - b.z };
  return [a.axis, aNormal, b.axis, bNormal].every(axis =>
    radius(a, aNormal, axis) + radius(b, bNormal, axis) - Math.abs(dot(delta, axis)) > 1e-5);
}

export function openingWallObstructions(geometry) {
  const { walls, openings, height } = geometry;
  if (!openings.length) return [];
  const solids = walls.map(wall => {
    const length = wallLength(wall);
    const axis = { x: (wall.x2 - wall.x1) / length, z: (wall.z2 - wall.z1) / length };
    return {
      wall, axis,
      parts: wallSolidParts(wall, openings, height).map(part => ({
        bottom: part.y, top: part.y + part.h, rectangle: wallRectangle(wall, axis, part.from, part.to),
      })),
    };
  });
  const byId = new Map(solids.map(entry => [entry.wall.id, entry]));
  return openings.flatMap(opening => {
    const host = byId.get(opening.wallId);
    if (!host) return [];
    const aperture = wallRectangle(host.wall, host.axis, opening.position, opening.position + opening.width);
    const top = opening.sillHeight + opening.height;
    const name = opening.type === 'window' ? 'Стена в оконном проёме' : 'Стена в дверном проёме';
    return solids.filter(({ wall, parts }) => wall.id !== host.wall.id && parts.some(part =>
      Math.min(top, part.top) - Math.max(opening.sillHeight, part.bottom) > 1e-5 &&
      wallRectanglesOverlap(aperture, part.rectangle)))
      .map(({ wall }) => ({ wallId: wall.id, openingId: opening.id, name,
        message: 'Часть стены перекрывает проём. Проверьте положение стены или узел примыкания.' }));
  });
}

export function validateGeometry(geometry,{allowExistingWorldOpeningConflicts=false,baseline}={}) {
  if (!geometry || !finite(geometry.height, 2, 6)) return 'Высота помещения должна быть от 2 до 6 м.';
  if (!Array.isArray(geometry.walls) || geometry.walls.length < 1 || geometry.walls.length > MAX_PLAN_WALLS) return `На плане должно быть от 1 до ${MAX_PLAN_WALLS} стен.`;
  if (!Array.isArray(geometry.openings) || geometry.openings.length > 400) return 'Некорректный список проёмов.';
  const ids = new Set();
  for (const wall of geometry.walls) {
    if (!wall || typeof wall.id !== 'string' || !wall.id || ids.has(wall.id)) return 'Идентификаторы стен должны быть уникальны.';
    ids.add(wall.id);
    if (![wall.x1, wall.z1, wall.x2, wall.z2].every(validPlanCoordinate)) return 'Координаты стен выходят за технический диапазон локальной модели ±1000 м.';
    if (wallLength(wall) < 0.1 - 0.000001) return 'Минимальная длина стены — 0,1 м.';
    if (!finite(wall.thickness, 0.05, 0.6)) return 'Толщина стены должна быть от 0,05 до 0,6 м.';
    if (wall.frameAssembly !== undefined) {
      try {validatePartitionFrame(wall.frameAssembly,wall);}catch(error){return error.message;}
    }
    if (wall.construction !== undefined) {
      try { validateWallConstruction(wall.construction,wall.thickness); }
      catch(error) { return error.message; }
    }
    if (!Object.hasOwn(WALL_MATERIALS, wall.material) || !['bearing', 'partition'].includes(wall.type)) return 'Неизвестный материал или тип стены.';
  }
  const openingIds = new Set();
  for (const opening of geometry.openings) {
    if (!opening || typeof opening.id !== 'string' || !opening.id || openingIds.has(opening.id)) return 'Идентификаторы проёмов должны быть уникальны.';
    openingIds.add(opening.id);
    const wall = geometry.walls.find(item => item.id === opening.wallId);
    if (!wall) return 'Проём должен принадлежать существующей стене.';
    if (!['door', 'window'].includes(opening.type)) return 'Поддерживаются двери и окна.';
    if (!finite(opening.width, 0.2, 4) || !finite(opening.height, 0.2, 4) || !finite(opening.sillHeight, 0, 5)) return 'Проверьте размеры проёма и высоту подоконника.';
    if (opening.type === 'door' && opening.sillHeight !== 0) return 'Дверь должна начинаться от пола.';

    if (opening.type === 'door') {
      const hingeSide = opening.hingeSide ?? 'start';
      const swingSide = opening.swingSide ?? 1;

      if (
        !['start', 'end'].includes(hingeSide) ||
        ![-1, 1].includes(swingSide)
      ) {
        return 'Проверьте петли и сторону открывания двери.';
      }
    }
    if (!finite(opening.position, 0, 142) || opening.position + opening.width > wallLength(wall) + 0.00001) return `Проём выходит за конец стены. ${opening.name || opening.id} · стена ${wall.id}. Уменьшите проём или измените его отступ.`;
    if (opening.sillHeight + opening.height > geometry.height + 0.00001) return 'Верх проёма выше помещения.';
    if (geometry.openings.some(other => other.id !== opening.id && other.wallId === opening.wallId &&
      other.position < opening.position + opening.width - 0.00001 && opening.position < other.position + other.width - 0.00001)) return 'Проёмы в одной стене не должны перекрываться.';
  }
  if(!allowExistingWorldOpeningConflicts){
    const old=baseline?openingWorldConflicts(baseline):[],key=i=>[i.id,i.otherId].sort().join('\n');
    if(openingWorldConflicts(geometry).some(i=>!old.some(o=>key(o)===key(i)&&i.overlapM<=o.overlapM+1e-5&&i.overlapHeightM<=o.overlapHeightM+1e-5)))return 'Проёмы на совпадающих участках разных стен не должны перекрываться.';
  }
  return '';
}
export function editWall(geometry, id, patch) {
  const old = geometry.walls.find(wall => wall.id === id);
  if (!old) throw new Error('Стена не найдена.');
  const next = { ...old, ...patch };
  // Move shared endpoints and endpoints attached to the interior (T junctions).
  // Crossings with no endpoint on either segment are not explicit joints.
  const walls = geometry.walls.map(wall => {
    if (wall.id === id) return next;
    const result = { ...wall };
    for (const end of [1, 2]) {
      let attached = false;
      for (const source of [1, 2]) {
        if (near(wall['x' + end], old['x' + source]) && near(wall['z' + end], old['z' + source])) {
          result['x' + end] = next['x' + source];
          result['z' + end] = next['z' + source];
          attached = true;
          break;
        }
      }
      if (!attached) {
        const dx = old.x2 - old.x1, dz = old.z2 - old.z1;
        const lengthSquared = dx * dx + dz * dz;
        const px = wall['x' + end] - old.x1, pz = wall['z' + end] - old.z1;
        const t = (px * dx + pz * dz) / lengthSquared;
        const distance = Math.abs(px * dz - pz * dx) / Math.sqrt(lengthSquared);
        if (t > 0 && t < 1 && distance < .00001) {
          result['x' + end] = next.x1 + t * (next.x2 - next.x1);
          result['z' + end] = next.z1 + t * (next.z2 - next.z1);
        }
      }
    }
    return result;
  });
  return checkedGeometry({ ...geometry, walls },{baseline:geometry});
}
export function checkedGeometry(geometry,options) {
  const error = validateGeometry(geometry,options);
  if (error) throw new Error(error);
  return { height: geometry.height, walls: geometry.walls, openings: geometry.openings };
}
export function removeWall(geometry, id) {
  return checkedGeometry({ ...geometry, walls: geometry.walls.filter(wall => wall.id !== id), openings: geometry.openings.filter(opening => opening.wallId !== id) },{baseline:geometry});
}
export function addWall(geometry, from, to, id) {
  if (geometry.walls.some(wall =>
    (near(wall.x1, from.x) && near(wall.z1, from.z) && near(wall.x2, to.x) && near(wall.z2, to.z)) ||
    (near(wall.x2, from.x) && near(wall.z2, from.z) && near(wall.x1, to.x) && near(wall.z1, to.z)))) throw new Error('Такая стена уже есть.');
  return checkedGeometry({ ...geometry, walls: [...geometry.walls, { id, x1: from.x, z1: from.z, x2: to.x, z2: to.z, thickness: 0.12, material: 'gkl', type: 'partition' }] },{baseline:geometry});
}
export function editOpening(
  geometry,
  id,
  patch
) {
  const opening =
    geometry.openings.find(
      item =>
        item.id === id
    );

  if (!opening) {
    throw new Error(
      'Проём не найден.'
    );
  }

  return checkedGeometry({
    ...geometry,

    openings:
      geometry.openings.map(
        item =>
          item.id === id
            ? {
                ...item,
                ...patch,
              }
            : item
      ),
  },{baseline:geometry});
}

function openingProjection(
  geometry,
  id,
  point
) {
  const opening =
    geometry.openings.find(
      item => item.id === id
    );

  if (!opening) {
    throw new Error('Проём не найден.');
  }

  const wall =
    geometry.walls.find(
      item => item.id === opening.wallId
    );

  if (!wall) {
    throw new Error('Стена проёма не найдена.');
  }

  const length =
    wallLength(wall);

  if (!Number.isFinite(length) || length <= 0) {
    throw new Error('Некорректная длина стены.');
  }

  const dx = (wall.x2 - wall.x1) / length;
  const dz = (wall.z2 - wall.z1) / length;

  const projected =
    (point.x - wall.x1) * dx +
    (point.z - wall.z1) * dz;

  return {
    opening,
    wall,
    length,
    projected,
  };
}


export function openingPositionOnWall(
  geometry,
  id,
  point,
  snapMm = OPENING_SNAP_MM
) {
  const {
    opening,
    length,
    projected,
  } = openingProjection(
    geometry,
    id,
    point
  );

  const maxPosition =
    Math.max(
      0,
      length - opening.width
    );

  return Math.max(
    0,
    Math.min(
      maxPosition,
      snapMeters(
        projected,
        snapMm
      )
    )
  );
}


export function openingResizePatchOnWall(
  geometry,
  id,
  edge,
  point,
  snapMm = OPENING_SNAP_MM
) {
  const {
    opening,
    length,
    projected,
  } = openingProjection(
    geometry,
    id,
    point
  );

  if (!['start', 'end'].includes(edge)) {
    throw new Error(
      'Неизвестная сторона изменения проёма.'
    );
  }

  if (edge === 'start') {
    const fixedEnd =
      opening.position +
      opening.width;

    const maxWidth =
      Math.min(
        4,
        fixedEnd
      );

    const width =
      Math.max(
        OPENING_MIN_WIDTH_M,
        Math.min(
          maxWidth,
          snapMeters(
            fixedEnd - projected,
            snapMm
          )
        )
      );

    return {
      position:
        fixedEnd - width,
      width,
    };
  }

  const maxWidth =
    Math.min(
      4,
      length - opening.position
    );

  const width =
    Math.max(
      OPENING_MIN_WIDTH_M,
      Math.min(
        maxWidth,
        snapMeters(
          projected - opening.position,
          snapMm
        )
      )
    );

  return {
    position:
      opening.position,
    width,
  };
}


export function addOpening(
  geometry,
  wallId,
  distance,
  type,
  id
) {
  const wall =
    geometry.walls.find(
      item => item.id === wallId
    );

  if (!wall) {
    throw new Error(
      'Сначала выберите стену.'
    );
  }

  if (!['door', 'window'].includes(type)) {
    throw new Error(
      'Поддерживаются двери и окна.'
    );
  }

  const spec =
    OPENING_TYPES[type];

  const width =
    spec.defaultWidth;

  const maxPosition =
    Math.max(
      0,
      wallLength(wall) - width
    );

  const position =
    Math.max(
      0,
      Math.min(
        maxPosition,
        snapMeters(
          distance - width / 2,
          OPENING_SNAP_MM
        )
      )
    );

  return checkedGeometry({
    ...geometry,

    openings: [
      ...geometry.openings,

      {
        id,
        wallId,
        type,
        width,
        height:
          spec.defaultHeight,
        sillHeight:
          type === 'door'
            ? 0
            : spec.defaultSill,
        position,

        ...(
          type === 'door'
            ? {
                hingeSide: 'start',
                swingSide: 1,
              }
            : {}
        ),
      },
    ],
  },{baseline:geometry});
}

export function snapPlanPoint(geometry, point, start = null, ortho = false, tolerance = .13) {
  const next = { ...point };
  if(start && ortho){if(Math.abs(next.x-start.x)>=Math.abs(next.z-start.z))next.z=start.z;else next.x=start.x;}
  const candidates=[];
  for(const w of geometry.walls){
    candidates.push({x:w.x1,z:w.z1},{x:w.x2,z:w.z2});
    const dx=w.x2-w.x1,dz=w.z2-w.z1,length2=dx*dx+dz*dz;
    if(!length2)continue;
    if(start&&ortho){
      if(next.z===start.z&&Math.abs(dz)>1e-8){const t=(start.z-w.z1)/dz;if(t>=0&&t<=1)candidates.push({x:w.x1+t*dx,z:start.z});}
      if(next.x===start.x&&Math.abs(dx)>1e-8){const t=(start.x-w.x1)/dx;if(t>=0&&t<=1)candidates.push({x:start.x,z:w.z1+t*dz});}
    }else{
      const t=Math.max(0,Math.min(1,((next.x-w.x1)*dx+(next.z-w.z1)*dz)/length2));
      candidates.push({x:w.x1+t*dx,z:w.z1+t*dz});
    }
  }
  return candidates.filter(p=>(!start||!ortho||near(p.x,start.x)||near(p.z,start.z))&&Math.hypot(p.x-next.x,p.z-next.z)<=tolerance).sort((a,b)=>Math.hypot(a.x-next.x,a.z-next.z)-Math.hypot(b.x-next.x,b.z-next.z))[0] || next;
}
