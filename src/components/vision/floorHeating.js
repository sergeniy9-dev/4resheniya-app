export const HEATING_TYPES = {
  cable: 'Электрический кабель',
  mat: 'Нагревательный мат',
  water: 'Водяной контур',
};

export const ELECTRIC_HEATING_TYPES =
  new Set([
    'cable',
    'mat',
  ]);

export const FLOOR_HEATING_POWER_BASES = {
  declared: 'Заданная мощность',
};

const textId = (
  value,
  max = 160
) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= max;


export function validateFloorHeating(
  value
) {
  if (value === null) {
    return null;
  }

  if (
    !value ||
    !Object.hasOwn(
      HEATING_TYPES,
      value.type
    )
  ) {
    throw Error(
      'Неизвестный тип обогрева'
    );
  }

  const limits = {
    stepMm: [50, 500],
    setbackMm: [50, 1000],
    depthMm: [1, 300],
  };

  for (
    const [
      key,
      [min, max],
    ] of Object.entries(limits)
  ) {
    if (
      !Number.isFinite(
        value[key]
      ) ||
      value[key] < min ||
      value[key] > max
    ) {
      throw Error(
        `Проверьте параметр ${key}: ${min}–${max} мм`
      );
    }
  }

  return {
    type: value.type,
    stepMm: value.stepMm,
    setbackMm:
      value.setbackMm,
    depthMm: value.depthMm,
  };
}


export function floorHeatingSettings(
  value
) {
  if (
    value &&
    typeof value === 'object' &&
    value.settings
  ) {
    return validateFloorHeating({
      type:
        value.type,

      stepMm:
        value.settings.stepMm,

      setbackMm:
        value.settings.setbackMm,

      depthMm:
        value.settings.depthMm,
    });
  }

  return validateFloorHeating(
    value
  );
}


export function validateFloorHeatingPower(
  value
) {
  let source = value;

  if (
    source === undefined ||
    source === null
  ) {
    source = {
      basis: 'declared',
      valueW: null,
    };
  }

  if (
    Number.isFinite(source)
  ) {
    source = {
      basis: 'declared',
      valueW: source,
    };
  }

  if (
    !source ||
    typeof source !== 'object' ||
    Array.isArray(source)
  ) {
    throw new Error(
      'Некорректные параметры мощности тёплого пола.'
    );
  }

  const basis =
    source.basis ||
    'declared';

  if (
    !Object.hasOwn(
      FLOOR_HEATING_POWER_BASES,
      basis
    )
  ) {
    throw new Error(
      'Неизвестный способ задания мощности тёплого пола.'
    );
  }

  const valueW =
    source.valueW ??
    source.value ??
    null;

  if (
    valueW !== null &&
    (
      !Number.isFinite(
        valueW
      ) ||
      valueW <= 0 ||
      valueW > 100000
    )
  ) {
    throw new Error(
      'Проверьте мощность тёплого пола.'
    );
  }

  return {
    basis,
    valueW,
  };
}


export function validateFloorHeatingZone(
  value
) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    throw Error(
      'Некорректная зона тёплого пола.'
    );
  }

  if (
    !textId(value.id, 120) ||
    !textId(value.roomId, 120) ||
    !textId(value.surfaceId, 160)
  ) {
    throw Error(
      'Проверьте идентификаторы зоны тёплого пола.'
    );
  }

  const expectedSurfaceId =
    `floor:${value.roomId}`;

  if (
    value.surfaceId !==
    expectedSurfaceId
  ) {
    throw Error(
      'Зона тёплого пола не совпадает с помещением.'
    );
  }

  const heating =
    floorHeatingSettings(
      value
    );

  const name =
    value.name === undefined
      ? HEATING_TYPES[
          heating.type
        ]
      : value.name;

  if (
    typeof name !== 'string' ||
    name.length > 160
  ) {
    throw Error(
      'Проверьте название зоны тёплого пола.'
    );
  }

  const legacyPower =
    value.powerW === undefined
      ? undefined
      : value.powerW;

  let power =
    validateFloorHeatingPower(
      value.power ??
      legacyPower
    );

  let controllerDeviceId =
    value.controllerDeviceId ??
    value.thermostatId ??
    null;

  if (
    controllerDeviceId === ''
  ) {
    controllerDeviceId = null;
  }

  if (
    controllerDeviceId !== null &&
    (
      typeof controllerDeviceId !==
        'string' ||
      !controllerDeviceId ||
      controllerDeviceId.length >
        120
    )
  ) {
    throw Error(
      'Некорректная связь с терморегулятором.'
    );
  }

  // Водяной контур не является электрической нагрузкой
  // тёплого пола. Автоматика воды моделируется отдельно.
  if (
    heating.type ===
    'water'
  ) {
    controllerDeviceId =
      null;

    power = {
      basis: 'declared',
      valueW: null,
    };
  }

  return {
    id: value.id,
    roomId: value.roomId,
    surfaceId:
      value.surfaceId,
    name,

    type:
      heating.type,

    settings: {
      stepMm:
        heating.stepMm,

      setbackMm:
        heating.setbackMm,

      depthMm:
        heating.depthMm,
    },

    power,

    controllerDeviceId,
  };
}


export function validateFloorHeatingZones(
  value
) {
  if (
    !Array.isArray(value) ||
    value.length > 500
  ) {
    throw Error(
      'Некорректный список зон тёплого пола.'
    );
  }

  const ids =
    new Set();

  const surfaces =
    new Set();

  return value.map(
    zone => {
      const normalized =
        validateFloorHeatingZone(
          zone
        );

      if (
        ids.has(
          normalized.id
        )
      ) {
        throw Error(
          'Идентификаторы зон тёплого пола должны быть уникальны.'
        );
      }

      if (
        surfaces.has(
          normalized.surfaceId
        )
      ) {
        throw Error(
          'На одной поверхности сейчас допускается одна зона тёплого пола.'
        );
      }

      ids.add(
        normalized.id
      );

      surfaces.add(
        normalized.surfaceId
      );

      return normalized;
    }
  );
}


export function migrateLegacyFloorHeating(
  surfaceFinishes = []
) {
  if (
    !Array.isArray(
      surfaceFinishes
    )
  ) {
    return [];
  }

  const zones = [];

  for (
    const finish of
    surfaceFinishes
  ) {
    if (
      !finish ||
      finish.heating ===
        undefined ||
      finish.heating ===
        null ||
      typeof finish.surfaceId !==
        'string' ||
      !finish.surfaceId.startsWith(
        'floor:'
      )
    ) {
      continue;
    }

    const roomId =
      finish.surfaceId.slice(
        'floor:'.length
      );

    if (!roomId) {
      continue;
    }

    const heating =
      validateFloorHeating(
        finish.heating
      );

    zones.push({
      id:
        'fh-' +
        roomId,

      roomId,

      surfaceId:
        finish.surfaceId,

      name:
        HEATING_TYPES[
          heating.type
        ],

      type:
        heating.type,

      settings: {
        stepMm:
          heating.stepMm,

        setbackMm:
          heating.setbackMm,

        depthMm:
          heating.depthMm,
      },

      power: {
        basis: 'declared',
        valueW: null,
      },

      controllerDeviceId:
        null,
    });
  }

  return validateFloorHeatingZones(
    zones
  );
}


export function stripLegacyFloorHeatingFromSurfaceFinishes(
  surfaceFinishes = []
) {
  if (
    !Array.isArray(
      surfaceFinishes
    )
  ) {
    return [];
  }

  return surfaceFinishes.map(
    item => {
      if (
        !item ||
        typeof item !==
          'object'
      ) {
        return item;
      }

      const {
        heating,
        ...finish
      } = item;

      void heating;

      return finish;
    }
  );
}


export function floorHeatingZoneForSurface(
  project,
  surfaceId
) {
  return (
    project.floorHeatingZones ||
    []
  ).find(
    zone =>
      zone.surfaceId ===
      surfaceId
  ) || null;
}


export function setFloorHeatingZone(
  project,
  {
    surfaceId,
    roomId,
    heating,
  }
) {
  const zones =
    project.floorHeatingZones ||
    [];

  const existing =
    zones.find(
      zone =>
        zone.surfaceId ===
        surfaceId
    );

  if (heating === null) {
    return {
      ...project,

      floorHeatingZones:
        zones.filter(
          zone =>
            zone.surfaceId !==
            surfaceId
        ),
    };
  }

  const core =
    validateFloorHeating(
      heating
    );

  const next =
    validateFloorHeatingZone({
      id:
        existing?.id ||
        `fh-${roomId}`,

      roomId,

      surfaceId,

      name:
        existing?.name ||
        HEATING_TYPES[
          core.type
        ],

      type:
        core.type,

      settings: {
        stepMm:
          core.stepMm,

        setbackMm:
          core.setbackMm,

        depthMm:
          core.depthMm,
      },

      power:
        existing?.power ||
        {
          basis:
            'declared',
          valueW:
            null,
        },

      controllerDeviceId:
        existing
          ?.controllerDeviceId ??
        null,
    });

  return {
    ...project,

    floorHeatingZones:
      validateFloorHeatingZones([
        ...zones.filter(
          zone =>
            zone.surfaceId !==
            surfaceId
        ),

        next,
      ]),
  };
}


export function editFloorHeatingZone(
  project,
  zoneId,
  patch
) {
  const zones =
    project.floorHeatingZones ||
    [];

  const current =
    zones.find(
      zone =>
        zone.id ===
        zoneId
    );

  if (!current) {
    throw new Error(
      'Зона тёплого пола не найдена.'
    );
  }

  let candidate = {
    ...current,
    ...patch,

    settings:
      patch.settings
        ? {
            ...current.settings,
            ...patch.settings,
          }
        : current.settings,

    power:
      patch.power
        ? {
            ...current.power,
            ...patch.power,
          }
        : current.power,
  };

  if (
    candidate.type ===
    'water'
  ) {
    candidate = {
      ...candidate,

      controllerDeviceId:
        null,

      power: {
        basis:
          'declared',
        valueW:
          null,
      },
    };
  }

  const next =
    validateFloorHeatingZone(
      candidate
    );

  return {
    ...project,

    floorHeatingZones:
      validateFloorHeatingZones(
        zones.map(
          zone =>
            zone.id === zoneId
              ? next
              : zone
        )
      ),
  };
}


// Schematic centreline only.
// It is not an exact procurement cable / pipe length.
export function floorHeatingPath(
  room,
  value
) {
  if (!value) {
    return {
      points: [],
      lengthM: 0,
      reason: '',
    };
  }

  const h =
    floorHeatingSettings(
      value
    );

  const c =
    room.contour;

  const xs =
    c.map(p => p.x);

  const zs =
    c.map(p => p.z);

  const minX =
    Math.min(...xs);

  const maxX =
    Math.max(...xs);

  const minZ =
    Math.min(...zs);

  const maxZ =
    Math.max(...zs);

  const axisAligned =
    c.every(
      (p, i) => {
        const q =
          c[
            (i + 1) %
            c.length
          ];

        return (
          Math.abs(
            p.x - q.x
          ) < 1e-6 ||
          Math.abs(
            p.z - q.z
          ) < 1e-6
        );
      }
    );

  if (
    !axisAligned ||
    Math.abs(
      room.area -
        (maxX - minX) *
          (maxZ - minZ)
    ) >
      1e-5
  ) {
    return {
      points: [],
      lengthM: 0,
      reason:
        'Автораскладка доступна для прямоугольного пола без отверстий.',
    };
  }

  const inset =
    h.setbackMm / 1000;

  const step =
    h.stepMm / 1000;

  const left =
    minX + inset;

  const right =
    maxX - inset;

  const top =
    minZ + inset;

  const bottom =
    maxZ - inset;

  if (
    right <= left ||
    bottom <= top
  ) {
    return {
      points: [],
      lengthM: 0,
      reason:
        'Отступы не оставляют места для контура.',
    };
  }

  const count =
    Math.floor(
      (bottom - top) /
        step
    ) + 1;

  if (count > 1000) {
    return {
      points: [],
      lengthM: 0,
      reason:
        'Слишком большая зона для одного контура.',
    };
  }

  const points = [];

  for (
    let i = 0;
    i < count;
    i++
  ) {
    const z =
      top + i * step;

    points.push(
      [
        i % 2
          ? right
          : left,

        .035 -
          h.depthMm /
            1000,

        z,
      ],

      [
        i % 2
          ? left
          : right,

        .035 -
          h.depthMm /
            1000,

        z,
      ]
    );
  }

  const lengthM =
    points
      .slice(1)
      .reduce(
        (
          sum,
          p,
          i
        ) =>
          sum +
          Math.hypot(
            ...p.map(
              (
                value,
                axis
              ) =>
                value -
                points[i][
                  axis
                ]
            )
          ),
        0
      );

  return {
    points,
    lengthM,
    reason: '',
  };
}
