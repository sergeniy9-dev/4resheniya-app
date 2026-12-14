import {
  circuitFor,
  connectionIssues,
} from './electricalModel.js';

export const PROTECTION_TYPES = {
  unset:
    'Защита не задана',

  breaker:
    'Автоматический выключатель',

  rcbo:
    'Дифференциальный автомат',

  rcdBreaker:
    'УЗО + автоматический выключатель',
};

const object = value =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value);

const text = (
  value,
  max = 160
) =>
  typeof value === 'string' &&
  value.length <= max;

const id = (
  value,
  max = 160
) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= max;

const optionalNumber = (
  value,
  min,
  max
) =>
  value === null ||
  (
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );

const PHASES = new Set(['L1', 'L2', 'L3', 'three']);

export function emptyProtection() {
  return {
    type: 'unset',
    ratedCurrentA: null,
    characteristic: '',
    residualCurrentMa: null,
    poles: null,
  };
}

export function validateProtection(
  value
) {
  if (!object(value)) {
    throw new Error(
      'Некорректные параметры защитного аппарата.'
    );
  }

  if (
    !Object.hasOwn(
      PROTECTION_TYPES,
      value.type
    )
  ) {
    throw new Error(
      'Неизвестный тип защитного аппарата.'
    );
  }

  const ratedCurrentA =
    value.ratedCurrentA ??
    null;

  const residualCurrentMa =
    value.residualCurrentMa ??
    null;

  const poles =
    value.poles ??
    null;

  const characteristic =
    value.characteristic ??
    '';

  if (
    !optionalNumber(
      ratedCurrentA,
      1,
      250
    )
  ) {
    throw new Error(
      'Проверьте номинальный ток защитного аппарата.'
    );
  }

  if (
    !optionalNumber(
      residualCurrentMa,
      1,
      1000
    )
  ) {
    throw new Error(
      'Проверьте дифференциальный ток защиты.'
    );
  }

  if (
    poles !== null &&
    (
      !Number.isInteger(
        poles
      ) ||
      poles < 1 ||
      poles > 4
    )
  ) {
    throw new Error(
      'Проверьте число полюсов защитного аппарата.'
    );
  }

  if (
    !text(
      characteristic,
      16
    )
  ) {
    throw new Error(
      'Некорректная характеристика защитного аппарата.'
    );
  }

  return {
    type:
      value.type,

    ratedCurrentA,

    characteristic,

    residualCurrentMa,

    poles,
  };
}

export function validateElectricalCircuit(
  value,
  project
) {
  if (value?.breakerOpen !== undefined && typeof value.breakerOpen !== 'boolean') {
    throw new Error('Некорректное состояние автомата группы.');
  }
  if (
    !object(value) ||
    !id(value.id) ||
    !text(value.name) ||
    !id(
      value.panelId,
      120
    ) ||
    !id(
      value.rootRouteId,
      120
    )
  ) {
    throw new Error(
      'Некорректная электрическая группа.'
    );
  }

  const panel =
    (
      project.devices ||
      []
    ).find(
      device =>
        device.id ===
          value.panelId
    );

  if (
    !panel ||
    panel.type !==
      'panel'
  ) {
    throw new Error(
      'Электрическая группа должна быть связана с существующим щитом.'
    );
  }

  const route =
    (
      project.routes ||
      []
    ).find(
      item =>
        item.id ===
          value.rootRouteId
    );

  if (
    !route ||
    route.origin !==
      'user' ||
    route.kind !==
      'cable'
  ) {
    throw new Error(
      'Корневая линия электрической группы не найдена.'
    );
  }

  if (
    route.sourceId !==
      panel.id
  ) {
    throw new Error(
      'Корневая линия группы должна выходить непосредственно из назначенного щита.'
    );
  }

  const root =
    circuitFor(
      route,
      project
    );

  if (
    !root ||
    root.id !==
      route.id
  ) {
    throw new Error(
      'У электрической группы некорректная питающая цепь.'
    );
  }

  return {
    id:
      value.id,

    name:
      value.name,

    panelId:
      value.panelId,

    rootRouteId:
      value.rootRouteId,

    protection:
      validateProtection(
        value.protection ||
          emptyProtection()
      ),

    phase: PHASES.has(value.phase) ? value.phase : 'L1',
    voltageV: optionalNumber(value.voltageV ?? 230, 100, 1000) ? (value.voltageV ?? 230) : 230,
    panelPosition: Number.isInteger(value.panelPosition) && value.panelPosition > 0 && value.panelPosition <= 1000 ? value.panelPosition : null,
    modules: Number.isInteger(value.modules) && value.modules > 0 && value.modules <= 12 ? value.modules : 1,
    ...(value.breakerOpen !== undefined ? { breakerOpen: value.breakerOpen } : {}),
  };
}

export function validateElectricalCircuits(
  value,
  project
) {
  if (
    !Array.isArray(value) ||
    value.length > 200
  ) {
    throw new Error(
      'Некорректный список электрических групп.'
    );
  }

  const ids =
    new Set();

  const roots =
    new Set();

  return value.map(
    circuit => {
      const normalized =
        validateElectricalCircuit(
          circuit,
          project
        );

      if (
        ids.has(
          normalized.id
        )
      ) {
        throw new Error(
          'Идентификаторы электрических групп должны быть уникальны.'
        );
      }

      if (
        roots.has(
          normalized.rootRouteId
        )
      ) {
        throw new Error(
          'Одна корневая линия не может одновременно принадлежать нескольким электрическим группам.'
        );
      }

      ids.add(
        normalized.id
      );

      roots.add(
        normalized.rootRouteId
      );

      return normalized;
    }
  );
}

export function migrateLegacyElectricalCircuits(
  project
) {
  const devices =
    project.devices ||
    [];

  const roots =
    (
      project.routes ||
      []
    ).filter(
      route =>
        route.origin ===
          'user' &&
        route.kind ===
          'cable' &&
        devices.some(
          device =>
            device.id ===
              route.sourceId &&
            device.type ===
              'panel'
        )
    );

  return validateElectricalCircuits(
    roots.map(
      (
        route,
        index
      ) => ({
        id:
          'circuit-' +
          route.id,

        name:
          route.name?.trim() ||
          (
            'Группа ' +
            (index + 1)
          ),

        panelId:
          route.sourceId,

        rootRouteId:
          route.id,

        protection:
          emptyProtection(),
      })
    ),

    project
  );
}

export function createElectricalCircuit(
  project,
  {
    id: circuitId,
    rootRouteId,
    name,
  }
) {
  const route =
    project.routes.find(
      item =>
        item.id ===
        rootRouteId
    );

  if (
    !route ||
    route.origin !==
      'user' ||
    route.kind !==
      'cable'
  ) {
    throw new Error(
      'Выберите питающую кабельную линию.'
    );
  }

  const panel =
    project.devices.find(
      device =>
        device.id ===
          route.sourceId &&
        device.type ===
          'panel'
    );

  if (!panel) {
    throw new Error(
      'Группа должна начинаться непосредственно от щита.'
    );
  }

  const next = {
    id:
      circuitId,

    name:
      name ||
      route.name ||
      'Электрическая группа',

    panelId:
      panel.id,

    rootRouteId:
      route.id,

    protection:
      emptyProtection(),
    phase: 'L1',
    voltageV: 230,
    panelPosition: null,
    modules: 1,
  };

  return {
    ...project,

    electricalCircuits:
      validateElectricalCircuits(
        [
          ...(
            project
              .electricalCircuits ||
            []
          ),

          next,
        ],

        project
      ),
  };
}

export function editElectricalCircuit(
  project,
  circuitId,
  patch
) {
  const current =
    (
      project
        .electricalCircuits ||
      []
    ).find(
      item =>
        item.id ===
          circuitId
    );

  if (!current) {
    throw new Error(
      'Электрическая группа не найдена.'
    );
  }

  const next = {
    ...current,
    ...patch,

    protection:
      patch.protection
        ? {
            ...current
              .protection,

            ...patch
              .protection,
          }
        : current
            .protection,
  };

  return {
    ...project,

    electricalCircuits:
      validateElectricalCircuits(
        project
          .electricalCircuits
          .map(
            item =>
              item.id ===
                circuitId
                ? next
                : item
          ),

        project
      ),
  };
}

export function removeElectricalCircuit(
  project,
  circuitId
) {
  return {
    ...project,

    electricalCircuits:
      (
        project
          .electricalCircuits ||
        []
      ).filter(
        item =>
          item.id !==
          circuitId
      ),
  };
}

export function electricalCircuitForRoute(
  project,
  route
) {
  if (!route) {
    return null;
  }

  const root =
    circuitFor(
      route,
      project
    );

  if (!root) {
    return null;
  }

  return (
    project
      .electricalCircuits ||
    []
  ).find(
    circuit =>
      circuit.rootRouteId ===
      root.id
  ) || null;
}

export function electricalCircuitForDevice(
  project,
  deviceId
) {
  const incoming =
    (
      project.routes ||
      []
    ).find(
      route =>
        route.origin ===
          'user' &&
        route.kind ===
          'cable' &&
        route.destinationId ===
          deviceId
    );

  return incoming
    ? electricalCircuitForRoute(
        project,
        incoming
      )
    : null;
}

export function electricalCircuitMembers(
  project,
  circuit
) {
  const routes =
    (
      project.routes ||
      []
    ).filter(
      route => {
        if (
          route.origin !==
            'user' ||
          route.kind !==
            'cable'
        ) {
          return false;
        }

        return (
          circuitFor(
            route,
            project
          )?.id ===
          circuit.rootRouteId
        );
      }
    );

  const deviceIds =
    new Set(
      routes.map(
        route =>
          route.destinationId
      )
    );

  const devices =
    (
      project.devices ||
      []
    ).filter(
      device =>
        deviceIds.has(
          device.id
        )
    );

  const floorHeatingZones =
    (
      project
        .floorHeatingZones ||
      []
    ).filter(
      zone =>
        zone.controllerDeviceId &&
        deviceIds.has(
          zone.controllerDeviceId
        )
    );

  const knownPowerW =
    devices.reduce((sum, device) => sum + (Number.isFinite(device.load?.ratedPowerW) ? device.load.ratedPowerW : 0), 0) + floorHeatingZones.reduce(
      (
        sum,
        zone
      ) =>
        sum +
        (
          Number.isFinite(
            zone.power?.valueW
          )
            ? zone.power?.valueW
            : 0
        ),
      0
    );

  const unresolvedPowerCount =
    devices.filter(device => ['socket', 'light'].includes(device.type) && !Number.isFinite(device.load?.ratedPowerW)).length + floorHeatingZones.filter(
      zone =>
        !Number.isFinite(
          zone.power?.valueW
        )
    ).length;

  const demandPowerW = devices.reduce((sum, device) => sum + (Number.isFinite(device.load?.ratedPowerW)
    ? device.load.ratedPowerW * (Number.isFinite(device.load.demandFactor) ? device.load.demandFactor : 1) : 0), 0) +
    floorHeatingZones.reduce((sum, zone) => sum + (Number.isFinite(zone.power?.valueW) ? zone.power.valueW : 0), 0);

  const voltageV = circuit.voltageV || 230;
  const designCurrentA = demandPowerW / (circuit.phase === 'three' ? Math.sqrt(3) * voltageV : voltageV);
  const routeLength = route => (route.points || []).slice(1).reduce((sum, point, index) =>
    sum + Math.hypot(...point.map((value, axis) => value - route.points[index][axis])), 0);
  const geometricCableLengthM = routes.reduce((sum, route) => sum + routeLength(route), 0);
  const installedCableLengthM = routes.reduce((sum, route) =>
    sum + routeLength(route) * (1 + (route.cableSpec?.reservePercent || 0) / 100), 0);
  const unresolvedCableSpecCount = routes.filter(route => !route.cableSpec).length;

  return {
    routes,
    devices,
    floorHeatingZones,
    knownPowerW,
    unresolvedPowerCount,
    demandPowerW,
    designCurrentA,
    geometricCableLengthM,
    installedCableLengthM,
    unresolvedCableSpecCount,
  };
}

export function electricalCircuitIssues(
  project,
  circuit
) {
  const issues = [];

  const protection =
    circuit.protection ||
    emptyProtection();

  const members =
    electricalCircuitMembers(
      project,
      circuit
    );

  if (
    protection.type ===
      'unset'
  ) {
    issues.push(
      'Не выбран защитный аппарат группы.'
    );
  }


  if (Number.isFinite(protection.ratedCurrentA) && members.designCurrentA > protection.ratedCurrentA + 1e-6) {
    issues.push(`Расчётный ток ${members.designCurrentA.toFixed(1)} А превышает номинал защиты ${protection.ratedCurrentA} А.`);
  }

  if (
    protection.type !==
      'unset' &&
    !Number.isFinite(
      protection
        .ratedCurrentA
    )
  ) {
    issues.push(
      'Не задан номинальный ток защитного аппарата.'
    );
  }

  if (
    [
      'rcbo',
      'rcdBreaker',
    ].includes(
      protection.type
    ) &&
    !Number.isFinite(
      protection
        .residualCurrentMa
    )
  ) {
    issues.push(
      'Для дифференциальной защиты не задан ток утечки.'
    );
  }

  if (
    members
      .unresolvedPowerCount >
    0
  ) {
    issues.push(
      'Для части нагрузок группы не задана мощность.'
    );
  }

  if (members.unresolvedCableSpecCount > 0) {
    issues.push(
      `Не задана конструкция кабеля для линий: ${members.unresolvedCableSpecCount}.`
    );
  }

  if (members.devices.length === 0 && members.floorHeatingZones.length === 0) {
    issues.push(
      'В группе пока нет подключённых нагрузок.'
    );
  }

  if (
    members.routes.some(
      route =>
        connectionIssues(
          route,
          project.devices || []
        ).length > 0
    )
  ) {
    issues.push(
      'У одной или нескольких линий группы концы не совпадают с приборами.'
    );
  }

  return issues;
}

export function electricalPanelAudit(
  project,
  panelOrId
) {
  const panel =
    typeof panelOrId === 'string'
      ? (project.devices || []).find(device => device.id === panelOrId)
      : panelOrId;

  if (!panel || panel.type !== 'panel') {
    return {
      panel: null,
      circuits: [],
      phaseDemandW: { L1: 0, L2: 0, L3: 0 },
      occupiedModules: 0,
      issues: ['Электрический щит не найден.'],
    };
  }

  const circuits = (project.electricalCircuits || [])
    .filter(circuit => circuit.panelId === panel.id)
    .map(circuit => ({
      circuit,
      members: electricalCircuitMembers(project, circuit),
      issues: electricalCircuitIssues(project, circuit),
    }));
  const issues = [];
  const occupied = new Map();
  const phaseDemandW = { L1: 0, L2: 0, L3: 0 };

  for (const item of circuits) {
    const { circuit, members } = item;
    if (circuit.phase === 'three') {
      for (const phase of Object.keys(phaseDemandW)) phaseDemandW[phase] += members.demandPowerW / 3;
    } else {
      phaseDemandW[circuit.phase] += members.demandPowerW;
    }

    if (circuit.panelPosition == null) {
      issues.push(`Группа «${circuit.name}»: не задана позиция в щите.`);
      continue;
    }
    for (let position = circuit.panelPosition; position < circuit.panelPosition + circuit.modules; position += 1) {
      const previous = occupied.get(position);
      if (previous) {
        issues.push(`Позиция ${position} занята группами «${previous.name}» и «${circuit.name}».`);
      } else {
        occupied.set(position, circuit);
      }
    }
  }

  const rootIds = new Set(circuits.map(item => item.circuit.rootRouteId));
  const orphanRoots = (project.routes || []).filter(route =>
    route.origin === 'user' &&
    route.kind === 'cable' &&
    route.sourceId === panel.id &&
    !rootIds.has(route.id)
  );
  for (const route of orphanRoots) {
    issues.push(`Линия «${route.name || route.id}» выходит из щита, но не оформлена как группа.`);
  }

  const phaseValues = Object.values(phaseDemandW);
  const phaseAverageW = phaseValues.reduce((sum, value) => sum + value, 0) / 3;
  const phaseImbalancePercent = phaseAverageW > 0
    ? Math.max(...phaseValues.map(value => Math.abs(value - phaseAverageW))) / phaseAverageW * 100
    : 0;

  return {
    panel,
    circuits,
    orphanRoots,
    phaseDemandW,
    phaseAverageW,
    phaseImbalancePercent,
    occupiedModules: occupied.size,
    lastOccupiedPosition: occupied.size ? Math.max(...occupied.keys()) : 0,
    issues,
  };
}

export function electricalProjectAudit(project) {
  const panels = (project.devices || [])
    .filter(device => device.type === 'panel')
    .map(panel => electricalPanelAudit(project, panel));
  const issues = panels.flatMap(audit => [
    ...audit.issues,
    ...audit.circuits.flatMap(item =>
      item.issues.map(issue => `Группа «${item.circuit.name}»: ${issue}`)
    ),
  ]);

  if (!panels.length && (project.electricalCircuits || []).length) {
    issues.push('В проекте есть электрические группы, но нет щита.');
  }

  return {
    panels,
    circuits: panels.flatMap(panel => panel.circuits),
    issues,
    ready: issues.length === 0,
  };
}

export function electricalCircuitForFloorHeatingZone(
  project,
  zoneOrId
) {
  const zone =
    typeof zoneOrId ===
      'string'
      ? (
          project
            .floorHeatingZones ||
          []
        ).find(
          item =>
            item.id ===
            zoneOrId
        )
      : zoneOrId;

  if (
    !zone ||
    !zone.controllerDeviceId
  ) {
    return null;
  }

  return electricalCircuitForDevice(
    project,
    zone.controllerDeviceId
  );
}


export function floorHeatingZoneElectricalState(
  project,
  zoneOrId
) {
  const zone =
    typeof zoneOrId ===
      'string'
      ? (
          project
            .floorHeatingZones ||
          []
        ).find(
          item =>
            item.id ===
            zoneOrId
        )
      : zoneOrId;

  if (!zone) {
    return {
      zone: null,
      controller: null,
      incomingRoute: null,
      circuit: null,
      issues: [
        'Зона тёплого пола не найдена.',
      ],
    };
  }

  const electric =
    zone.type === 'cable' ||
    zone.type === 'mat';

  if (!electric) {
    return {
      zone,
      controller: null,
      incomingRoute: null,
      circuit: null,
      issues: [],
    };
  }

  const issues = [];

  const controller =
    zone.controllerDeviceId
      ? (
          project.devices ||
          []
        ).find(
          device =>
            device.id ===
            zone.controllerDeviceId
        ) || null
      : null;

  if (
    !zone.controllerDeviceId
  ) {
    issues.push(
      'Не назначен терморегулятор.'
    );
  } else if (
    !controller ||
    controller.type !==
      'thermostat'
  ) {
    issues.push(
      'Назначенный терморегулятор не найден.'
    );
  }

  const incomingRoute =
    controller
      ? (
          project.routes ||
          []
        ).find(
          route =>
            route.origin ===
              'user' &&
            route.kind ===
              'cable' &&
            route.destinationId ===
              controller.id
        ) || null
      : null;

  if (
    controller &&
    !incomingRoute
  ) {
    issues.push(
      'Терморегулятор не подключён питающей кабельной линией.'
    );
  }

  const circuit =
    incomingRoute
      ? electricalCircuitForRoute(
          project,
          incomingRoute
        )
      : null;

  if (
    incomingRoute &&
    !circuit
  ) {
    issues.push(
      'Питающая линия терморегулятора не относится к группе щита.'
    );
  }

  if (
    !Number.isFinite(
      zone.power?.valueW
    )
  ) {
    issues.push(
      'Не задана электрическая мощность зоны.'
    );
  }

  return {
    zone,
    controller,
    incomingRoute,
    circuit,
    issues,
  };
}


export function floorHeatingZoneIssues(
  project,
  zoneOrId
) {
  return floorHeatingZoneElectricalState(
    project,
    zoneOrId
  ).issues;
}


export function validateFloorHeatingElectricalLinks(
  project
) {
  for (
    const zone of
    project
      .floorHeatingZones ||
    []
  ) {
    if (
      zone.type ===
        'water' &&
      zone.controllerDeviceId
    ) {
      throw new Error(
        'Водяной тёплый пол не должен быть подключён как электрическая нагрузка.'
      );
    }

    if (
      !zone.controllerDeviceId
    ) {
      continue;
    }

    const thermostat =
      (
        project.devices ||
        []
      ).find(
        device =>
          device.id ===
            zone.controllerDeviceId
      );

    if (
      !thermostat ||
      thermostat.type !==
        'thermostat'
    ) {
      throw new Error(
        'Зона тёплого пола ссылается на отсутствующий терморегулятор.'
      );
    }
  }

  return project;
}
