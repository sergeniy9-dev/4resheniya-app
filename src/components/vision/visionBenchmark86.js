import {
  checkedGeometry,
} from './planGeometry.js';

import {
  measureRooms,
} from './roomGeometry.js';

import {
  validateElectricalProject,
} from './electricalModel.js';

import {
  validateElectricalCircuits,
  validateFloorHeatingElectricalLinks,
} from './electricalCircuitModel.js';

import { validateFloorHeatingZones } from './floorHeating.js';
import { createRoomRegistry, identifyRooms } from './roomIdentity.js';
import { equipmentPorts, validateEquipment } from './equipmentModel.js';
import { validateBaseboards } from './baseboardModel.js';
import { validateWaterProtection } from './waterProtectionModel.js';
import { orthogonalRoutePoints } from './orthogonalRoutes.js';
import { mountDeviceOnWall } from './deviceWallMount.js';

import {
  isServiceRoute,
  validateServiceRoute,
} from './servicesModel.js';

import {
  solveHydraulicBranch,
} from './hydraulicModel.js';

import {
  ceilingChecks,
  newCeiling,
  newCeilingMount,
  validateCeilings,
} from './ceilingSystem.js';

import {
  defaultFinishes,
  defaultReview,
} from './projectWorkflow.js';


export const VISION_BENCHMARK_86_ID =
  'vision-benchmark-86';


export const VISION_BENCHMARK_86_NAME =
  'VISION Benchmark 86 · квартира';


const BENCHMARK_SOURCE =
  'VISION Benchmark 86 · тестовые проектные параметры. Нормативный контроль выполняется отдельным Rule Pack RU.';


function wall(
  id,
  x1,
  z1,
  x2,
  z2,
  thickness = .12
) {
  return {
    id,
    x1,
    z1,
    x2,
    z2,
    thickness,

    material: 'gkl',
    type: 'partition',
  };
}


function opening(
  id,
  wallId,
  type,
  position,
  width,
  height,
  sillHeight
) {
  return {
    id,
    wallId,
    type,
    position,
    width,
    height,
    sillHeight,
  };
}


function createGeometry() {
  return checkedGeometry({
    height: 3,

    walls: [
      wall(
        'b86-out-south',
        0, 0,
        10.9, 0,
        .20
      ),

      wall(
        'b86-out-east',
        10.9, 0,
        10.9, 5.5,
        .20
      ),

      wall(
        'b86-out-diagonal',
        10.9, 5.5,
        9.9, 8,
        .20
      ),

      wall(
        'b86-out-north',
        9.9, 8,
        0, 8,
        .20
      ),

      wall(
        'b86-out-west',
        0, 8,
        0, 0,
        .20
      ),

      wall(
        'b86-main',
        6.4, 0,
        6.4, 8
      ),

      wall(
        'b86-left-row',
        0, 4.5,
        6.4, 4.5
      ),

      wall(
        'b86-bedroom-split',
        3.2, 4.5,
        3.2, 8
      ),

      wall(
        'b86-office-row',
        3.2, 6.2,
        6.4, 6.2
      ),

      wall(
        'b86-wet-row',
        6.4, 3,
        10.9, 3
      ),

      wall(
        'b86-wet-split',
        8.5, 0,
        8.5, 3
      ),
    ],

    openings: [
      opening(
        'b86-win-living',
        'b86-out-south',
        'window',
        1,
        2.2,
        1.4,
        .9
      ),

      opening(
        'b86-win-wet',
        'b86-out-south',
        'window',
        8.65,
        1.3,
        1.4,
        .9
      ),

      opening(
        'b86-win-master',
        'b86-out-north',
        'window',
        .7,
        1.8,
        1.4,
        .9
      ),

      opening(
        'b86-win-bedroom',
        'b86-out-north',
        'window',
        7,
        1.5,
        1.4,
        .9
      ),

      opening(
        'b86-entry',
        'b86-out-west',
        'door',
        6,
        1,
        2.15,
        0
      ),

      opening(
        'b86-door-main-1',
        'b86-main',
        'door',
        3.25,
        .9,
        2.1,
        0
      ),

      opening(
        'b86-door-main-2',
        'b86-main',
        'door',
        5,
        .9,
        2.1,
        0
      ),

      opening(
        'b86-door-bedroom',
        'b86-left-row',
        'door',
        1.2,
        .8,
        2.1,
        0
      ),

      opening(
        'b86-door-corridor',
        'b86-left-row',
        'door',
        4.2,
        .8,
        2.1,
        0
      ),

      opening(
        'b86-door-bedroom-split',
        'b86-bedroom-split',
        'door',
        .7,
        .8,
        2.1,
        0
      ),

      opening(
        'b86-door-office',
        'b86-office-row',
        'door',
        1,
        .8,
        2.1,
        0
      ),

      opening(
        'b86-door-bath',
        'b86-wet-row',
        'door',
        .45,
        .8,
        2.1,
        0
      ),

      opening(
        'b86-door-laundry',
        'b86-wet-row',
        'door',
        2.75,
        .8,
        2.1,
        0
      ),

      opening(
        'b86-door-wet-split',
        'b86-wet-split',
        'door',
        1.05,
        .8,
        2.1,
        0
      ),
    ],
  });
}


function device(
  id,
  type,
  name,
  x,
  y,
  z,
  extra = {}
) {
  return {
    id,
    type,
    name,
    point: [x, y, z],
    rotation: 0,
    ...(
      type === 'socket'
        ? { load: { ratedPowerW: 800, demandFactor: .35 } }
        : type === 'light'
          ? { load: { ratedPowerW: 80, demandFactor: 1 } }
          : {}
    ),
    ...extra,
  };
}


export function createBenchmarkLegacyDevices() { return createDevices(); }

function createDevices() {
  return [
    device(
      'b86-panel-main',
      'panel',
      'Квартирный щит',
      .30,
      1.50,
      .25
    ),

    device(
      'b86-socket-living-1',
      'socket',
      'Розетка · ТВ',
      1.00,
      .30,
      .25
    ),

    device(
      'b86-socket-living-2',
      'socket',
      'Розетка · диван',
      3.20,
      .30,
      .25
    ),

    device(
      'b86-socket-master',
      'socket',
      'Розетка · мастер-спальня',
      9.40,
      .30,
      4.80
    ),

    device(
      'b86-socket-office',
      'socket',
      'Розетка · кабинет',
      4.20,
      .30,
      7.75
    ),

    device(
      'b86-socket-bath',
      'socket',
      'Розетка · санузел',
      7.00,
      1.10,
      2.75
    ),

    device(
      'b86-light-living',
      'light',
      'Свет · кухня-гостиная',
      3.00,
      2.65,
      2.20
    ),

    device(
      'b86-light-master',
      'light',
      'Свет · мастер-спальня',
      8.40,
      2.65,
      5.20
    ),

    device(
      'b86-light-bedroom',
      'light',
      'Свет · спальня',
      1.60,
      2.65,
      6.30
    ),

    device(
      'b86-light-bath',
      'light',
      'Свет · санузел',
      7.45,
      2.50,
      1.50
    ),

    device(
      'b86-switch-living',
      'switch',
      'Выключатель · кухня-гостиная',
      6.25,
      .90,
      3.70,
      {
        targetIds: [
          'b86-light-living',
        ],
        isOn: false,
      }
    ),

    device(
      'b86-switch-master',
      'switch',
      'Выключатель · мастер-спальня',
      6.55,
      .90,
      4.00,
      {
        targetIds: [
          'b86-light-master',
        ],
        isOn: false,
      }
    ),

    device(
      'b86-switch-bedroom',
      'switch',
      'Выключатель · спальня',
      3.05,
      .90,
      4.65,
      {
        targetIds: [
          'b86-light-bedroom',
        ],
        isOn: false,
      }
    ),

    device(
      'b86-switch-bath',
      'switch',
      'Выключатель · санузел',
      6.55,
      .90,
      2.70,
      {
        targetIds: [
          'b86-light-bath',
        ],
        isOn: false,
      }
    ),

    device(
      'b86-thermostat-bath',
      'thermostat',
      'Терморегулятор · санузел',
      6.58,
      1.10,
      2.62
    ),
  ];
}


function samePoint(
  a,
  b
) {
  return a.every(
    (value, index) =>
      Math.abs(
        value -
        b[index]
      ) <
      1e-8
  );
}


function uniquePoints(
  points
) {
  return points.filter(
    (
      point,
      index
    ) =>
      index === 0 ||
      !samePoint(
        point,
        points[
          index -
          1
        ]
      )
  );
}


function electricalRoute(
  devices,
  id,
  sourceId,
  destinationId,
  via = []
) {
  const source =
    devices.find(
      item =>
        item.id ===
        sourceId
    );

  const destination =
    devices.find(
      item =>
        item.id ===
        destinationId
    );

  if (
    !source ||
    !destination
  ) {
    throw Error(
      'Benchmark electrical endpoint is missing.'
    );
  }

  const routingHeight =
    2.60;

  const points =
    uniquePoints([
      [...source.point],

      [
        source.point[0],
        routingHeight,
        source.point[2],
      ],

      ...via.map(
        ([x, z]) => [
          x,
          routingHeight,
          z,
        ]
      ),

      [
        destination.point[0],
        routingHeight,
        destination.point[2],
      ],

      [...destination.point],
    ]);

  return {
    id,
    origin: 'user',
    kind: 'cable',

    name:
      'Линия · ' +
      destination.name,

    sourceId,
    destinationId,
    routingHeight,
    points,

    material:
      'Кабель по проекту · benchmark',

    installation:
      'В монтажной полости',

    protection:
      'Защита и маркировка по проекту · benchmark',

    cableSpec: {
      conductorMaterial: 'copper',
      cores: 3,
      crossSectionMm2:
        destination.type === 'light'
          ? 1.5
          : 2.5,
      reservePercent: 10,
    },

    source:
      source.name,

    destination:
      destination.name,
  };
}


function createElectricalRoutes(
  devices
) {
  return [
    // Socket groups are routed point-to-point. The loads are electrically
    // parallel; this sequence describes the physical cable path only.
    electricalRoute(devices, 'b86-el-panel-living', 'b86-panel-main', 'b86-socket-living-1', [[2.2, .45]]),
    electricalRoute(devices, 'b86-el-living-socket-2', 'b86-socket-living-1', 'b86-socket-living-2'),
    electricalRoute(devices, 'b86-el-panel-bedroom', 'b86-panel-main', 'b86-socket-master', [[1.3, 4.2], [6.0, 5.0]]),
    electricalRoute(devices, 'b86-el-office-socket', 'b86-socket-master', 'b86-socket-office'),
    electricalRoute(devices, 'b86-el-panel-wet', 'b86-panel-main', 'b86-socket-bath', [[6.1, .55]]),

    // The benchmark has no separate junction boxes: each lighting path is
    // explicit from the panel through its switch to the assigned luminaire.
    electricalRoute(devices, 'b86-el-panel-light-living', 'b86-panel-main', 'b86-switch-living', [[2.2, .45]]),
    electricalRoute(devices, 'b86-el-living-light', 'b86-switch-living', 'b86-light-living'),
    electricalRoute(devices, 'b86-el-panel-light-master', 'b86-panel-main', 'b86-switch-master', [[5.8, 4.1]]),
    electricalRoute(devices, 'b86-el-master-light', 'b86-switch-master', 'b86-light-master'),
    electricalRoute(devices, 'b86-el-panel-light-bedroom', 'b86-panel-main', 'b86-switch-bedroom', [[2.8, 4.8]]),
    electricalRoute(devices, 'b86-el-bedroom-light', 'b86-switch-bedroom', 'b86-light-bedroom'),
    electricalRoute(devices, 'b86-el-panel-light-bath', 'b86-panel-main', 'b86-switch-bath', [[6.1, .55]]),
    electricalRoute(devices, 'b86-el-bath-light', 'b86-switch-bath', 'b86-light-bath'),
    electricalRoute(devices, 'b86-el-bath-thermostat', 'b86-panel-main', 'b86-thermostat-bath', [[6.1, .55]]),
  ];
}


function serviceRoute(
  id,
  kind,
  name,
  diameterMm,
  points,
  source,
  destination,
  installation
) {
  return {
    id,
    origin: 'service',
    kind,
    name,

    material:
      'Проектная спецификация · benchmark',

    installation,

    protection:
      'Защита / изоляция по проекту · benchmark',

    covering: installation === 'По потолку' ? 'Подвесной потолок' : installation === 'В стене' ? 'Штукатурка / облицовка стены' : 'Стяжка и чистовое покрытие пола',
    mountingDepthMm: installation === 'По потолку' ? 120 : installation === 'В стене' ? 35 : 70,
    hiddenWorkStatus: 'planned',
    hiddenWorkAct: 'Локальный акт · заполнить перед закрытием',

    source,
    destination,

    diameterMm,

    points:
      points.map(
        point =>
          [...point]
      ),
  };
}


function createServiceRoutes() {
  return [
    serviceRoute(
      'b86-cws-kitchen',
      'pipe-cws',
      'ХВС · кухня',
      20,
      [
        [8.15, .55, 1.45],
        [8.15, .55, .30],
        [4.97, .55, .30],
        [4.97, .55, .13],
      ],
      'Ввод / коллектор',
      'Кухонная мойка',
      'В монтажной полости'
    ),

    serviceRoute(
      'b86-cws-bath',
      'pipe-cws',
      'ХВС · санузел',
      20,
      [
        [8.15, .52, 1.45],
        [8.15, .52, 2.75],
        [6.86, .52, 2.75],
        [6.86, .55, 2.75],
      ],
      'Ввод / коллектор',
      'Санузел',
      'В монтажной полости'
    ),

    serviceRoute(
      'b86-hws-kitchen',
      'pipe-hws',
      'ГВС · кухня',
      20,
      [
        [8.10, .65, 1.55],
        [8.10, .65, .34],
        [5.13, .65, .34],
        [5.13, .55, .13],
      ],
      'Коллектор ГВС',
      'Кухонная мойка',
      'В монтажной полости'
    ),

    serviceRoute(
      'b86-hws-bath',
      'pipe-hws',
      'ГВС · санузел',
      20,
      [
        [8.10, .62, 1.55],
        [8.10, .62, 2.82],
        [6.70, .62, 2.82],
        [6.70, .55, 2.75],
      ],
      'Коллектор ГВС',
      'Санузел',
      'В монтажной полости'
    ),

    serviceRoute(
      'b86-sewer-kitchen',
      'pipe-sewer',
      'Канализация · кухня',
      110,
      [
        [5.05, .42, .13],
        [5.05, .38, .38],
        [8.15, .22, .38],
        [8.15, .20, 1.45],
      ],
      'Кухонная мойка',
      'Канализационный стояк',
      'По полу'
    ),

    serviceRoute(
      'b86-sewer-bath',
      'pipe-sewer',
      'Канализация · санузел',
      110,
      [
        [6.78, .48, 2.75],
        [8.15, .30, 2.75],
        [8.15, .20, 1.45],
      ],
      'Санузел',
      'Канализационный стояк',
      'По полу'
    ),

    serviceRoute(
      'b86-vent-kitchen',
      'vent',
      'Вентиляция · кухня',
      160,
      [
        [5.55, 2.48, 2.25],
        [5.55, 2.48, 3.30],
        [8.70, 2.55, 3.30],
        [8.70, 2.55, 5.15],
        [10.25, 2.62, 5.15],
      ],
      'Кухня',
      'Вентиляционный канал',
      'По потолку'
    ),

    serviceRoute(
      'b86-vent-bath',
      'vent',
      'Вентиляция · санузел',
      125,
      [
        [7.45, 2.42, 1.50],
        [7.45, 2.42, 2.70],
        [8.30, 2.48, 2.70],
        [8.30, 2.48, 4.40],
        [9.60, 2.58, 4.40],
      ],
      'Санузел',
      'Вентиляционный канал',
      'По потолку'
    ),

    serviceRoute(
      'b86-heating',
      'pipe-heating',
      'Отопление · наружный контур',
      16,
      [
        [1.00, .35, .28],
        [4.50, .35, .28],
        [8.80, .35, .28],
        [8.80, .35, 1.20],
        [10.45, .35, 1.20],
      ],
      'Коллектор отопления',
      'Приборы у наружных ограждений',
      'По полу'
    ),

    serviceRoute(
      'b86-data',
      'cable-data',
      'СКС · квартира',
      20,
      [
        [.45, .35, .45],
        [2.40, .35, .45],
        [2.40, .35, 2.80],
        [4.10, .35, 2.80],
        [4.10, .35, 5.00],
        [4.20, .35, 5.00],
        [4.20, .35, 7.55],
      ],
      'Слаботочный щит',
      'Рабочая / мультимедийная точка',
      'В стене'
    ),
  ];
}


function roomName(
  room
) {
  const [x, z] =
    room.label;

  if (
    x < 6.4 &&
    z < 4.5
  ) {
    return 'Кухня-гостиная';
  }

  if (
    x < 3.2 &&
    z >= 4.5
  ) {
    return 'Спальня';
  }

  if (
    x >= 3.2 &&
    x < 6.4 &&
    z < 6.2
  ) {
    return 'Коридор / гардероб';
  }

  if (
    x >= 3.2 &&
    x < 6.4
  ) {
    return 'Кабинет';
  }

  if (
    x >= 6.4 &&
    x < 8.5 &&
    z < 3
  ) {
    return 'Санузел';
  }

  if (
    x >= 8.5 &&
    z < 3
  ) {
    return 'Постирочная / гостевой санузел';
  }

  return 'Мастер-спальня';
}


function roomCeilingType(
  name
) {
  if (
    name === 'Коридор / гардероб' ||
    name ===
      'Постирочная / гостевой санузел'
  ) {
    return 'drywall';
  }

  if (
    name === 'Санузел' ||
    name === 'Кабинет'
  ) {
    return 'hybrid';
  }

  return 'stretch';
}


function mount(
  id,
  kind,
  name,
  x,
  z,
  extra = {}
) {
  return {
    ...newCeilingMount(
      id,
      kind
    ),

    name,
    x,
    z,

    support:
      'Закладная / платформа по тестовому проекту',

    product:
      'VISION Benchmark 86 · тестовый узел',

    loadKg:
      kind === 'chandelier'
        ? 4
        : 1,

    openingMm:
      kind === 'hatch'
        ? 300
        : kind === 'vent'
          ? 125
          : kind === 'light' ||
              kind === 'speaker'
            ? 75
            : 0,

    source:
      BENCHMARK_SOURCE,

    note:
      'Параметры узла заданы для функционального теста приложения.',

    ...extra,
  };
}


function ceilingMounts(
  name,
  room
) {
  const [x, z] =
    room.label;

  if (
    name === 'Кухня-гостиная'
  ) {
    return [
      mount(
        'b86-mount-track',
        'track',
        'Трек · кухня-гостиная',
        x,
        z
      ),

      mount(
        'b86-mount-light-living',
        'light',
        'Светильник · кухня-гостиная',
        3,
        2.2,
        {
          deviceId:
            'b86-light-living',
        }
      ),
    ];
  }

  if (
    name === 'Спальня'
  ) {
    return [
      mount(
        'b86-mount-chandelier',
        'chandelier',
        'Подвес · спальня',
        1.6,
        6.3,
        {
          deviceId:
            'b86-light-bedroom',
        }
      ),
    ];
  }

  if (
    name === 'Коридор / гардероб'
  ) {
    return [
      mount(
        'b86-mount-detector',
        'detector',
        'Датчик · коридор',
        x,
        z
      ),
    ];
  }

  if (
    name === 'Кабинет'
  ) {
    return [
      mount(
        'b86-mount-speaker',
        'speaker',
        'Акустическая точка · кабинет',
        x,
        z
      ),
    ];
  }

  if (
    name === 'Санузел'
  ) {
    return [
      mount(
        'b86-mount-vent',
        'vent',
        'Диффузор · санузел',
        x,
        z,
        {
          routeId:
            'b86-vent-bath',
        }
      ),

      mount(
        'b86-mount-light-bath',
        'light',
        'Светильник · санузел',
        7.45,
        1.5,
        {
          deviceId:
            'b86-light-bath',
        }
      ),
    ];
  }

  if (
    name ===
    'Постирочная / гостевой санузел'
  ) {
    return [
      mount(
        'b86-mount-hatch',
        'hatch',
        'Люк доступа · постирочная',
        x,
        z
      ),
    ];
  }

  return [
    mount(
      'b86-mount-curtain',
      'curtain',
      'Карниз · мастер-спальня',
      x,
      Math.min(
        7.55,
        z + .9
      )
    ),

    mount(
      'b86-mount-light-master',
      'light',
      'Светильник · мастер-спальня',
      8.4,
      5.2,
      {
        deviceId:
          'b86-light-master',
      }
    ),
  ];
}


function ceilingForRoom(
  room,
  index
) {
  const name =
    roomName(
      room
    );

  const type =
    roomCeilingType(
      name
    );

  const base =
    newCeiling(
      'b86-ceiling-' +
        (index + 1),
      type
    );

  const bottom =
    name === 'Санузел'
      ? 2.55
      : name ===
          'Постирочная / гостевой санузел'
        ? 2.58
        : name ===
            'Коридор / гардероб'
          ? 2.62
          : 2.70;

  return {
    ...base,

    name:
      name +
      ' · ' +
      (
        type === 'drywall'
          ? 'ГКЛ'
          : type === 'stretch'
            ? 'натяжной'
            : 'ГКЛ + натяжной'
      ),

    contour:
      room.contour.map(
        (
          point,
          vertexIndex
        ) => ({
          id:
            'b86-r' +
            (index + 1) +
            '-v' +
            (vertexIndex + 1),

          x:
            point.x,

          z:
            point.z,
        })
      ),

    bottom,

    direction:
      index % 2
        ? 'z'
        : 'x',

    frameLevels: 1,
    profileHeightMm: 27,

    mainStepMm: 500,
    crossStepMm: 500,
    hangerStepMm: 900,
    edgeMm: 120,

    maxMainStepMm: 600,
    maxCrossStepMm: 600,
    maxHangerStepMm: 1000,
    maxEdgeMm: 150,

    profile:
      'Профиль потолочной системы · benchmark',

    hanger:
      'Подвес потолочной системы · benchmark',

    anchor:
      'Анкер / крепёж по проекту · benchmark',

    connector:
      'Соединитель по проекту · benchmark',

    base:
      'Базовое перекрытие · benchmark',

    source:
      BENCHMARK_SOURCE,

    nodes:
      'Узлы примыканий и проходок контролируются в модели.',

    maxLayers: 2,
    maxMass: 25,
    extraLoad: 2,

    layers: [
      {
        material:
          'ГКЛ 12,5 мм · benchmark',

        thicknessMm: 12.5,
        mass: 8.5,
        screwStepMm: 200,
      },
    ],

    stretch: {
      ...base.stretch,

      membrane:
        'ПВХ-полотно · benchmark',

      manufacturer:
        'Тестовая спецификация VISION',

      finish:
        'Матовая',

      color:
        'Белая',

      profile:
        'Стеновой профиль · benchmark',

      profileMount:
        'wall',

      base:
        'Подготовленное основание · benchmark',

      source:
        BENCHMARK_SOURCE,

      nodes:
        'Примыкания, углы и проходки · benchmark',

      perimeterFastenerStepMm:
        150,

      maxPerimeterFastenerStepMm:
        200,

      membraneMassKgM2:
        .25,

      maxMembraneMassKgM2:
        .40,
    },

    mounts:
      ceilingMounts(
        name,
        room
      ),
  };
}


function benchmarkFinishes() {
  const result =
    defaultFinishes();

  return {
    ...result,

    floor: {
      material:
        'Чистовое покрытие пола · benchmark',
      thicknessMm: 12,
      color: '#a58b69',
    },

    wall: {
      material:
        'Окраска / плитка по помещениям · benchmark',
      thicknessMm: 10,
      color: '#e8e2d8',
    },

    ceiling: {
      material:
        'По потолочным зонам VISION',
      thicknessMm: 10,
      color: '#f2eee6',
    },

    rates: {
      floor: 2500,
      wall: 1800,
      ceiling: 2200,
      electric: 900,
      cws: 800,
      hws: 800,
      vent: 1500,
      heating: 1000,
      sewer: 1200,
      data: 500,
    },

    wetZones: [
      { id: 'b86-wet-room-1', name: 'Постирочная / гостевой санузел', kind: 'room', roomId: 'room-1', scope: 'all' },
      { id: 'b86-wet-room-2', name: 'Санузел', kind: 'room', roomId: 'room-2', scope: 'all' },
    ],

    tileLayouts: [
      { id: 'b86-tile-floor-1', roomId: 'room-1', name: 'Пол постирочной / гостевого санузла', tileWidthMm: 600, tileHeightMm: 600, areaWidthM: 2.24, areaHeightM: 2.84, originX: 8.56, originZ: 0.1, mode: 'jointed', jointMm: 2, svpPerJoint: 4, wastePercent: 10, miter45: false },
      { id: 'b86-tile-floor-2', roomId: 'room-2', name: 'Пол санузла', tileWidthMm: 600, tileHeightMm: 600, areaWidthM: 1.98, areaHeightM: 2.84, originX: 6.46, originZ: 0.1, mode: 'jointed', jointMm: 2, svpPerJoint: 4, wastePercent: 12, miter45: false },
    ],

    showerZones: [
      { id: 'b86-shower-1', roomId: 'room-2', widthM: 0.9, depthM: 1.2, drainWidthMm: 700, drainDepthMm: 70, stepHeightMm: 80, slopePercent: 2 },
    ],
  };
}


function benchmarkElectricalCircuits(project) {
  const definitions = [
    ['b86-circuit-living', 'Розетки · кухня-гостиная', 'b86-el-panel-living', 'L1', 1, 'rcbo', 16, 'C', 30, 2],
    ['b86-circuit-bedrooms', 'Розетки · спальни и кабинет', 'b86-el-panel-bedroom', 'L2', 3, 'rcbo', 16, 'C', 30, 2],
    ['b86-circuit-wet-socket', 'Розетка · санузел', 'b86-el-panel-wet', 'L3', 5, 'rcbo', 16, 'C', 30, 2],
    ['b86-circuit-light-living', 'Свет · кухня-гостиная', 'b86-el-panel-light-living', 'L1', 7, 'breaker', 10, 'C', null, 1],
    ['b86-circuit-light-master', 'Свет · мастер-спальня', 'b86-el-panel-light-master', 'L2', 8, 'breaker', 10, 'C', null, 1],
    ['b86-circuit-light-bedroom', 'Свет · спальня', 'b86-el-panel-light-bedroom', 'L3', 9, 'breaker', 10, 'C', null, 1],
    ['b86-circuit-light-bath', 'Свет · санузел', 'b86-el-panel-light-bath', 'L3', 10, 'rcbo', 10, 'C', 30, 2],
    ['b86-circuit-wet', 'Тёплый пол · санузел', 'b86-el-bath-thermostat', 'L3', 12, 'rcbo', 16, 'C', 30, 2],
  ];
  return validateElectricalCircuits(definitions.map(([id, name, rootRouteId, phase, panelPosition, type, ratedCurrentA, characteristic, residualCurrentMa, modules]) => ({
    id, name, panelId: 'b86-panel-main', rootRouteId, phase, voltageV: 230, panelPosition, modules,
    protection: { type, ratedCurrentA, characteristic, residualCurrentMa, poles: 1 },
  })), project);
}


function benchmarkRoomRegistry(
  geometry
) {
  return createRoomRegistry(
    geometry
  ).map(
    identity => ({
      ...identity,
      name:
        roomName({
          label:
            identity.anchor,
        }),
    })
  );
}


function benchmarkEquipment(
  project
) {
  const rooms =
    identifyRooms(
      project.geometry,
      project.roomRegistry
    ).rooms;

  const roomFor =
    name => {
      const room =
        rooms.find(
          candidate =>
            roomName(
              candidate
            ) ===
            name
        );

      if (!room) {
        throw Error(
          'VISION Benchmark 86: помещение для оборудования не найдено: ' +
          name
        );
      }

      return room;
    };

  const kitchen =
    roomFor(
      'Кухня-гостиная'
    );

  const bath =
    roomFor(
      'Санузел'
    );

  const laundry =
    roomFor(
      'Постирочная / гостевой санузел'
    );

  const bedroom = roomFor('Спальня');
  const master = roomFor('Мастер-спальня');

  return validateEquipment(
    [
      {
        id:
          'b86-eq-kitchen-run',

        type:
          'kitchen-run',

        name:
          'Кухонный ряд · benchmark',

        roomId:
          kitchen.id,

        position:
          [4.50, 1.35, .30],

        rotation:
          0,
      },

      {
        id:
          'b86-eq-bar',

        type:
          'bar-counter',

        name:
          'Бар / остров · кухня-гостиная',

        roomId:
          kitchen.id,

        position:
          [3.15, 0, 2.65],

        rotation:
          0,
      },

      {
        id:
          'b86-eq-kitchen-sink',

        type:
          'sink',

        name:
          'Мойка · кухня',

        roomId:
          kitchen.id,

        position:
          [5.05, 0, .42],

        rotation:
          0,
      },

      {
        id:
          'b86-eq-dishwasher',

        type:
          'dishwasher',

        name:
          'Посудомоечная машина · кухня',

        roomId:
          kitchen.id,

        position:
          [5.78, 0, .42],

        rotation:
          0,
      },

      {
        id:
          'b86-eq-washer-1',

        type:
          'washing-machine',

        name:
          'Стиральная машина №1 · постирочная',

        roomId:
          laundry.id,

        position:
          [10.46, 0, .82],

        rotation:
          -90,
      },

      {
        id:
          'b86-eq-washer-2',

        type:
          'washing-machine',

        name:
          'Стиральная машина №2 · постирочная',

        roomId:
          laundry.id,

        position:
          [10.46, 0, 1.44],

        rotation:
          -90,
      },

      {
        id:
          'b86-eq-bathtub',

        type:
          'bathtub',

        name:
          'Ванна · санузел',

        roomId:
          bath.id,

        position:
          [7.45, 0, .52],

        rotation:
          0,
      },

      {
        id:
          'b86-eq-basin',

        type:
          'basin',

        name:
          'Умывальник · санузел',

        roomId:
          bath.id,

        position:
          [6.78, 0, 2.52],

        rotation:
          180,
      },

      {
        id:
          'b86-eq-toilet',

        type:
          'toilet',

        name:
          'Унитаз · санузел',

        roomId:
          bath.id,

        position:
          [7.72, 0, 2.52],

        rotation:
          180,
      },
      { id: 'b86-eq-radiator-wall', type: 'radiator-wall', name: 'Радиатор настенный · кухня-гостиная', roomId: kitchen.id, position: [1.55, .12, .34], rotation: 0 },
      { id: 'b86-eq-radiator-floor', type: 'radiator-floor', name: 'Радиатор напольный · спальня', roomId: bedroom.id, position: [1.55, 0, 7.62], rotation: 180 },
      { id: 'b86-eq-convector-trench', type: 'convector-trench', name: 'Конвектор внутрипольный · мастер-спальня', roomId: master.id, position: [8.3, 0, 7.56], rotation: 180 },
      { id: 'b86-eq-water-manifold', type: 'water-manifold', name: 'Коллекторный шкаф ХВС/ГВС · квартирный', roomId: laundry.id, position: [10.62, .72, 2.40], rotation: 270 },
      { id: 'b86-eq-valve-cws', type: 'shutoff-cws', name: 'Автоматический кран · ХВС', roomId: laundry.id, position: [10.62, .30, 2.20], rotation: 270 },
      { id: 'b86-eq-valve-hws', type: 'shutoff-hws', name: 'Автоматический кран · ГВС', roomId: laundry.id, position: [10.62, .30, 2.65], rotation: 270 },
      { id: 'b86-eq-leak-controller', type: 'leak-controller', name: 'Контроллер защиты от протечек', roomId: laundry.id, position: [10.22, 1.25, 2.72], rotation: 180 },
      { id: 'b86-eq-leak-kitchen', type: 'leak-sensor', name: 'Датчик протечки · под мойкой', roomId: kitchen.id, position: [5.05, 0, .78], rotation: 0 },
      { id: 'b86-eq-leak-bath', type: 'leak-sensor', name: 'Датчик протечки · санузел', roomId: bath.id, position: [7.15, 0, 1.72], rotation: 0 },
      { id: 'b86-eq-leak-laundry', type: 'leak-sensor', name: 'Датчик протечки · постирочная', roomId: laundry.id, position: [9.68, 0, 1.78], rotation: 0 },
    ],

    project
  );
}


function benchmarkBaseboards(
  project
) {
  const rooms =
    identifyRooms(
      project.geometry,
      project.roomRegistry
    ).rooms;

  const profileFor =
    name => {
      if (
        name ===
          'Санузел'
      ) {
        return {
          type:
            'tile',

          material:
            'Керамогранит · benchmark',

          installation:
            'После облицовки пола и стен',

          profile: {
            heightMm:
              100,

            thicknessMm:
              10,

            recessMm:
              0,

            shadowGapMm:
              0,
          },

          features: {
            led:
              false,

            cableChannel:
              false,

            inspectable:
              false,
          },
        };
      }

      if (
        name ===
          'Постирочная / гостевой санузел'
      ) {
        return {
          type:
            'recessed-aluminum',

          material:
            'Алюминиевый профиль · benchmark',

          installation:
            'Профиль закладывается до чистовой отделки',

          profile: {
            heightMm:
              60,

            thicknessMm:
              12,

            recessMm:
              12,

            shadowGapMm:
              0,
          },

          features: {
            led:
              false,

            cableChannel:
              true,

            inspectable:
              true,
          },
        };
      }

      if (
        name ===
          'Коридор / гардероб'
      ) {
        return {
          type:
            'shadow',

          material:
            'Алюминиевый теневой профиль · benchmark',

          installation:
            'Профиль до финишной отделки стены',

          profile: {
            heightMm:
              45,

            thicknessMm:
              12,

            recessMm:
              10,

            shadowGapMm:
              10,
          },

          features: {
            led:
              false,

            cableChannel:
              false,

            inspectable:
              false,
          },
        };
      }

      if (
        name ===
          'Кухня-гостиная'
      ) {
        return {
          type:
            'overlay',

          material:
            'МДФ · benchmark',

          installation:
            'После чистового пола и стен',

          profile: {
            heightMm:
              80,

            thicknessMm:
              15,

            recessMm:
              0,

            shadowGapMm:
              0,
          },

          features: {
            led:
              false,

            cableChannel:
              false,

            inspectable:
              false,
          },
        };
      }

      return {
        type:
          'flush',

        material:
          'Профиль скрытого плинтуса · benchmark',

        installation:
          'Закладной профиль до финишной отделки стены',

        profile: {
          heightMm:
            70,

          thicknessMm:
            12,

          recessMm:
            12,

          shadowGapMm:
            0,
        },

        features: {
          led:
            false,

          cableChannel:
            false,

          inspectable:
            false,
        },
      };
    };

  return validateBaseboards(
    rooms.map(
      (
        room,
        index
      ) => {
        const name =
          roomName(
            room
          );

        const spec =
          profileFor(
            name
          );

        return {
          id:
            'b86-baseboard-' +
            (
              index +
              1
            ),

          roomId:
            room.id,

          name:
            'Плинтус · ' +
            name,

          ...spec,
        };
      }
    ),

    project
  );
}


function benchmarkFloorModel(project) {
  const identified = identifyRooms(project.geometry, project.roomRegistry).rooms;
  const finishes = identified.map(room => {
    const name = roomName(room);
    const wet = name === 'Санузел' || name === 'Постирочная / гостевой санузел';
    return {
      surfaceId: `floor:${room.id}`,
      covering: wet ? 'tile' : name === 'Коридор / гардероб' ? 'concrete' : 'board',
      wet,
      ...(wet ? { tile: { widthMm: 600, heightMm: 600, jointMm: 2 } } : {}),
    };
  });
  const bath = identified.find(room => roomName(room) === 'Санузел');
  if (!bath) throw Error('VISION Benchmark 86: помещение санузла не найдено.');
  const zones = validateFloorHeatingZones([{
    id: 'b86-floor-heating-bath', roomId: bath.id, surfaceId: `floor:${bath.id}`,
    name: 'Электрический мат · санузел', type: 'mat',
    settings: { stepMm: 100, setbackMm: 120, depthMm: 8 },
    power: { basis: 'declared', valueW: 900 },
    controllerDeviceId: 'b86-thermostat-bath',
  }]);
  return { surfaceFinishes: finishes, floorHeatingZones: zones };
}


export function createVisionBenchmark86() {
  const geometry =
    createGeometry();

  const measured =
    measureRooms(
      geometry
    );

  if (
    measured.reason ||
    measured.rooms.length !== 7
  ) {
    throw Error(
      'VISION Benchmark 86: ожидалось 7 помещений, получено ' +
      measured.rooms.length +
      '. ' +
      (
        measured.reason ||
        ''
      )
    );
  }


  const devices =
    createDevices().map(item => mountDeviceOnWall(item, geometry));

  const electricalRoutes =
    createElectricalRoutes(
      devices
    );

  const serviceRoutes =
    createServiceRoutes();


  for (
    const route of
      serviceRoutes
  ) {
    validateServiceRoute(
      route,
      geometry.height
    );
  }


  const ceilings =
    validateCeilings(
      measured.rooms.map(
        ceilingForRoom
      )
    );


  const review =
    defaultReview().map(
      item => ({
        ...item,

        note:
          'VISION Benchmark 86 · пройти эту проверку при комплексном тесте.',
      })
    );


  const project = {
    name:
      VISION_BENCHMARK_86_NAME,

    geometry,

    roomRegistry:
      benchmarkRoomRegistry(
        geometry
      ),

    devices,

    routes: [
      ...electricalRoutes,
      ...serviceRoutes,
    ].map(route => ({
      covering: route.installation === 'По потолку' ? 'Подвесной потолок' : route.installation?.includes('стен') ? 'Штукатурка / облицовка стены' : 'Стяжка и чистовое покрытие пола',
      mountingDepthMm: route.installation === 'По потолку' ? 120 : route.installation?.includes('стен') ? 35 : 70,
      hiddenWorkStatus: 'planned',
      hiddenWorkAct: 'Локальный акт · заполнить перед закрытием',
      ...route,
      points: orthogonalRoutePoints(route.points),
    })),

    ceilings,

    finishes:
      benchmarkFinishes(),

    review,
  };

  Object.assign(project, benchmarkFloorModel(project));
  project.equipment = benchmarkEquipment(project);
  project.waterProtection = validateWaterProtection({
    controllerId: 'b86-eq-leak-controller',
    valveIds: ['b86-eq-valve-cws', 'b86-eq-valve-hws'],
    sensorIds: ['b86-eq-leak-kitchen', 'b86-eq-leak-bath', 'b86-eq-leak-laundry'],
    state: 'armed', autoClose: true, lastEvent: '',
  }, project);
  const heatingManifold = [.72, .20, .55];
  for (const item of project.equipment.filter(candidate => ['radiator-wall', 'radiator-floor', 'convector-trench'].includes(candidate.type))) {
    const [supply, back] = equipmentPorts(item);
    const common = {
      origin: 'service', kind: 'pipe-heating', diameterMm: 16,
      material: 'Труба отопления · проектная спецификация benchmark',
      installation: item.type === 'convector-trench' ? 'В конструкции пола' : 'В стяжке пола',
      covering: item.type === 'convector-trench' ? 'Ревизионная решётка внутрипольного конвектора' : 'Стяжка и чистовое покрытие пола',
      mountingDepthMm: item.type === 'convector-trench' ? 130 : 70,
      hiddenWorkStatus: 'planned', hiddenWorkAct: 'Локальный акт · заполнить до закрытия контура',
      protection: 'Теплоизоляция и гильзы в местах прохода · по проекту',
    };
    project.routes.push({ ...common, id: item.id + '-supply', name: 'Подача · ' + item.name, source: 'Коллектор отопления', destination: item.name + ' / подача', points: orthogonalRoutePoints([heatingManifold, [supply.point[0], .20, heatingManifold[2]], [supply.point[0], .20, supply.point[2]], supply.point]) });
    project.routes.push({ ...common, id: item.id + '-return', name: 'Обратка · ' + item.name, source: item.name + ' / обратка', destination: 'Коллектор отопления', points: orthogonalRoutePoints([back.point, [back.point[0], .20, back.point[2]], [back.point[0], .20, heatingManifold[2] + .10], [heatingManifold[0] + .10, .20, heatingManifold[2] + .10]]) });
  }
  const equipmentById = id => project.equipment.find(item => item.id === id);
  const portPoint = (id, portId) => equipmentPorts(equipmentById(id)).find(port => port.id === portId).point;
  const protectedRoute = (id, kind, name, points, source, destination, diameterMm = 20) => ({
    id, origin: 'service', kind, name, source, destination, diameterMm,
    material: kind === 'cable-data' ? 'Шина управления защитой от протечек · benchmark' : 'Труба водоснабжения · benchmark',
    installation: kind === 'cable-data' ? 'В стеновой полости' : 'В технической шахте',
    covering: kind === 'cable-data' ? 'Облицовка стены' : 'Ревизионный коллекторный шкаф',
    mountingDepthMm: kind === 'cable-data' ? 35 : 120,
    hiddenWorkStatus: 'planned', hiddenWorkAct: 'Локальный акт · узел защиты от протечек',
    protection: kind === 'cable-data' ? 'Слаботочная шина / маркировка по проекту' : 'Разъёмные соединения доступны через ревизию',
    points: orthogonalRoutePoints(points),
  });
  project.routes.push(
    protectedRoute('b86-cws-inlet-valve', 'pipe-cws', 'ХВС · ввод → автоматический кран', [[10.62, .10, 2.04], portPoint('b86-eq-valve-cws', 'in')], 'Квартирный ввод ХВС', 'Автоматический кран ХВС'),
    protectedRoute('b86-hws-inlet-valve', 'pipe-hws', 'ГВС · ввод → автоматический кран', [[10.62, .10, 2.49], portPoint('b86-eq-valve-hws', 'in')], 'Квартирный ввод ГВС', 'Автоматический кран ГВС'),
    protectedRoute('b86-cws-valve-manifold', 'pipe-cws', 'ХВС · автоматический кран → коллектор', [portPoint('b86-eq-valve-cws', 'out'), portPoint('b86-eq-water-manifold', 'cws-in')], 'Автоматический кран ХВС', 'Коллектор ХВС'),
    protectedRoute('b86-hws-valve-manifold', 'pipe-hws', 'ГВС · автоматический кран → коллектор', [portPoint('b86-eq-valve-hws', 'out'), portPoint('b86-eq-water-manifold', 'hws-in')], 'Автоматический кран ГВС', 'Коллектор ГВС'),
  );
  const waterBranches = [
    ['b86-cws-kitchen', 'pipe-cws', 'cws-1', 'b86-eq-kitchen-sink', 'cws', 'ХВС 1 · кухонная мойка'],
    ['b86-cws-bath', 'pipe-cws', 'cws-2', 'b86-eq-basin', 'cws', 'ХВС 2 · умывальник'],
    ['b86-cws-dishwasher', 'pipe-cws', 'cws-3', 'b86-eq-dishwasher', 'cws', 'ХВС 3 · посудомоечная машина'],
    ['b86-cws-washer-1', 'pipe-cws', 'cws-4', 'b86-eq-washer-1', 'cws', 'ХВС 4 · стиральная машина №1'],
    ['b86-cws-washer-2', 'pipe-cws', 'cws-5', 'b86-eq-washer-2', 'cws', 'ХВС 5 · стиральная машина №2'],
    ['b86-cws-toilet', 'pipe-cws', 'cws-6', 'b86-eq-toilet', 'cws', 'ХВС 6 · унитаз'],
    ['b86-cws-bathtub', 'pipe-cws', 'cws-7', 'b86-eq-bathtub', 'cws', 'ХВС 7 · ванна'],
    ['b86-hws-kitchen', 'pipe-hws', 'hws-1', 'b86-eq-kitchen-sink', 'hws', 'ГВС 1 · кухонная мойка'],
    ['b86-hws-bath', 'pipe-hws', 'hws-2', 'b86-eq-basin', 'hws', 'ГВС 2 · умывальник'],
    ['b86-hws-bathtub', 'pipe-hws', 'hws-3', 'b86-eq-bathtub', 'hws', 'ГВС 3 · ванна'],
  ];
  for (const [id, kind, manifoldPort, destinationId, destinationPort, name] of waterBranches) {
    const start = portPoint('b86-eq-water-manifold', manifoldPort);
    const end = portPoint(destinationId, destinationPort);
    const points = orthogonalRoutePoints([start, [start[0], .18, start[2]], [end[0], .18, start[2]], [end[0], .18, end[2]], end]);
    const existing = project.routes.find(route => route.id === id);
    if (existing) Object.assign(existing, { name, source: 'Коллектор ' + kind.replace('pipe-', '').toUpperCase() + ' / ' + manifoldPort.toUpperCase(), destination: equipmentById(destinationId).name, diameterMm: 16, installation: 'В стяжке пола', covering: 'Стяжка и чистовое покрытие пола', mountingDepthMm: 70, points });
    else project.routes.push(protectedRoute(id, kind, name, points, 'Коллектор / ' + manifoldPort.toUpperCase(), equipmentById(destinationId).name, 16));
  }
  const controllerData = portPoint('b86-eq-leak-controller', 'data');
  for (const sensorId of project.waterProtection.sensorIds) {
    const sensor = equipmentById(sensorId);
    const sensorPort = portPoint(sensorId, 'data');
    project.routes.push(protectedRoute('b86-data-' + sensorId, 'cable-data', 'Контроль протечки · ' + sensor.name, [controllerData, [controllerData[0], .12, controllerData[2]], [sensorPort[0], .12, controllerData[2]], [sensorPort[0], .12, sensorPort[2]], sensorPort], 'Контроллер защиты', sensor.name, 16));
  }
  project.baseboards = benchmarkBaseboards(project);
  project.electricalCircuits = benchmarkElectricalCircuits(project);


  validateElectricalProject(
    project
  );

  validateFloorHeatingElectricalLinks(project);


  for (
    const route of
      project.routes.filter(
        isServiceRoute
      )
  ) {
    validateServiceRoute(
      route,
      geometry.height
    );
  }


  return project;
}


export function benchmark86GeometryIssues() {
  const project =
    createVisionBenchmark86();

  const rooms =
    measureRooms(
      project.geometry
    );

  return project.ceilings.flatMap(
    ceiling =>
      ceilingChecks(
        ceiling,
        project,
        rooms
      )
        .filter(
          issue =>
            issue.includes(
              'Зона не размещена'
            ) ||
            issue.includes(
              'Зона пересекает стену'
            ) ||
            issue.includes(
              'Зона перекрывается'
            )
        )
        .map(
          issue => ({
            ceilingId:
              ceiling.id,

            ceilingName:
              ceiling.name,

            issue,
          })
        )
  );
}

const BENCHMARK_86_HYDRAULIC_CASES = [
  {
    routeId:
      'b86-cws-kitchen',

    roughnessMm:
      .01,

    valveKvM3h:
      .8,

    terminalKvM3h:
      .45,
  },

  {
    routeId:
      'b86-cws-bath',

    roughnessMm:
      .01,

    valveKvM3h:
      .8,

    terminalKvM3h:
      .5,
  },

  {
    routeId:
      'b86-hws-kitchen',

    roughnessMm:
      .01,

    valveKvM3h:
      .8,

    terminalKvM3h:
      .45,
  },

  {
    routeId:
      'b86-hws-bath',

    roughnessMm:
      .01,

    valveKvM3h:
      .8,

    terminalKvM3h:
      .5,
  },
];


/*
 * Hydraulic test fixture for Benchmark 86.
 *
 * Input values below are deliberately test /
 * project values, not normative requirements.
 *
 * A future project model will replace these
 * fixture inputs with collector, valve and
 * consumer objects stored in the workspace.
 */
export function benchmark86HydraulicDemo({
  supplyPressureBar = 3,
  valveOpeningByRoute = {},
} = {}) {
  const project =
    createVisionBenchmark86();

  return BENCHMARK_86_HYDRAULIC_CASES.map(
    item => {
      const route =
        project.routes.find(
          candidate =>
            candidate.id ===
            item.routeId
        );

      if (!route) {
        throw Error(
          'Benchmark hydraulic route not found: ' +
          item.routeId
        );
      }

      const valveOpening =
        Object.hasOwn(
          valveOpeningByRoute,
          route.id
        )
          ? Number(
              valveOpeningByRoute[
                route.id
              ]
            )
          : 1;

      const state =
        solveHydraulicBranch(
          route,
          {
            supplyPressureBar,

            outletPressureBar:
              0,

            valveOpening,

            roughnessMm:
              item.roughnessMm,

            valveKvM3h:
              item.valveKvM3h,

            terminalKvM3h:
              item.terminalKvM3h,

            minorLossK:
              0,
          }
        );

      return {
        routeId:
          route.id,

        name:
          route.name,

        kind:
          route.kind,

        testInputs: {
          supplyPressureBar,

          valveOpening,

          roughnessMm:
            item.roughnessMm,

          valveKvM3h:
            item.valveKvM3h,

          terminalKvM3h:
            item.terminalKvM3h,
        },

        state,
      };
    }
  );
}
