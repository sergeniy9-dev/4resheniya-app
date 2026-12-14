import {doorLeaves} from './doorOperation.js';
import { identifyRooms } from './roomIdentity.js';
import { pointInPolygon,segmentsIntersect2D } from './polygonGeometry.js';
import { baseboardSegments, baseboardLevels } from './baseboardModel.js';
import {engineeringPortSystem,routePortPurposeIssue} from './engineeringSystems.js';
import {validRoutePoint} from './engineeringDatum.js';
import {equipmentVerticalIssue} from './objectElevation.js';
import {catalogEquipmentTypes} from './catalog/families.js';
import {CABINET_DIMENSIONS, cabinetEnvelope} from './cabinetGeometry.js';

const PORT_SYSTEMS = new Set([
  'cws',
  'hws',
  'sewer',
  'electric',
  'heating',
  'vent',
  'data',
]);

const BUILTIN_EQUIPMENT_TYPES = {
  'stair-flight': {label:'Лестничный марш · эскиз',category:'furniture',size:[1.3,1.65,3],ports:[]},
  'stair-landing': {label:'Лестничная площадка',category:'furniture',size:[2.8,.14,1.3],ports:[]},
  'elevator-cab': {label:'Лифт · эскиз кабины',category:'furniture',size:[1.65,2.35,1.65],ports:[]},
  'access-turnstile': {label:'Турникет',category:'furniture',size:[.72,1.05,1.2],ports:[]},
  'access-gate': {label:'Калитка проходной',category:'furniture',size:[1.05,1.05,.16],ports:[]},
  'air-terminal-supply': {label:'Решётка · приток',category:'climate',size:[.24,.05,.24],ports:[{id:'duct',label:'Приточный воздуховод',system:'vent',localPoint:[0,.05,0]}]},
  'air-terminal-exhaust': {label:'Решётка · вытяжка',category:'climate',size:[.24,.05,.24],ports:[{id:'duct',label:'Вытяжной воздуховод',system:'vent',localPoint:[0,.05,0]}]},
  'bathtub-corner': {
    label: 'Ванна · треугольная угловая', category: 'plumbing', size: [1.8, .62, 1.8],
    ports: [
      {id:'cws',label:'ХВС',system:'cws',localPoint:[-.2,.55,-.82]},
      {id:'hws',label:'ГВС',system:'hws',localPoint:[.02,.55,-.82]},
      {id:'sewer',label:'Канализация',system:'sewer',localPoint:[-.58,.1,-.58]},
    ],
  },
  sofa: {label:'Диван · модульный',category:'furniture',size:[2.4,.85,.95],ports:[]},
  bed: {label:'Кровать · двуспальная',category:'furniture',size:[1.8,.9,2.1],ports:[]},
  'dining-table': {label:'Обеденный стол',category:'furniture',size:[1.8,.75,.9],ports:[]},
  desk: {label:'Рабочий стол',category:'furniture',size:[1.4,.75,.7],ports:[]},
  'air-conditioner': {label:'Кондиционер · внутренний блок',category:'climate',size:[.9,.3,.23],ports:[{id:'electric',label:'Электропитание',system:'electric',localPoint:[.4,.1,-.1]},{id:'drain',label:'Дренаж конденсата · проектный выпуск',system:'sewer',localPoint:[-.4,.05,-.1]}]},
  'condensate-pump': {
    label:'Насос конденсата · проектный узел',category:'climate',size:[.30,.18,.16],
    ports:[
      {id:'in',label:'Конденсат · самотёчный вход',system:'sewer',localPoint:[-.15,.12,0]},
      {id:'out',label:'Конденсат · напорный выход',system:'sewer',localPoint:[.15,.14,0]},
      {id:'electric',label:'Питание насоса',system:'electric',localPoint:[0,.08,-.08]},
    ],
  },
  'condensate-receiver': {
    label:'Узел приёма конденсата · проектное решение',category:'plumbing',size:[.24,.24,.16],
    ports:[
      {id:'in',label:'Приём конденсата',system:'sewer',localPoint:[-.12,.20,0]},
      {id:'out',label:'Отвод в бытовую канализацию',system:'sewer',localPoint:[.12,.06,0]},
    ],
  },
  sink: {
    label: 'Кухонная мойка',
    category: 'plumbing',
    size: [0.60, 0.86, 0.60],
    ports: [
      { id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.08, 0.55, -0.29] },
      { id: 'hws', label: 'ГВС', system: 'hws', localPoint: [0.08, 0.55, -0.29] },
      { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.42, -0.29] },
    ],
  },

  dishwasher: {
    label: 'Посудомоечная машина',
    category: 'appliance',
    size: [0.60, 0.82, 0.60],
    ports: [
      { id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.15, 0.12, -0.29] },
      { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.18, -0.29] },
      { id: 'electric', label: 'Электрика', system: 'electric', localPoint: [0.15, 0.25, -0.29] },
    ],
  },

  'washing-machine': {
    label: 'Стиральная машина',
    category: 'appliance',
    size: [0.60, 0.85, 0.62],
    ports: [
      { id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.15, 0.16, -0.30] },
      { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.58, -0.30] },
      { id: 'electric', label: 'Электрика', system: 'electric', localPoint: [0.15, 0.28, -0.30] },
    ],
  },

  bathtub: {
    label: 'Ванна',
    category: 'plumbing',
    size: [1.70, 0.58, 0.75],
    ports: [
      { id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.12, 0.55, -0.36] },
      { id: 'hws', label: 'ГВС', system: 'hws', localPoint: [0.12, 0.55, -0.36] },
      { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0.55, 0.10, 0] },
    ],
  },

  basin: {
    label: 'Умывальник',
    category: 'plumbing',
    size: [0.60, 0.86, 0.48],
    ports: [
      { id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.08, 0.55, -0.23] },
      { id: 'hws', label: 'ГВС', system: 'hws', localPoint: [0.08, 0.55, -0.23] },
      { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.48, -0.23] },
    ],
  },

  'shower-mixer': {
    label: 'Смеситель душевой',
    category: 'plumbing',
    size: [.26, .10, .12],
    ports: [
      {id:'cws', label:'ХВС', system:'cws', localPoint:[.075, .05, -.06]},
      {id:'hws', label:'ГВС', system:'hws', localPoint:[-.075, .05, -.06]},
    ],
  },

  'kitchen-run': {
    label: 'Кухонный ряд',
    category: 'casework',
    size: [3.30, 0.72, 0.36],
    ports: [],
  },

  'bar-counter': {
    label: 'Бар / остров',
    category: 'casework',
    size: [2.20, 0.92, 0.85],
    ports: [],
  },

  toilet: {
    label: 'Унитаз',
    category: 'plumbing',
    size: [0.40, 0.78, 0.70],
    ports: [
      { id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.14, 0.22, -0.32] },
      { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.18, -0.32] },
    ],
  },

  'radiator-wall': {
    label: 'Радиатор настенный',
    category: 'heating',
    size: [1.20, 0.62, 0.14],
    ports: [
      { id: 'heating-supply', label: 'Подача', system: 'heating', localPoint: [-0.52, 0.12, -0.06] },
      { id: 'heating-return', label: 'Обратка', system: 'heating', localPoint: [0.52, 0.12, -0.06] },
    ],
  },

  'radiator-floor': {
    label: 'Радиатор напольный',
    category: 'heating',
    size: [1.00, 0.48, 0.22],
    ports: [
      { id: 'heating-supply', label: 'Подача', system: 'heating', localPoint: [-0.40, 0.08, -0.10] },
      { id: 'heating-return', label: 'Обратка', system: 'heating', localPoint: [0.40, 0.08, -0.10] },
    ],
  },

  'convector-trench': {
    label: 'Конвектор внутрипольный',
    category: 'heating',
    size: [1.60, 0.12, 0.28],
    ports: [
      { id: 'heating-supply', label: 'Подача', system: 'heating', localPoint: [-0.68, 0.04, -0.11] },
      { id: 'heating-return', label: 'Обратка', system: 'heating', localPoint: [0.68, 0.04, -0.11] },
    ],
  },

  'water-manifold': {
    label: 'Коллекторный шкаф ХВС/ГВС', category: 'plumbing', size: [0.90, 0.72, 0.20],
    ports: [
      { id: 'cws-in', label: 'ХВС · ввод', system: 'cws', localPoint: [-0.34, .30, -.09] },
      { id: 'hws-in', label: 'ГВС · ввод', system: 'hws', localPoint: [.12, .48, -.09] },
      { id: 'cws-1', label: 'ХВС 1 · кухня', system: 'cws', localPoint: [-.30, .26, .09] },
      { id: 'cws-2', label: 'ХВС 2 · санузел', system: 'cws', localPoint: [-.18, .26, .09] },
      { id: 'cws-3', label: 'ХВС 3 · ПММ', system: 'cws', localPoint: [-.06, .26, .09] },
      { id: 'cws-4', label: 'ХВС 4 · постирочная', system: 'cws', localPoint: [.06, .26, .09] },
      { id: 'cws-5', label: 'ХВС 5 · постирочная 2', system: 'cws', localPoint: [.18, .26, .09] },
      { id: 'cws-6', label: 'ХВС 6 · унитаз', system: 'cws', localPoint: [.30, .26, .09] },
      { id: 'cws-7', label: 'ХВС 7 · ванна', system: 'cws', localPoint: [.38, .26, .09] },
      { id: 'hws-1', label: 'ГВС 1 · кухня', system: 'hws', localPoint: [-.24, .54, .09] },
      { id: 'hws-2', label: 'ГВС 2 · санузел', system: 'hws', localPoint: [-.08, .54, .09] },
      { id: 'hws-3', label: 'ГВС 3 · ванна', system: 'hws', localPoint: [.08, .54, .09] },
      { id: 'hws-4', label: 'ГВС 4 · резерв', system: 'hws', localPoint: [.24, .54, .09] },
    ],
  },
  'water-inlet-cws': {label:'Квартирный ввод ХВС · исходные данные',category:'plumbing',size:[.20,.60,.20],ports:[{id:'out',label:'ХВС · выход ввода',system:'cws',localPoint:[.10,.30,0]}]},
  'water-inlet-hws': {label:'Квартирный ввод ГВС · исходные данные',category:'plumbing',size:[.20,.60,.20],ports:[{id:'out',label:'ГВС · выход ввода',system:'hws',localPoint:[.10,.30,0]}]},
  'water-cabinet-back': {label:'Монтажный щит водоснабжения',category:'plumbing',size:[2,1.86,.065],ports:[]},
  'water-manifold-compact': {
    label:'Коллекторы ХВС и ГВС · 3 + 2',category:'plumbing',size:[1.52,.30,.16],
    ports:[
      {id:'cws-in',label:'ХВС · вход',system:'cws',localPoint:[-.73,.20,0]},
      {id:'hws-in',label:'ГВС · вход',system:'hws',localPoint:[.73,.20,0]},
      {id:'cws-1',label:'ХВС 1',system:'cws',localPoint:[-.54,.075,.06]},
      {id:'cws-2',label:'ХВС 2',system:'cws',localPoint:[-.40,.075,.06]},
      {id:'cws-3',label:'ХВС 3',system:'cws',localPoint:[-.26,.075,.06]},
      {id:'hws-1',label:'ГВС 1',system:'hws',localPoint:[.31,.075,.06]},
      {id:'hws-2',label:'ГВС 2',system:'hws',localPoint:[.52,.075,.06]},
    ],
  },
  ...Object.fromEntries([['cws','ХВС'],['hws','ГВС']].map(([system,label])=>[`water-filter-${system}`,{
    label:`Сетчатый фильтр · ${label}`,category:'plumbing',size:[.26,.19,.16],
    ports:[
      {id:'in',label:`${label} · вход фильтра`,system,localPoint:[-.13,.13,0]},
      {id:'out',label:`${label} · выход фильтра`,system,localPoint:[.13,.13,0]},
    ],
  }])),
  ...Object.fromEntries(['cws','hws'].flatMap(system=>[
    ['check-valve','Обратный клапан',[.18,.12,.12]],
    ['pressure-reducer','Редуктор давления',[.24,.28,.16]],
    ['pressure-gauge','Манометр с проходным установочным узлом',[.18,.23,.12]],
    ['water-meter','Счётчик воды',[.24,.16,.16]],
    ['flush-filter','Промывной фильтр',[.24,.36,.18]],
  ].map(([family,label,size])=>[`water-${family}-${system}`,{
    label:`${label} · ${system==='cws'?'ХВС':'ГВС'} · схема`,category:'plumbing',size,
    ports:[{id:'in',label:'Вход',system,localPoint:[-size[0]/2,size[1]*.7,0]},
      {id:'out',label:'Выход',system,localPoint:[size[0]/2,size[1]*.7,0]}],
  }]))),
  'sewer-riser': {label:'Фрагмент канализационного стояка',category:'plumbing',size:[.20,3,.20],ports:[{id:'branch',label:'Отвод в стояк · проектный узел',system:'sewer',localPoint:[.10,.20,0]}]},
  'sewer-riser-multi': {
    label: 'Канализационный стояк · три отвода',
    category: 'plumbing',
    size: [.26, 2.4, .26],
    ports: [
      {id:'branch-1', label:'Отвод 1', system:'sewer', localPoint:[.13, .55, 0]},
      {id:'branch-2', label:'Отвод 2', system:'sewer', localPoint:[0, .46, .13]},
      {id:'branch-low', label:'Нижний отвод', system:'sewer', localPoint:[-.13, .12, 0]},
    ],
  },
  'shutoff-cws': {
    label: 'Кран с электроприводом · ХВС', category: 'safety', size: [.34, .24, .18],
    ports: [
      { id: 'in', label: 'ХВС · вход', system: 'cws', localPoint: [-.16, .10, 0] },
      { id: 'out', label: 'ХВС · выход', system: 'cws', localPoint: [.16, .10, 0] },
      { id: 'electric', label: 'Питание привода', system: 'electric', localPoint: [0, .22, -.08] },
      { id: 'data', label: 'Управление', system: 'data', localPoint: [0, .18, -.08] },
    ],
  },
  'shutoff-hws': {
    label: 'Кран с электроприводом · ГВС', category: 'safety', size: [.34, .24, .18],
    ports: [
      { id: 'in', label: 'ГВС · вход', system: 'hws', localPoint: [-.16, .10, 0] },
      { id: 'out', label: 'ГВС · выход', system: 'hws', localPoint: [.16, .10, 0] },
      { id: 'electric', label: 'Питание привода', system: 'electric', localPoint: [0, .22, -.08] },
      { id: 'data', label: 'Управление', system: 'data', localPoint: [0, .18, -.08] },
    ],
  },
  'leak-controller': {
    label: 'Контроллер защиты от протечек', category: 'safety', size: [.34, .28, .10],
    ports: [
      { id: 'electric', label: 'Питание', system: 'electric', localPoint: [-.09, .14, -.045] },
      { id: 'data', label: 'Шина датчиков и кранов', system: 'data', localPoint: [.09, .14, -.045] },
    ],
  },
  'leak-sensor': {
    label: 'Датчик протечки', category: 'safety', size: [.16, .025, .16],
    ports: [{ id: 'data', label: 'Контроль / радиоканал', system: 'data', localPoint: [0, .018, 0] }],
  },
};

// Каталог предметов интерьера расширяет тот же реестр: тип `cat-<семейство>`.
// Отдельного второго реестра оборудования не появляется.
export const EQUIPMENT_TYPES = {
  ...BUILTIN_EQUIPMENT_TYPES,
  ...catalogEquipmentTypes(),
};

export const isWaterManifold = type => type === 'water-manifold' || type === 'water-manifold-compact';
export const isWaterFilter = type => /^water-(filter|flush-filter)-(cws|hws)$/.test(type);
export const isWaterInline = type => isWaterFilter(type) || /^water-(check-valve|pressure-reducer|pressure-gauge|water-meter)-(cws|hws)$/.test(type);

const safeId = value =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 120 &&
  !['__proto__', 'constructor', 'prototype'].includes(value);

const text = (value, max = 160) =>
  typeof value === 'string' &&
  value.length <= max;

const pointValid = validRoutePoint;

export function equipmentType(item) {
  return EQUIPMENT_TYPES[item?.type] || null;
}

export function equipmentDimensions(item) {
  const spec = equipmentType(item);
  if (!spec && CABINET_DIMENSIONS[item?.type]) return [...CABINET_DIMENSIONS[item.type]];
  if (!spec) return [0, 0, 0];
  return Array.isArray(item?.size) && item.size.length === 3 && item.size.every(Number.isFinite)
    ? [...item.size]
    : [...spec.size];
}

export function equipmentPorts(item) {
  const type =
    equipmentType(item);

  if (!type) return [];

  const angle =
    Number(item.rotation || 0) *
    Math.PI /
    180;

  const cos =
    Math.cos(angle);

  const sin =
    Math.sin(angle);

  const size = equipmentDimensions(item);
  const scale = type.size.map((base, axis) => base > 0 ? size[axis] / base : 1);

  return type.ports.map(
    port => {
      const [lx, ly, lz] = port.localPoint.map((value, axis) => value * scale[axis]);

      return {
        ...port,

        equipmentId:
          item.id,

        point: [
          item.position[0] +
            lx * cos -
            lz * sin,

          item.position[1] +
            ly,

          item.position[2] +
            lx * sin +
            lz * cos,
        ],
      };
    }
  );
}

export function equipmentPort(
  item,
  portId
) {
  return equipmentPorts(item)
    .find(
      port =>
        port.id ===
        portId
    ) || null;
}

export function equipmentFootprint(item, position = item.position, rotation = item.rotation, inset = .015) {
  if (!equipmentType(item) && !CABINET_DIMENSIONS[item.type]) return [];
  const size = equipmentDimensions(item);
  const halfX = Math.max(0, size[0] / 2 - inset);
  const halfZ = Math.max(0, size[2] / 2 - inset);
  const angle = Number(rotation || 0) * Math.PI / 180;
  return [[-halfX,-halfZ],[halfX,-halfZ],[halfX,halfZ],[-halfX,halfZ]].map(([x,z]) => ({
    x: position[0] + x * Math.cos(angle) - z * Math.sin(angle),
    z: position[2] + x * Math.sin(angle) + z * Math.cos(angle),
  }));
}

// Conservative oriented body envelopes, not service clearances or structural approval.
// Height matters: a wall-mounted AC above furniture is not a collision.
export function equipmentIntersections(project, item, position = item.position, rotation = item.rotation) {
  const a = equipmentFootprint(item, position, rotation, 0);
  const height = equipmentDimensions(item)[1];
  if (!a.length) return [];
  const bodies = [...(project.equipment || []), ...(project.devices || []).map(cabinetEnvelope).filter(Boolean)];
  return bodies.filter(other => {
    if (other.id === item.id && Object.hasOwn(CABINET_DIMENSIONS, other.type) === Object.hasOwn(CABINET_DIMENSIONS, item.type)) return false;
    const overlapY = Math.min(position[1] + height, other.position[1] + equipmentDimensions(other)[1]) - Math.max(position[1], other.position[1]);
    if (overlapY <= 1e-6) return false;
    const b = equipmentFootprint(other, other.position, other.rotation, 0);
    if (!b.length) return false;
    for (const polygon of [a, b]) for (let i = 0; i < 2; i++) {
      const edge = {x: polygon[i+1].x-polygon[i].x, z: polygon[i+1].z-polygon[i].z};
      const length = Math.hypot(edge.x, edge.z);
      if (!length) continue;
      const axis = {x:-edge.z/length,z:edge.x/length};
      const pa = a.map(p=>p.x*axis.x+p.z*axis.z), pb = b.map(p=>p.x*axis.x+p.z*axis.z);
      if (Math.min(Math.max(...pa),Math.max(...pb))-Math.max(Math.min(...pa),Math.min(...pb)) <= 1e-6) return false;
    }
    return true;
  });
}

export function equipmentArrangementIssues(project) {
  const seen=new Set(),issues=[];
  const rooms=identifyRooms(project.geometry,project.roomRegistry||[]).rooms;
  for(const item of project.equipment||[])for(const other of equipmentIntersections(project,item)) {
    const key=JSON.stringify([item.id,other.id].sort());
    if(seen.has(key))continue;
    seen.add(key);
    issues.push({type:'equipment',id:item.id,otherId:other.id,name:item.name,message:'Геометрическое пересечение габаритов с «'+other.name+'». Это не нормативная проверка.'});
  }
  for(const device of project.devices||[]) {
    const cabinet=cabinetEnvelope(device);
    if(!cabinet)continue;
    for(const other of equipmentIntersections(project,cabinet).filter(item=>CABINET_DIMENSIONS[item.type])){
      const key=JSON.stringify([device.id,other.id].sort());
      if(seen.has(key))continue;
      seen.add(key);
      issues.push({type:'device',id:device.id,otherId:other.id,name:device.name,message:'Корпус пересекает «'+other.name+'».'});
    }
  }
  for(const item of project.equipment||[]) {
    const verticalIssue=equipmentVerticalIssue(project,item,item.position,rooms);
    if(verticalIssue)issues.push({type:'equipment',id:item.id,name:item.name,message:verticalIssue});
    for(const door of equipmentDoorIntersections(project,item))issues.push({type:'equipment',id:item.id,name:item.name,message:'Габарит пересекает '+door.name+'.'});
    const conflicts=equipmentBaseboardIntersections(project,item);
    if(conflicts.length)issues.push({type:'equipment',id:item.id,name:item.name,message:'Геометрическое пересечение габарита с плинтусом. Монтажная допустимость не проверена.'});
  }
  return issues;
}

export function equipmentPlacement(project, item, position = item.position, rotation = item.rotation, rooms = identifyRooms(project.geometry, project.roomRegistry || []).rooms) {
  const corners = equipmentFootprint(item, position, rotation, 0);
  const room = rooms.find(candidate => corners.length && corners.every(point =>
    pointInPolygon(point, candidate.contour, { includeBoundary: true })) && corners.every((point,index)=>{
      const next=corners[(index+1)%corners.length];
      return pointInPolygon({x:(point.x+next.x)/2,z:(point.z+next.z)/2},candidate.contour,{includeBoundary:true}) && !candidate.contour.some((edge,i)=>segmentsIntersect2D(point,next,edge,candidate.contour[(i+1)%candidate.contour.length],{includeBoundary:false}));
    }));
  const collisions = [...equipmentIntersections(project, item, position, rotation),...equipmentDoorIntersections(project,item,position,rotation)];
  const baseboardCollisions=equipmentBaseboardIntersections(project,item,position,rotation);
  const verticalIssue=room?(equipmentVerticalIssue(project,item,position,rooms)||(position[1]+equipmentDimensions(item)[1]>project.geometry.height+.001?'Верх оборудования выше высоты помещения. Уменьшите отметку низа или габарит.':'')):'';
  return { valid: !!room && !verticalIssue && !collisions.length && !baseboardCollisions.length, roomId: room?.id || null, collisions, baseboardCollisions, verticalIssue };
}

export function equipmentBaseboardIntersections(project,item,position=item.position,rotation=item.rotation) {
  if(position[1]>Math.max(0,...(project.baseboards||[]).map(b=>baseboardLevels(project,b).topM)))return [];
  const bodies=(project.baseboards||[]).flatMap(b=>baseboardSegments(project,b).map((segment,index)=>{
    const dx=segment.end[0]-segment.start[0],dz=segment.end[1]-segment.start[1],thickness=b.profile.thicknessMm/1000;
    const offset=Math.max(.008,thickness/2+.006);
    return {id:'baseboard-body:'+b.id+':'+index,type:'sofa',name:'Плинтус · '+b.name,position:[(segment.start[0]+segment.end[0])/2+(segment.inward?.[0]||0)*offset,baseboardLevels(project,b).bottomM,(segment.start[1]+segment.end[1])/2+(segment.inward?.[1]||0)*offset],rotation:Math.atan2(dz,dx)*180/Math.PI,size:[Math.hypot(dx,dz),b.profile.heightMm/1000,Math.max(.004,thickness)]};
  }));
  return equipmentIntersections({equipment:bodies},item,position,rotation);
}
function doorBodies(project) {
  return doorLeaves({...project.geometry,climate:project.climate}).map(leaf=>({id:'door-leaf:'+leaf.openingId,type:'sofa',name:'полотно двери '+leaf.openingId,position:[leaf.centre[0],leaf.bottom,leaf.centre[2]],size:[leaf.width,leaf.height,leaf.thickness],rotation:-leaf.rotation*180/Math.PI}));
}
export function equipmentDoorIntersections(project,item,position=item.position,rotation=item.rotation) {
  return equipmentIntersections({equipment:doorBodies(project)},{...item,id:Symbol('candidate')},position,rotation);
}

// Non-persistent placement proposal. Invalid positions may be displayed but never saved.
export function previewEquipmentEdit(project,id,patch) {
  const current=(project.equipment||[]).find(e=>e.id===id);
  if(!current)return {valid:false,message:'Оборудование не найдено.',item:null,project};
  const item={...current,...patch};
  if(!Array.isArray(item.position)||!item.position.every(Number.isFinite)||!Number.isFinite(item.rotation)||!equipmentDimensions(item).every(v=>Number.isFinite(v)&&v>0&&v<=20))return {valid:false,message:'Проверьте координаты, поворот и габариты.',item:current,project};
  try {
    const next=editEquipment(project,id,patch);
    return {valid:true,message:'Габариты не пересекаются. Подводки — предпросмотр, уклоны и монтаж требуют проверки.',item:next.equipment.find(e=>e.id===id),project:next};
  }catch(error){
    return {valid:false,message:error.message,item,project:{...project,equipment:project.equipment.map(e=>e.id===id?item:e)}};
  }
}

// Continuous translation test prevents crossing a thin body between pointer samples.
function equipmentSweepLimit(project, item, target) {
  const a=equipmentFootprint(item,item.position,item.rotation,0), height=equipmentDimensions(item)[1];
  const delta={x:target[0]-item.position[0],z:target[2]-item.position[2]};
  let limit=1;
  for(const other of [...(project.equipment||[]),...doorBodies(project)]) {
    if(other.id===item.id || Math.min(item.position[1]+height,other.position[1]+equipmentDimensions(other)[1])-Math.max(item.position[1],other.position[1])<=1e-6)continue;
    const b=equipmentFootprint(other,other.position,other.rotation,0);
    if(!a.length||!b.length)continue;
    let enter=-Infinity,exit=Infinity,separated=false;
    for(const polygon of [a,b])for(let i=0;i<2;i++) {
      const dx=polygon[i+1].x-polygon[i].x,dz=polygon[i+1].z-polygon[i].z,length=Math.hypot(dx,dz);
      if(!length)continue;
      const axis={x:-dz/length,z:dx/length};
      const pa=a.map(p=>p.x*axis.x+p.z*axis.z),pb=b.map(p=>p.x*axis.x+p.z*axis.z);
      const amin=Math.min(...pa),amax=Math.max(...pa),bmin=Math.min(...pb),bmax=Math.max(...pb),velocity=delta.x*axis.x+delta.z*axis.z;
      if(Math.abs(velocity)<1e-10){if(amax<=bmin+1e-6||bmax<=amin+1e-6)separated=true;continue;}
      const t1=(bmin-amax)/velocity,t2=(bmax-amin)/velocity;
      enter=Math.max(enter,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));
    }
    if(!separated&&enter<exit-1e-10&&exit>1e-10&&enter<limit)limit=Math.max(0,enter);
  }
  return limit;
}

export function constrainEquipmentPosition(project, item, target) {
  const origin = item.position;
  const rooms = identifyRooms(project.geometry, project.roomRegistry || []).rooms;
  if(!equipmentIntersections(project,item).length&&!equipmentDoorIntersections(project,item).length){
    const limit=equipmentSweepLimit(project,item,target);
    target=[origin[0]+(target[0]-origin[0])*limit,origin[1],origin[2]+(target[2]-origin[2])*limit];
  }
  let last = [origin[0], origin[1], origin[2]];
  let enteredValidArea = equipmentPlacement(project, item, origin, item.rotation, rooms).valid;
  const steps = Math.min(10000, Math.max(1, Math.ceil(Math.hypot(target[0]-origin[0],target[2]-origin[2]) / .01)));
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    const candidate = [origin[0] + (target[0] - origin[0]) * t, origin[1], origin[2] + (target[2] - origin[2]) * t];
    const valid = equipmentPlacement(project, item, candidate, item.rotation, rooms).valid;
    if (!valid && enteredValidArea) break;
    if (!valid) continue;
    enteredValidArea = true;
    last = candidate;
  }
  return last;
}

export function createEquipment(project, type, position, id) {
  const spec = EQUIPMENT_TYPES[type];
  if (!spec || !safeId(id) || !pointValid(position, project.geometry.height)) throw new Error('Проверьте тип и положение оборудования.');
  const draft = { id, type, name: spec.label, roomId: 'pending', position: [...position], rotation: 0 };
  const placement = equipmentPlacement(project, draft, position, 0);
  if(placement.verticalIssue)throw new Error(placement.verticalIssue);
  if(placement.baseboardCollisions.length)throw new Error('Габарит пересекает плинтус. Отодвиньте предмет от стены.');
  if (placement.collisions.length) throw new Error('Оборудование пересекается с: ' + placement.collisions.map(e=>e.name).join(', '));
  if (!placement.valid) throw new Error('Разместите оборудование полностью внутри помещения, не пересекая стены.');
  const item = { ...draft, roomId: placement.roomId };
  return { ...project, equipment: validateEquipment([...(project.equipment || []), item], project) };
}

export function removeEquipment(project, id) {
  const item = (project.equipment || []).find(candidate => candidate.id === id);
  if (!item) throw new Error('Оборудование не найдено.');
  const protectedIds = project.waterProtection ? [project.waterProtection.controllerId, ...project.waterProtection.valveIds, ...project.waterProtection.sensorIds] : [];
  if (protectedIds.includes(id)) throw new Error('Сначала исключите оборудование из системы защиты от протечек.');
  const ports = equipmentPorts(item);
  const linkedDeviceIds=new Set((project.devices||[]).filter(device=>device.equipmentId===id).map(device=>device.id));
  const linked = (project.routes || []).some(route =>
    linkedDeviceIds.has(route.sourceId)||linkedDeviceIds.has(route.destinationId)||
    route.sourcePort?.equipmentId===id || route.destinationPort?.equipmentId===id ||
    [route.points?.[0], route.points?.at(-1)].some(point => ports.some(port => pointsNear(point, port.point))));
  if (linked) throw new Error('Сначала отключите связанные с оборудованием трассы.');
  return { ...project, equipment: project.equipment.filter(candidate => candidate.id !== id),devices:(project.devices||[]).filter(device=>device.equipmentId!==id) };
}

const pointsNear = (a, b, tolerance = 0.08) =>
  Array.isArray(a) && Array.isArray(b) &&
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= tolerance;

const routePortSystem = engineeringPortSystem;

export function equipmentPortConnectionState(item, port, routes = [], tolerance = 0.08) {
  const worldPort = equipmentPorts(item).find(candidate => candidate.id === port.id);
  if (!worldPort) return 'free';
  let nearby = false,connected=false,invalid=false;
  for (const route of routes) {
    if (!Array.isArray(route.points) || route.points.length < 2) continue;
    for(const [field,point] of [['sourcePort',route.points[0]],['destinationPort',route.points.at(-1)]]){
      const ref=route[field];
      if(ref?.equipmentId===item.id&&ref.portId===port.id){
        if(!pointsNear(point,worldPort.point,1e-6)||routePortPurposeIssue(route,worldPort,item,field))invalid=true;
        else connected=true;
      }else if(pointsNear(point,worldPort.point,tolerance))nearby=true;
    }
  }
  return invalid?'invalid':connected?'connected':nearby?'nearby':'free';
}

export function replaceBathtubWithCorner(project, id) {
  const current=(project.equipment || []).find(e=>e.id===id);
  if (!current || !['bathtub','bathtub-corner'].includes(current.type)) throw new Error('Выберите ванну.');
  const room=identifyRooms(project.geometry,project.roomRegistry || []).rooms.find(r=>r.id===current.roomId);
  if(!room) throw new Error('Помещение ванны не найдено.');
  const xs=room.contour.map(p=>p.x),zs=room.contour.map(p=>p.z);
  const xmin=Math.min(...xs)+.94,xmax=Math.max(...xs)-.94,zmin=Math.min(...zs)+.94,zmax=Math.max(...zs)-.94;
  const candidates=[[xmin,zmin,0],[xmax,zmin,90],[xmin,zmax,-90],[xmax,zmax,180]];
  candidates.sort((a,b)=>Math.hypot(a[0]-current.position[0],a[1]-current.position[2])-Math.hypot(b[0]-current.position[0],b[1]-current.position[2]));
  for(const [x,z,rotation] of candidates){
    const patch={type:'bathtub-corner',size:[1.8,.62,1.8],name:'Ванна · треугольная угловая',position:[x,current.position[1],z],rotation};
    const placement=equipmentPlacement(project,{...current,...patch});
    if(placement.valid && placement.roomId===room.id) return editEquipment(project,id,patch);
  }
  throw new Error('Для ванны 180 × 180 см нет подходящего угла. Выберите меньшие габариты или другое помещение.');
}

export function editEquipment(project, id, patch) {
  const current = (project.equipment || []).find(item => item.id === id);
  if (!current) throw new Error('Оборудование не найдено.');
  if (!patch || Object.keys(patch).some(key => !['type', 'position', 'rotation', 'name', 'size', 'manufacturer', 'model', 'article', 'installationNote', 'massKg', 'meterDisplaySide'].includes(key))) {
    throw new Error('Неизвестное свойство оборудования.');
  }

  const beforePorts = equipmentPorts(current);
  const proposed = { ...current, ...patch };
  if (!EQUIPMENT_TYPES[proposed.type]) throw new Error('Неизвестный тип оборудования.');
  for (const route of project.routes || []) {
    for (const field of ['sourcePort','destinationPort']) {
      const ref=route[field];
      if (ref?.equipmentId === id && !EQUIPMENT_TYPES[proposed.type].ports.some(p => p.id === ref.portId && p.system === beforePorts.find(p => p.id === ref.portId)?.system)) {
        throw new Error('Новый тип не поддерживает подключённый порт. Сначала отключите трассу.');
      }
      if(ref?.equipmentId===id&&proposed.type!==current.type&&engineeringPortSystem(route.kind)){
        const issue=routePortPurposeIssue(route,equipmentPort(proposed,ref.portId),proposed,field);
        if(issue)throw new Error(issue+' Сначала отключите трассу.');
      }
    }
  }
  const placement = equipmentPlacement(project, proposed, proposed.position, proposed.rotation);
  if(placement.verticalIssue)throw new Error(placement.verticalIssue);
  if(placement.baseboardCollisions.length)throw new Error('Габарит пересекает плинтус. Отодвиньте предмет от стены.');
  if (placement.collisions.length) throw new Error('Пересечение оборудования: ' + placement.collisions.map(e=>e.name).join(', ') + '. Освободите место или измените поворот.');
  if (!placement.valid) throw new Error('Оборудование должно полностью находиться внутри помещения и не пересекать стены.');
  const nextItem = { ...proposed, roomId: placement.roomId };
  const equipment = validateEquipment(
    (project.equipment || []).map(item => item.id === id ? nextItem : item),
    project,
  );
  const validatedItem = equipment.find(item => item.id === id);
  const afterPorts = equipmentPorts(validatedItem);
  const devices = (project.devices || []).map(device => {
    if (device.equipmentId !== id) return device;
    const port = afterPorts.find(item => item.id === device.portId);
    if(!port||port.system!=='electric'||!pointValid(port.point,project.geometry.height))throw Error('Проверьте связанный электрический порт оборудования.');
    return { ...device, point: [...port.point], rotation: ((Number(validatedItem.rotation||0)%360)+360)%360*Math.PI/180 };
  });
  const routes = (project.routes || []).map(route => {
    const system = routePortSystem(route.kind);
    if (!Array.isArray(route.points) || route.points.length < 2) return route;
    const points = route.points.map(point => [...point]);
    const linkedSource = devices.find(device => device.id === route.sourceId && device.equipmentId === id);
    const linkedDestination = devices.find(device => device.id === route.destinationId && device.equipmentId === id);
    if (linkedSource) points[0] = [...linkedSource.point];
    if (linkedDestination) points[points.length - 1] = [...linkedDestination.point];
    if (!system) return { ...route, points };
    const moveEndpoint = index => {
      const reference = index===0 ? route.sourcePort : route.destinationPort;
      if (reference && reference.equipmentId!==id) return;
      const oldPort = beforePorts.find(port => port.system === system && (reference ? port.id===reference.portId : pointsNear(points[index], port.point)));
      if (!oldPort) return;
      const newPort = afterPorts.find(port => port.id === oldPort.id);
      if (newPort) {
        const previous=points[index];
        const neighbor=points[index===0 ? 1 : points.length-2];
        // Preserve a terminal vertical drop when moving or rotating the device.
        // Do not reshape an intentionally sloped or horizontal service run.
        if (points.length>2 && neighbor && Math.abs(neighbor[0]-previous[0])<1e-7 && Math.abs(neighbor[2]-previous[2])<1e-7) {
          const approach=points[index===0 ? 2 : points.length-3];
          if(approach && Math.abs(approach[1]-neighbor[1])<1e-7) {
            if(Math.abs(approach[0]-neighbor[0])<1e-7) approach[0]=newPort.point[0];
            else if(Math.abs(approach[2]-neighbor[2])<1e-7) approach[2]=newPort.point[2];
          }
          neighbor[0]=newPort.point[0];
          neighbor[2]=newPort.point[2];
        }
        points[index] = [...newPort.point];
      }
    };
    moveEndpoint(0);
    moveEndpoint(points.length - 1);
    return { ...route, points, ...(['ready','accepted'].includes(route.hiddenWorkStatus)&&JSON.stringify(route.points)!==JSON.stringify(points)?{hiddenWorkStatus:'planned'}:{}) };
  });

  return { ...project, equipment, devices, routes };
}

export function validateEquipment(
  input,
  project
) {
  if (
    !Array.isArray(input) ||
    input.length > 500
  ) {
    throw new Error(
      'Допускается не более 500 единиц оборудования.'
    );
  }

  if (
    !project ||
    !project.geometry
  ) {
    throw new Error(
      'Нет геометрии проекта для оборудования.'
    );
  }

  const rooms =
    identifyRooms(
      project.geometry,
      project.roomRegistry || []
    ).rooms;

  const roomIds =
    new Set(
      rooms.map(
        room => room.id
      )
    );

  const ids =
    new Set();

  return input.map(
    item => {
      if (
        !item ||
        typeof item !== 'object' ||
        !safeId(item.id) ||
        (item.assemblyName!==undefined&&!text(item.assemblyName,100)) ||
        (item.placementGroupId!==undefined&&!safeId(item.placementGroupId)) ||
        ids.has(item.id) ||
        !Object.hasOwn(
          EQUIPMENT_TYPES,
          item.type
        ) ||
        !text(item.name) ||
        !safeId(item.roomId) ||
        !roomIds.has(item.roomId) ||
        !pointValid(
          item.position,
          project.geometry.height
        ) ||
        !Number.isFinite(
          item.rotation
        ) ||
        Math.abs(item.rotation) >
          36000
      ) {
        throw new Error(
          'Некорректное оборудование проекта.'
        );
      }

      const size = item.size === undefined ? [...EQUIPMENT_TYPES[item.type].size] : item.size;
      if(item.massKg!=null&&(!Number.isFinite(item.massKg)||item.massKg<=0))throw Error('Укажите положительную массу оборудования в кг.');
      if(item.meterDisplaySide!==undefined&&(!/^water-water-meter-(cws|hws)$/.test(item.type)||!['front','back'].includes(item.meterDisplaySide)))throw Error('Проверьте сторону табло счётчика.');
      if (!Array.isArray(size) || size.length !== 3 || size.some(value => !Number.isFinite(value) || value <= 0.01 || value > 20) ||
        item.position[1] + size[1] > project.geometry.height + .001 ||
        !['manufacturer', 'model', 'article', 'installationNote'].every(field => item[field] === undefined || text(item[field], field === 'installationNote' ? 1000 : 160))) {
        throw new Error('Проверьте габариты и паспорт оборудования.');
      }

      ids.add(item.id);

      const ports =
        EQUIPMENT_TYPES[
          item.type
        ].ports;

      if (
        ports.some(
          port =>
            !safeId(port.id) ||
            !PORT_SYSTEMS.has(
              port.system
            ) ||
            !Array.isArray(
              port.localPoint
            ) ||
            port.localPoint.length !==
              3 ||
            !port.localPoint.every(
              Number.isFinite
            )
        )
      ) {
        throw new Error(
          'Некорректный каталог портов оборудования.'
        );
      }

      return {
        id:
          item.id,

        type:
          item.type,

        name:
          item.name,

        roomId:
          item.roomId,

        position:
          [...item.position],

        rotation:
          item.rotation,

        size,
        ...(item.assemblyName ? {assemblyName:item.assemblyName} : {}),
        ...(item.placementGroupId ? {placementGroupId:item.placementGroupId} : {}),

        manufacturer: item.manufacturer || '',
        model: item.model || '',
        article: item.article || '',
        installationNote: item.installationNote || '',
        ...(item.massKg!=null ? {massKg:item.massKg} : {}),
        ...(item.meterDisplaySide ? {meterDisplaySide:item.meterDisplaySide} : {}),
      };
    }
  );
}
