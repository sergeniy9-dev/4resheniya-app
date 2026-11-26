import { validPlanCoordinate } from './planCoordinates.js';
import { segmentHitsCeiling } from './ceilingCollisions.js';
import { measureRooms } from './roomGeometry.js';
import {
  clipAxisAlignedLineToPolygon,
  pointInPolygon,
  pointOnSegment,
  polygonArea,
  polygonBounds,
  polygonHasSelfIntersections,
  polygonPerimeter,
  polygonSignedArea,
  polygonsOverlap,
  segmentsIntersect2D,
} from './polygonGeometry.js';

// Ceiling assemblies are project data, not normative defaults.
// Spacings, loads and limits must come from the selected system documentation.
export const CEILING_TYPES = {
  drywall: 'ГКЛ',
  stretch: 'Натяжной',
  hybrid: 'Комбинированный',
};

export const CEILING_MOUNT_KINDS = {
  light: 'Светильник',
  chandelier: 'Люстра',
  track: 'Трек',
  vent: 'Решётка / диффузор',
  detector: 'Датчик',
  curtain: 'Карниз',
  hatch: 'Люк доступа',
  speaker: 'Акустика',
  projector: 'Проектор',
  other: 'Другое',
};

export const CEILING_MOUNT_BASES = {
  slab: 'Базовое перекрытие',
  wall: 'Стена',
  frame: 'Каркас потолка',
  embedded: 'Закладная / платформа',
  other: 'Другое основание',
};

export const CEILING_STAGES = [
  ['design', 'Система, отметки, нагрузки и узлы согласованы'],
  ['base', 'Основание, крепления и разметка проверены'],
  ['services', 'Инженерия и доступ проверены до закрытия'],
  ['supports', 'Закладные, платформы и точки крепления проверены'],
  ['frame', 'Подвесы, каркас ГКЛ и примыкания проверены'],
  ['lining', 'Слои обшивки ГКЛ, крепёж и стыки проверены'],
  ['perimeter', 'Профили натяжного потолка и примыкания проверены'],
  ['membrane', 'Полотно, проходки и вырезы проверены'],
  ['fixtures', 'Свет, решётки, люки и другие элементы установлены'],
  ['acceptance', 'Потолочная система принята'],
];

const STAGES_BY_TYPE = {
  drywall: [
    'design',
    'base',
    'services',
    'supports',
    'frame',
    'lining',
    'fixtures',
    'acceptance',
  ],
  stretch: [
    'design',
    'base',
    'services',
    'supports',
    'perimeter',
    'membrane',
    'fixtures',
    'acceptance',
  ],
  hybrid: CEILING_STAGES.map(([id]) => id),
};

export const CEILING_STATUS = {
  planned: 'Предусмотрено',
  done: 'Выполнено',
  accepted: 'Принято',
};

export const CEILING_SOURCE =
  'https://www.knauf.ru/systems/potolki/p-113-a/';

const stringFields = [
  'name',
  'profile',
  'hanger',
  'anchor',
  'connector',
  'base',
];

const longFields = [
  'source',
  'nodes',
];

const spacingFields = [
  'mainStepMm',
  'crossStepMm',
  'hangerStepMm',
  'edgeMm',
  'maxMainStepMm',
  'maxCrossStepMm',
  'maxHangerStepMm',
  'maxEdgeMm',
];

const finite = (n, a, b) =>
  Number.isFinite(n) && n >= a && n <= b;

const text = (s, n = 160) =>
  typeof s === 'string' && s.length <= n;

const safeId = value =>
  text(value, 120) &&
  value.length > 0 &&
  !['__proto__', 'constructor', 'prototype'].includes(value);

export const ceilingUsesDrywall = c =>
  ['drywall', 'hybrid'].includes(c.type);

export const ceilingUsesStretch = c =>
  ['stretch', 'hybrid'].includes(c.type);

const stageIdsFor = type =>
  STAGES_BY_TYPE[type] || STAGES_BY_TYPE.drywall;

const newStage = id => ({
  id,
  status: 'planned',
  person: '',
  evidence: '',
  stamp: '',
  date: '',
});

function newStretchSpec() {
  return {
    membrane: '',
    manufacturer: '',
    finish: '',
    color: '',

    profile: '',
    profileMount: 'wall',
    base: '',

    source: '',
    nodes: '',

    perimeterFastenerStepMm: 0,
    maxPerimeterFastenerStepMm: 0,

    membraneMassKgM2: 0,
    maxMembraneMassKgM2: 0,
  };
}


// CEILING_ASSEMBLY_CORE_V1
//
// A hybrid ceiling is now an explicit assembly.
//
// V1 intentionally does NOT invent the geometric split.
// The current ceiling contour remains the outer envelope.
// A later interaction phase will define the inner contour,
// from which the GKL remainder and transition joint are derived.
export const CEILING_ASSEMBLY_PART_TYPES = {
  drywall: 'ГКЛ часть',
  stretch: 'Натяжная часть',
};


export function createCeilingAssembly() {
  return {
    version: 1,

    status:
      'unresolved',

    geometry: {
      mode:
        'unresolved',

      innerContour:
        null,
    },

    parts: [
      {
        id:
          'part-drywall',

        type:
          'drywall',

        name:
          'ГКЛ часть',
      },

      {
        id:
          'part-stretch',

        type:
          'stretch',

        name:
          'Натяжная часть',
      },
    ],

    joints: [],
  };
}


function assemblyContourEdges(
  contour
) {
  return contour.map(
    (
      point,
      index
    ) => [
      point,

      contour[
        (
          index +
          1
        ) %
        contour.length
      ],
    ]
  );
}


// CEILING_INNER_ZONE_V1
//
// The outer ceiling contour remains the room envelope.
// The inner contour is the real stretch-ceiling zone.
// The remaining area is the GKL part.
//
// This is geometry only.
// No material system / transition profile is invented here.
function normalizeAssemblyInnerContour(
  value,
  ceiling
) {
  if (
    !Array.isArray(value) ||
    value.length < 3 ||
    value.length >
      CEILING_CONTOUR_MAX_POINTS
  ) {
    throw Error(
      'Внутренний контур: требуется 3–64 вершины.'
    );
  }


  const prepared =
    value.map(
      (
        point,
        index
      ) => ({
        id:
          safeId(
            point?.id
          )
            ? point.id
            : 'inner-' +
              index,

        x:
          point?.x,

        z:
          point?.z,
      })
    );


  const inner =
    validateCeilingContourValue(
      prepared,
      ceiling
    );


  const outer =
    ceilingContour(
      ceiling
    );


  const outerEdges =
    assemblyContourEdges(
      outer
    );


  const innerEdges =
    assemblyContourEdges(
      inner
    );


  for (
    const point of
    inner
  ) {
    const touchesBoundary =
      outerEdges.some(
        ([a, b]) =>
          pointOnSegment(
            point,
            a,
            b,
            1e-9
          )
      );


    if (
      touchesBoundary ||
      !pointInPolygon(
        point,
        outer,
        {
          includeBoundary:
            false,
        }
      )
    ) {
      throw Error(
        'Внутренняя зона должна целиком находиться внутри внешнего контура потолка.'
      );
    }
  }


  for (
    const [a, b] of
    innerEdges
  ) {
    for (
      const [c, d] of
      outerEdges
    ) {
      if (
        segmentsIntersect2D(
          a,
          b,
          c,
          d,
          {
            includeBoundary:
              true,

            tolerance:
              1e-9,
          }
        )
      ) {
        throw Error(
          'Внутренний контур пересекает внешний контур потолка.'
        );
      }
    }
  }


  const outerArea =
    polygonArea(
      outer
    );

  const innerArea =
    polygonArea(
      inner
    );


  if (
    !(innerArea > 0) ||
    innerArea >=
      outerArea -
        1e-9
  ) {
    throw Error(
      'Внутренняя зона должна быть меньше внешней потолочной зоны.'
    );
  }


  return inner;
}


function validateCeilingAssembly(
  value,
  ceiling
) {
  const ceilingType =
    ceiling?.type;


  if (
    ceilingType !==
    'hybrid'
  ) {
    return null;
  }


  const source =
    value === undefined ||
    value === null
      ? createCeilingAssembly()
      : value;


  if (
    !source ||
    typeof source !==
      'object' ||
    Array.isArray(source) ||
    source.version !== 1 ||
    ![
      'unresolved',
      'resolved',
    ].includes(
      source.status
    )
  ) {
    throw Error(
      'Некорректная структура комбинированного потолка.'
    );
  }


  if (
    !source.geometry ||
    typeof source.geometry !==
      'object' ||
    Array.isArray(
      source.geometry
    )
  ) {
    throw Error(
      'Некорректная геометрия комбинированного потолка.'
    );
  }


  if (
    !Array.isArray(
      source.parts
    ) ||
    source.parts.length !== 2
  ) {
    throw Error(
      'Комбинированный потолок должен содержать части ГКЛ и натяжного потолка.'
    );
  }


  const ids =
    new Set();

  const types =
    new Set();


  const parts =
    source.parts.map(
      part => {
        if (
          !part ||
          !safeId(part.id) ||
          ids.has(part.id) ||
          !Object.hasOwn(
            CEILING_ASSEMBLY_PART_TYPES,
            part.type
          ) ||
          !text(part.name)
        ) {
          throw Error(
            'Некорректная часть комбинированного потолка.'
          );
        }


        ids.add(
          part.id
        );

        types.add(
          part.type
        );


        return {
          id:
            part.id,

          type:
            part.type,

          name:
            part.name,
        };
      }
    );


  if (
    !types.has(
      'drywall'
    ) ||
    !types.has(
      'stretch'
    )
  ) {
    throw Error(
      'В комбинированном потолке должны присутствовать ГКЛ и натяжная части.'
    );
  }


  if (
    !Array.isArray(
      source.joints
    ) ||
    source.joints.length !== 0
  ) {
    throw Error(
      'Конструктивный узел перехода пока хранится отдельно от геометрии границы.'
    );
  }


  if (
    source.geometry.mode ===
      'unresolved'
  ) {
    if (
      source.geometry
        .innerContour !==
      null
    ) {
      throw Error(
        'Неопределённая сборка не должна содержать внутренний контур.'
      );
    }


    return {
      version: 1,

      status:
        'unresolved',

      geometry: {
        mode:
          'unresolved',

        innerContour:
          null,
      },

      parts,

      joints: [],
    };
  }


  if (
    source.geometry.mode !==
      'inner-contour'
  ) {
    throw Error(
      'Неизвестный режим геометрии комбинированного потолка.'
    );
  }


  const innerContour =
    normalizeAssemblyInnerContour(
      source.geometry
        .innerContour,
      ceiling
    );


  return {
    version: 1,

    status:
      'resolved',

    geometry: {
      mode:
        'inner-contour',

      innerContour,
    },

    parts,

    joints: [],
  };
}


export function setCeilingAssemblyInnerContour(
  ceiling,
  contour
) {
  if (
    ceiling?.type !==
    'hybrid'
  ) {
    throw Error(
      'Внутренняя зона доступна только для комбинированного потолка.'
    );
  }


  const base =
    validateCeilingAssembly(
      ceiling.assembly,
      ceiling
    );


  const next = {
    ...ceiling,

    assembly: {
      ...base,

      status:
        'resolved',

      geometry: {
        mode:
          'inner-contour',

        innerContour:
          contour,
      },

      joints: [],
    },
  };


  return {
    ...next,

    assembly:
      validateCeilingAssembly(
        next.assembly,
        next
      ),
  };
}



// CEILING_PRECISION_UNDO_V1
//
// Exact rectangular inner ceiling zone.
//
// Width / depth are user dimensions in millimetres.
// If an inner contour already exists, its current centre
// is preserved. Otherwise the outer ceiling bounds centre
// is used.
export function setCeilingAssemblyInnerRectangle(
  ceiling,
  {
    widthMm,
    depthMm,
  }
) {
  if (
    ceiling?.type !==
    'hybrid'
  ) {
    throw Error(
      'Точная внутренняя зона доступна только для комбинированного потолка.'
    );
  }


  const widthValue =
    Number(
      widthMm
    );

  const depthValue =
    Number(
      depthMm
    );


  if (
    !Number.isFinite(
      widthValue
    ) ||
    !Number.isFinite(
      depthValue
    ) ||
    widthValue <= 0 ||
    depthValue <= 0 ||
    widthValue >
      100000 ||
    depthValue >
      100000
  ) {
    throw Error(
      'Ширина и глубина внутренней зоны должны быть положительными и не превышать технический предел 100000 мм.'
    );
  }


  const width =
    Math.round(
      widthValue
    ) /
    1000;

  const depth =
    Math.round(
      depthValue
    ) /
    1000;


  const assembly =
    validateCeilingAssembly(
      ceiling.assembly,
      ceiling
    );


  const referenceContour =
    assembly.geometry.mode ===
      'inner-contour'
      ? assembly.geometry
          .innerContour
      : ceilingContour(
          ceiling
        );


  const bounds =
    polygonBounds(
      referenceContour
    );


  if (!bounds) {
    throw Error(
      'Не удалось определить центр внутренней зоны.'
    );
  }


  const centerX =
    (
      bounds.minX +
      bounds.maxX
    ) /
    2;

  const centerZ =
    (
      bounds.minZ +
      bounds.maxZ
    ) /
    2;


  const x1 =
    ceilingCoordinateMm(
      centerX -
      width / 2
    );

  const x2 =
    ceilingCoordinateMm(
      centerX +
      width / 2
    );

  const z1 =
    ceilingCoordinateMm(
      centerZ -
      depth / 2
    );

  const z2 =
    ceilingCoordinateMm(
      centerZ +
      depth / 2
    );


  return setCeilingAssemblyInnerContour(
    ceiling,
    [
      {
        id:
          'inner-0',
        x:
          x1,
        z:
          z1,
      },
      {
        id:
          'inner-1',
        x:
          x2,
        z:
          z1,
      },
      {
        id:
          'inner-2',
        x:
          x2,
        z:
          z2,
      },
      {
        id:
          'inner-3',
        x:
          x1,
        z:
          z2,
      },
    ]
  );
}

// CEILING_INNER_DIRECT_EDIT_V1
export function moveCeilingAssemblyInnerVertex(
  ceiling,
  vertexIndex,
  point
) {
  if (
    ceiling?.type !==
    'hybrid'
  ) {
    throw Error(
      'Внутренние вершины доступны только для комбинированного потолка.'
    );
  }


  const assembly =
    validateCeilingAssembly(
      ceiling.assembly,
      ceiling
    );


  if (
    assembly.geometry.mode !==
      'inner-contour'
  ) {
    throw Error(
      'Сначала задайте внутреннюю потолочную зону.'
    );
  }


  const contour =
    assembly.geometry
      .innerContour;


  if (
    !Number.isInteger(
      vertexIndex
    ) ||
    vertexIndex < 0 ||
    vertexIndex >=
      contour.length
  ) {
    throw Error(
      'Некорректная вершина внутренней зоны.'
    );
  }


  if (
    !Number.isFinite(
      point?.x
    ) ||
    !Number.isFinite(
      point?.z
    )
  ) {
    throw Error(
      'Некорректные координаты вершины.'
    );
  }


  const nextContour =
    contour.map(
      (
        vertex,
        index
      ) =>
        index ===
        vertexIndex
          ? {
              ...vertex,

              x:
                ceilingCoordinateMm(
                  point.x
                ),

              z:
                ceilingCoordinateMm(
                  point.z
                ),
            }
          : vertex
    );


  return setCeilingAssemblyInnerContour(
    ceiling,
    nextContour
  );
}
export function clearCeilingAssemblyInnerContour(
  ceiling
) {
  if (
    ceiling?.type !==
    'hybrid'
  ) {
    return ceiling;
  }


  const base =
    validateCeilingAssembly(
      ceiling.assembly,
      ceiling
    );


  return {
    ...ceiling,

    assembly: {
      ...createCeilingAssembly(),

      parts:
        base.parts,
    },
  };
}


export function ceilingAssemblyMetrics(
  ceiling
) {
  if (
    ceiling?.type !==
    'hybrid'
  ) {
    return null;
  }


  const assembly =
    validateCeilingAssembly(
      ceiling.assembly,
      ceiling
    );


  if (
    assembly.geometry.mode !==
      'inner-contour'
  ) {
    return null;
  }


  const outerArea =
    polygonArea(
      ceilingContour(
        ceiling
      )
    );


  const stretchArea =
    polygonArea(
      assembly.geometry
        .innerContour
    );


  const jointLength =
    polygonPerimeter(
      assembly.geometry
        .innerContour
    );


  return {
    outerArea,

    stretchArea,

    drywallArea:
      Math.max(
        0,
        outerArea -
          stretchArea
      ),

    jointLength,

    innerBounds:
      polygonBounds(
        assembly.geometry
          .innerContour
      ),
    innerContour:
      assembly.geometry
        .innerContour,
  };
}


export function ceilingAssemblyState(
  ceiling
) {
  if (
    ceiling?.type !==
    'hybrid'
  ) {
    return null;
  }


  const assembly =
    validateCeilingAssembly(
      ceiling.assembly,
      ceiling
    );


  const metrics =
    ceilingAssemblyMetrics(
      ceiling
    );


  return {
    status:
      assembly.status,

    geometryResolved:
      Boolean(metrics),

    jointGeometryResolved:
      Boolean(metrics),

    /*
     * The physical transition system/profile is still
     * project/manufacturer data, so it remains unresolved.
     */
    jointsResolved:
      false,

    parts:
      assembly.parts,

    metrics,
  };
}
export function newCeilingMount(id, kind = 'light') {
  return {
    id,

    kind: Object.hasOwn(CEILING_MOUNT_KINDS, kind)
      ? kind
      : 'other',

    name: '',

    x: 0,
    z: 0,

    // Link with the existing Vision electrical / engineering model.
    deviceId: '',
    routeId: '',

    mountBase: 'embedded',

    // Actual platform / backing / fastening solution.
    support: '',

    product: '',

    loadKg: 0,
    openingMm: 0,

    source: '',
    note: '',
  };
}

const ceilingCoordinateMm =
  value =>
    Math.round(
      Number(value) *
      1000
    ) /
    1000;

const CEILING_CONTOUR_MAX_POINTS =
  64;

const CEILING_RECTANGLE_VERTEX_IDS = [
  'corner-0',
  'corner-1',
  'corner-2',
  'corner-3',
];


export function ceilingRectangleContour(
  ceiling
) {
  const x =
    ceilingCoordinateMm(
      ceiling.x
    );

  const z =
    ceilingCoordinateMm(
      ceiling.z
    );

  const x2 =
    ceilingCoordinateMm(
      ceiling.x +
      ceiling.width
    );

  const z2 =
    ceilingCoordinateMm(
      ceiling.z +
      ceiling.depth
    );

  return [
    {
      id:
        CEILING_RECTANGLE_VERTEX_IDS[0],
      x,
      z,
    },
    {
      id:
        CEILING_RECTANGLE_VERTEX_IDS[1],
      x:
        x2,
      z,
    },
    {
      id:
        CEILING_RECTANGLE_VERTEX_IDS[2],
      x:
        x2,
      z:
        z2,
    },
    {
      id:
        CEILING_RECTANGLE_VERTEX_IDS[3],
      x,
      z:
        z2,
    },
  ];
}


function validateCeilingContourValue(
  value,
  fallbackCeiling
) {
  const source =
    value === undefined ||
    value === null
      ? ceilingRectangleContour(
          fallbackCeiling
        )
      : value;

  if (
    !Array.isArray(source) ||
    source.length < 3 ||
    source.length >
      CEILING_CONTOUR_MAX_POINTS
  ) {
    throw Error(
      'Некорректный контур потолка: требуется 3–64 вершины.'
    );
  }

  const ids =
    new Set();

  const coordinates =
    new Set();

  const points =
    source.map(
      (
        point,
        index
      ) => {
        if (
          !point ||
          typeof point !==
            'object' ||
          Array.isArray(point)
        ) {
          throw Error(
            'Некорректная вершина потолка.'
          );
        }

        const id =
          safeId(
            point.id
          )
            ? point.id
            : 'vertex-' +
              index;

        if (
          ids.has(id)
        ) {
          throw Error(
            'Идентификаторы вершин потолка должны быть уникальными.'
          );
        }

        ids.add(id);

        const x =
          ceilingCoordinateMm(
            point.x
          );

        const z =
          ceilingCoordinateMm(
            point.z
          );

        if (
          !validPlanCoordinate(x) ||
          !validPlanCoordinate(z)
        ) {
          throw Error(
            'Вершина потолка выходит за технический диапазон локальной модели ±1000 м.'
          );
        }

        const coordinateKey =
          x +
          ':' +
          z;

        if (
          coordinates.has(
            coordinateKey
          )
        ) {
          throw Error(
            'Контур потолка содержит совпадающие вершины.'
          );
        }

        coordinates.add(
          coordinateKey
        );

        return {
          id,
          x,
          z,
        };
      }
    );

  if (
    polygonHasSelfIntersections(
      points
    )
  ) {
    throw Error(
      'Контур потолка имеет самопересечения.'
    );
  }

  const signedArea =
    polygonSignedArea(
      points
    );

  if (
    Math.abs(
      signedArea
    ) <=
    1e-9
  ) {
    throw Error(
      'Контур потолка не имеет рабочей площади.'
    );
  }

  /*
   * Canonical winding:
   * positive signed area.
   *
   * Keep the first vertex stable so
   * existing vertex identity remains
   * predictable during normalization.
   */
  if (
    signedArea < 0
  ) {
    return [
      points[0],
      ...points
        .slice(1)
        .reverse(),
    ];
  }

  return points;
}


function validateCeilingContour(
  ceiling
) {
  return validateCeilingContourValue(
    ceiling?.contour,
    ceiling
  );
}


export function ceilingContour(
  ceiling
) {
  return validateCeilingContour(
    ceiling
  );
}


function ceilingWithContour(
  ceiling,
  contour
) {
  const normalized =
    validateCeilingContourValue(
      contour,
      ceiling
    );

  const bounds =
    polygonBounds(
      normalized
    );

  if (
    !bounds ||
    !finite(
      bounds.width,
      .1,
      100
    ) ||
    !finite(
      bounds.depth,
      .1,
      100
    )
  ) {
    throw Error(
      'Размер зоны по габаритам контура должен быть 0,1–100 м.'
    );
  }

  return {
    ...ceiling,

    x:
      ceilingCoordinateMm(
        bounds.minX
      ),

    z:
      ceilingCoordinateMm(
        bounds.minZ
      ),

    width:
      ceilingCoordinateMm(
        bounds.width
      ),

    depth:
      ceilingCoordinateMm(
        bounds.depth
      ),

    contour:
      normalized,
  };
}



/*
 * Replaces the complete canonical ceiling contour.
 *
 * Used by room-derived geometry and other systems
 * that already own an exact polygon.
 */
export function replaceCeilingContour(
  ceiling,
  contour
) {
  return ceilingWithContour(
    ceiling,
    contour
  );
}
export const ceilingArea =
  ceiling =>
    polygonArea(
      ceilingContour(
        ceiling
      )
    );


export const ceilingPerimeter =
  ceiling =>
    polygonPerimeter(
      ceilingContour(
        ceiling
      )
    );


export const ceilingBounds =
  ceiling =>
    polygonBounds(
      ceilingContour(
        ceiling
      )
    );


export function ceilingContainsPoint(
  ceiling,
  point,
  options
) {
  return pointInPolygon(
    point,
    ceilingContour(
      ceiling
    ),
    options
  );
}


/*
 * Compatibility geometry editor.
 *
 * x / z / width / depth no longer
 * replace an arbitrary polygon with
 * a rectangle.
 *
 * They translate / scale the current
 * canonical contour to the requested
 * bounding box.
 */
export function patchCeilingRectangle(
  ceiling,
  patch
) {
  const contour =
    ceilingContour(
      ceiling
    );

  const bounds =
    polygonBounds(
      contour
    );

  if (
    !bounds ||
    bounds.width <= 0 ||
    bounds.depth <= 0
  ) {
    throw Error(
      'Контур потолка не имеет рабочих габаритов.'
    );
  }

  const x =
    ceilingCoordinateMm(
      Object.hasOwn(
        patch,
        'x'
      )
        ? patch.x
        : bounds.minX
    );

  const z =
    ceilingCoordinateMm(
      Object.hasOwn(
        patch,
        'z'
      )
        ? patch.z
        : bounds.minZ
    );

  const width =
    ceilingCoordinateMm(
      Object.hasOwn(
        patch,
        'width'
      )
        ? patch.width
        : bounds.width
    );

  const depth =
    ceilingCoordinateMm(
      Object.hasOwn(
        patch,
        'depth'
      )
        ? patch.depth
        : bounds.depth
    );

  if (
    !validPlanCoordinate(x) ||
    !validPlanCoordinate(z) ||
    !finite(
      width,
      .1,
      100
    ) ||
    !finite(
      depth,
      .1,
      100
    ) ||
    !validPlanCoordinate(
      x +
      width
    ) ||
    !validPlanCoordinate(
      z +
      depth
    )
  ) {
    throw Error(
      'Габариты потолочной зоны выходят за допустимый диапазон модели.'
    );
  }

  const scaleX =
    width /
    bounds.width;

  const scaleZ =
    depth /
    bounds.depth;

  const nextContour =
    contour.map(
      point => ({
        ...point,

        x:
          ceilingCoordinateMm(
            x +
            (
              point.x -
              bounds.minX
            ) *
              scaleX
          ),

        z:
          ceilingCoordinateMm(
            z +
            (
              point.z -
              bounds.minZ
            ) *
              scaleZ
          ),
      })
    );

  return ceilingWithContour(
    {
      ...ceiling,
      ...patch,
    },
    nextContour
  );
}


/*
 * Generic N-point vertex move.
 * UI will switch to this in the
 * ADD_VERTEX phase.
 */
export function moveCeilingContourVertex(
  ceiling,
  vertexIndex,
  point
) {
  const contour =
    ceilingContour(
      ceiling
    );

  if (
    !Number.isInteger(
      vertexIndex
    ) ||
    vertexIndex < 0 ||
    vertexIndex >=
      contour.length
  ) {
    throw Error(
      'Некорректная вершина потолка.'
    );
  }

  const x =
    ceilingCoordinateMm(
      point?.x
    );

  const z =
    ceilingCoordinateMm(
      point?.z
    );

  if (
    !validPlanCoordinate(x) ||
    !validPlanCoordinate(z)
  ) {
    throw Error(
      'Вершина потолка выходит за технический диапазон локальной модели ±1000 м.'
    );
  }

  return ceilingWithContour(
    ceiling,
    contour.map(
      (
        vertex,
        index
      ) =>
        index ===
        vertexIndex
          ? {
              ...vertex,
              x,
              z,
            }
          : vertex
    )
  );
}


/*
 * Transitional rectangle-style
 * corner resize used by the current UI.
 *
 * Until ADD_VERTEX is exposed this
 * preserves the existing interaction.
 */
function nextCeilingVertexId(
  contour
) {
  const used =
    new Set(
      contour.map(
        point =>
          point.id
      )
    );

  for (
    let index = 0;
    index <
      CEILING_CONTOUR_MAX_POINTS;
    index++
  ) {
    const id =
      'vertex-' +
      index;

    if (
      !used.has(id)
    ) {
      return id;
    }
  }

  throw Error(
    'Не удалось создать идентификатор новой вершины.'
  );
}


export function insertCeilingContourVertex(
  ceiling,
  edgeIndex,
  point = null
) {
  const contour =
    ceilingContour(
      ceiling
    );

  if (
    contour.length >=
    CEILING_CONTOUR_MAX_POINTS
  ) {
    throw Error(
      'Достигнут предел: 64 вершины потолочной зоны.'
    );
  }

  if (
    !Number.isInteger(
      edgeIndex
    ) ||
    edgeIndex < 0 ||
    edgeIndex >=
      contour.length
  ) {
    throw Error(
      'Некорректное ребро потолка.'
    );
  }

  const a =
    contour[
      edgeIndex
    ];

  const b =
    contour[
      (
        edgeIndex +
        1
      ) %
      contour.length
    ];

  const x =
    ceilingCoordinateMm(
      Number.isFinite(
        point?.x
      )
        ? point.x
        : (
            a.x +
            b.x
          ) /
          2
    );

  const z =
    ceilingCoordinateMm(
      Number.isFinite(
        point?.z
      )
        ? point.z
        : (
            a.z +
            b.z
          ) /
          2
    );

  if (
    !validPlanCoordinate(x) ||
    !validPlanCoordinate(z)
  ) {
    throw Error(
      'Новая вершина выходит за технический диапазон локальной модели ±1000 м.'
    );
  }

  const nextContour =
    contour.map(
      vertex => ({
        ...vertex,
      })
    );

  nextContour.splice(
    edgeIndex + 1,
    0,
    {
      id:
        nextCeilingVertexId(
          contour
        ),

      x,
      z,
    }
  );

  return ceilingWithContour(
    ceiling,
    nextContour
  );
}


export function removeCeilingContourVertex(
  ceiling,
  vertexIndex
) {
  const contour =
    ceilingContour(
      ceiling
    );

  if (
    contour.length <= 3
  ) {
    throw Error(
      'В потолочной зоне должно оставаться минимум три вершины.'
    );
  }

  if (
    !Number.isInteger(
      vertexIndex
    ) ||
    vertexIndex < 0 ||
    vertexIndex >=
      contour.length
  ) {
    throw Error(
      'Некорректная вершина потолка.'
    );
  }

  return ceilingWithContour(
    ceiling,
    contour.filter(
      (
        _vertex,
        index
      ) =>
        index !==
        vertexIndex
    )
  );
}


/*
 * Transitional rectangle-style
 * corner resize used by the current UI.
 *
 * Kept only for backward compatibility.
 */export function resizeCeilingRectangleVertex(
  ceiling,
  vertexIndex,
  point
) {
  if (
    !Number.isInteger(
      vertexIndex
    ) ||
    vertexIndex < 0 ||
    vertexIndex > 3
  ) {
    throw Error(
      'Некорректная вершина потолка.'
    );
  }

  const px =
    ceilingCoordinateMm(
      point?.x
    );

  const pz =
    ceilingCoordinateMm(
      point?.z
    );

  if (
    !validPlanCoordinate(px) ||
    !validPlanCoordinate(pz)
  ) {
    throw Error(
      'Вершина потолка выходит за технический диапазон локальной модели ±1000 м.'
    );
  }

  const bounds =
    ceilingBounds(
      ceiling
    );

  let x1 =
    ceilingCoordinateMm(
      bounds.minX
    );

  let z1 =
    ceilingCoordinateMm(
      bounds.minZ
    );

  let x2 =
    ceilingCoordinateMm(
      bounds.maxX
    );

  let z2 =
    ceilingCoordinateMm(
      bounds.maxZ
    );

  if (
    vertexIndex === 0
  ) {
    x1 = px;
    z1 = pz;
  }

  if (
    vertexIndex === 1
  ) {
    x2 = px;
    z1 = pz;
  }

  if (
    vertexIndex === 2
  ) {
    x2 = px;
    z2 = pz;
  }

  if (
    vertexIndex === 3
  ) {
    x1 = px;
    z2 = pz;
  }

  const width =
    ceilingCoordinateMm(
      x2 -
      x1
    );

  const depth =
    ceilingCoordinateMm(
      z2 -
      z1
    );

  if (
    !finite(
      width,
      .1,
      100
    ) ||
    !finite(
      depth,
      .1,
      100
    )
  ) {
    throw Error(
      'Размер потолочной зоны после перемещения вершины должен быть 0,1–100 м.'
    );
  }

  return patchCeilingRectangle(
    ceiling,
    {
      x:
        x1,

      z:
        z1,

      width,

      depth,
    }
  );
}

export function newCeiling(id, type = 'drywall') {
  const ceilingType =
    Object.hasOwn(CEILING_TYPES, type)
      ? type
      : 'drywall';

  return {
    id,

    type: ceilingType,

    name:
      ceilingType === 'drywall'
        ? 'Потолок ГКЛ'
        : ceilingType === 'stretch'
          ? 'Натяжной потолок'
          : 'Комбинированный потолок',

    x: .1,
    z: .1,
    width: 3,
    depth: 3,

    contour: [
      { id: 'corner-0', x: .1, z: .1 },
      { id: 'corner-1', x: 3.1, z: .1 },
      { id: 'corner-2', x: 3.1, z: 3.1 },
      { id: 'corner-3', x: .1, z: 3.1 },
    ],

    // Finished underside elevation from floor.
    bottom: 2.7,

    // Existing GKL fields are intentionally kept flat.
    // This preserves the work already started in Codex.
    direction: 'x',
    frameLevels: 1,
    profileHeightMm: 27,

    ...Object.fromEntries(
      spacingFields.map(k => [k, 0])
    ),

    profile: '',
    hanger: '',
    anchor: '',
    connector: '',
    base: '',
    source: '',
    nodes: '',

    maxLayers: 0,
    maxMass: 0,
    extraLoad: 0,

    layers: [
      {
        material: 'ГКЛ',
        thicknessMm: 12.5,
        mass: 0,
        screwStepMm: 0,
      },
    ],

    // Stretch-ceiling specific specification.
    stretch: newStretchSpec(),

    // Explicit composition model for hybrid ceilings.
    assembly:
      ceilingType === 'hybrid'
        ? createCeilingAssembly()
        : null,

    // Mounting nodes for final ceiling equipment.
    mounts: [],

    stages: stageIdsFor(ceilingType).map(newStage),
  };
}

function validateStages(c) {
  if (
    !Array.isArray(c.stages) ||
    c.stages.length > CEILING_STAGES.length
  ) {
    throw Error('Некорректный журнал потолка.');
  }

  return stageIdsFor(c.type).map(id => {
    const s =
      c.stages.find(item => item?.id === id) ||
      newStage(id);

    if (
      !Object.hasOwn(CEILING_STATUS, s.status) ||
      !text(s.person) ||
      !text(s.evidence, 2000) ||
      !text(s.stamp, 80) ||
      !text(s.date, 40)
    ) {
      throw Error('Некорректный этап потолка.');
    }

    if (
      s.status !== 'planned' &&
      (
        !s.person.trim() ||
        !s.evidence.trim() ||
        !s.stamp ||
        !Number.isFinite(Date.parse(s.date))
      )
    ) {
      throw Error(
        'Укажите ответственного и подтверждение выполнения / приёмки.'
      );
    }

    return {
      id,
      status: s.status,
      person: s.person,
      evidence: s.evidence,
      stamp: s.stamp,
      date: s.date,
    };
  });
}

function validateStretch(s) {
  if (
    !s ||
    typeof s !== 'object' ||
    Array.isArray(s)
  ) {
    throw Error(
      'Некорректные данные натяжного потолка.'
    );
  }

  for (
    const k of [
      'membrane',
      'manufacturer',
      'finish',
      'color',
      'profile',
      'base',
    ]
  ) {
    if (!text(s[k])) {
      throw Error(
        'Проверьте материалы натяжного потолка.'
      );
    }
  }

  for (const k of ['source', 'nodes']) {
    if (!text(s[k], 2000)) {
      throw Error(
        'Описание натяжной системы слишком длинное.'
      );
    }
  }

  if (
    !['wall', 'ceiling', 'mixed'].includes(
      s.profileMount
    )
  ) {
    throw Error(
      'Некорректное крепление профиля натяжного потолка.'
    );
  }

  for (
    const k of [
      'perimeterFastenerStepMm',
      'maxPerimeterFastenerStepMm',
    ]
  ) {
    if (!finite(s[k], 0, 3000)) {
      throw Error(
        'Шаг крепления профиля: 0–3000 мм.'
      );
    }
  }

  for (
    const k of [
      'membraneMassKgM2',
      'maxMembraneMassKgM2',
    ]
  ) {
    if (!finite(s[k], 0, 100)) {
      throw Error('Проверьте массу полотна.');
    }
  }

  return { ...s };
}

function validateMounts(value) {
  if (
    !Array.isArray(value) ||
    value.length > 200
  ) {
    throw Error(
      'Допускается до 200 потолочных монтажных точек.'
    );
  }

  const ids = new Set();

  return value.map(m => {
    if (
      !m ||
      !safeId(m.id) ||
      ids.has(m.id)
    ) {
      throw Error(
        'Некорректный идентификатор потолочной монтажной точки.'
      );
    }

    ids.add(m.id);

    if (
      !Object.hasOwn(
        CEILING_MOUNT_KINDS,
        m.kind
      ) ||
      !Object.hasOwn(
        CEILING_MOUNT_BASES,
        m.mountBase
      )
    ) {
      throw Error(
        'Проверьте тип элемента и основание крепления.'
      );
    }

    for (
      const k of [
        'name',
        'deviceId',
        'routeId',
        'support',
        'product',
      ]
    ) {
      if (!text(m[k])) {
        throw Error(
          'Некорректные данные потолочной монтажной точки.'
        );
      }
    }

    for (
      const k of ['source', 'note']
    ) {
      if (!text(m[k], 2000)) {
        throw Error(
          'Описание монтажной точки слишком длинное.'
        );
      }
    }

    if (
      !validPlanCoordinate(m.x) ||
      !validPlanCoordinate(m.z) ||
      !finite(m.loadKg, 0, 1000) ||
      !finite(m.openingMm, 0, 3000)
    ) {
      throw Error(
        'Проверьте координаты, нагрузку и отверстие монтажной точки.'
      );
    }

    return { ...m };
  });
}

export function validateCeilings(value) {
  if (
    !Array.isArray(value) ||
    value.length > 30
  ) {
    throw Error(
      'Допускается до 30 зон потолка.'
    );
  }

  const ids = new Set();

  let elements = 0;

  return value.map(c => {
    if (
      !c ||
      !safeId(c.id) ||
      ids.has(c.id)
    ) {
      throw Error(
        'Некорректный идентификатор потолка.'
      );
    }

    ids.add(c.id);

    if (
      !Object.hasOwn(
        CEILING_TYPES,
        c.type
      )
    ) {
      throw Error(
        'Неизвестный тип потолка.'
      );
    }

    for (
      const k of stringFields
    ) {
      if (!text(c[k])) {
        throw Error(
          'Проверьте название и материалы потолка.'
        );
      }
    }

    for (
      const k of longFields
    ) {
      if (!text(c[k], 2000)) {
        throw Error(
          'Описание системы слишком длинное.'
        );
      }
    }

    const contour =
      validateCeilingContour(
        c
      );

    const bounds =
      polygonBounds(
        contour
      );

    if (
      !bounds ||
      !finite(
        bounds.width,
        .1,
        100
      ) ||
      !finite(
        bounds.depth,
        .1,
        100
      )
    ) {
      throw Error(
        'Размер зоны по габаритам контура должен быть 0,1–100 м.'
      );
    }

    if (
      !validPlanCoordinate(
        bounds.minX
      ) ||
      !validPlanCoordinate(
        bounds.maxX
      ) ||
      !validPlanCoordinate(
        bounds.minZ
      ) ||
      !validPlanCoordinate(
        bounds.maxZ
      ) ||
      !finite(
        c.bottom,
        .1,
        6
      )
    ) {
      throw Error(
        'Контур или отметка потолка выходят за пределы модели.'
      );
    }
    if (
      !['x', 'z'].includes(c.direction) ||
      ![1, 2].includes(c.frameLevels)
    ) {
      throw Error(
        'Некорректная схема каркаса.'
      );
    }

    for (
      const k of spacingFields
    ) {
      if (!finite(c[k], 0, 3000)) {
        throw Error(
          'Шаги и отступы: 0–3000 мм.'
        );
      }
    }

    if (
      !finite(
        c.profileHeightMm,
        1,
        500
      ) ||
      !Number.isInteger(
        c.maxLayers
      ) ||
      !finite(
        c.maxLayers,
        0,
        3
      ) ||
      !finite(
        c.maxMass,
        0,
        500
      ) ||
      !finite(
        c.extraLoad,
        0,
        500
      )
    ) {
      throw Error(
        'Проверьте высоту профиля, слои и нагрузку.'
      );
    }

    if (
      !Array.isArray(c.layers) ||
      c.layers.length < 1 ||
      c.layers.length > 3 ||
      c.layers.some(
        l =>
          !l ||
          !text(l.material) ||
          !finite(
            l.thicknessMm,
            1,
            100
          ) ||
          !finite(
            l.mass,
            0,
            200
          ) ||
          !finite(
            l.screwStepMm,
            0,
            1000
          )
      )
    ) {
      throw Error(
        'Нужно 1–3 слоя с толщиной 1–100 мм.'
      );
    }

    const result =
      Object.fromEntries(
        [
          'id',
          'type',

          ...stringFields,
          ...longFields,
          ...spacingFields,

          'x',
          'z',
          'width',
          'depth',
          'bottom',

          'direction',
          'frameLevels',
          'profileHeightMm',

          'maxLayers',
          'maxMass',
          'extraLoad',
        ].map(
          k => [k, c[k]]
        )
      );

    result.contour =
      contour;

    result.x =
      ceilingCoordinateMm(
        bounds.minX
      );

    result.z =
      ceilingCoordinateMm(
        bounds.minZ
      );

    result.width =
      ceilingCoordinateMm(
        bounds.width
      );

    result.depth =
      ceilingCoordinateMm(
        bounds.depth
      );

    result.layers =
      c.layers.map(
        ({
          material,
          thicknessMm,
          mass,
          screwStepMm,
        }) => ({
          material,
          thicknessMm,
          mass,
          screwStepMm,
        })
      );

    result.stretch =
      validateStretch(
        c.stretch
      );


    result.assembly =
      validateCeilingAssembly(
        c.assembly,
        {
          ...c,

          contour,
        }
      );
    result.mounts =
      validateMounts(
        c.mounts
      );

    result.stages =
      validateStages(c);

    const layout =
      ceilingLayout(result);

    elements +=
      layout.main.length +
      layout.cross.length +
      layout.hangers.length +
      result.mounts.length;

    if (
      elements > 10000
    ) {
      throw Error(
        'Более 10 000 элементов потолка в проекте. Разделите проект.'
      );
    }

    return result;
  });
}

export function updateCeilingStage(ceiling, project, stageId, patch) {
  const index = ceiling.stages.findIndex(stage => stage.id === stageId);
  if (index < 0) throw Error('Этап не найден.');
  const previous = ceiling.stages[index];
  const next = { ...previous, ...patch };
  const stamp = ceilingStamp(ceiling, project);
  if (Object.hasOwn(patch, 'status') && next.status !== 'planned') {
    if (!next.person.trim() || !next.evidence.trim()) throw Error('Укажите ответственного и подтверждение выполнения / приёмки.');
    if (ceiling.stages.slice(0, index).some(stage => stage.status !== 'accepted' || stage.stamp !== stamp))
      throw Error('Сначала примите предыдущие этапы по текущей версии проекта.');
    if (next.status === 'accepted') {
      if (previous.status !== 'done' || previous.stamp !== stamp) throw Error('Сначала зафиксируйте выполнение по текущей версии проекта.');
      if (ceilingChecks(ceiling, project).length) throw Error('Перед приёмкой устраните замечания потолочной системы.');
    }
    next.stamp = stamp;
    next.date = new Date().toISOString();
  } else {
    next.status = 'planned';
    next.stamp = '';
    next.date = '';
  }
  return ceiling.stages.map((stage, i) => i < index ? stage : i === index ? next : {
    ...stage, status: 'planned', stamp: '', date: '',
  });
}

export function ceilingStamp(
  c,
  project
) {
  const {
    stages,
    x: _derivedX,
    z: _derivedZ,
    width: _derivedWidth,
    depth: _derivedDepth,
    ...spec
  } = c;

  void stages;
  void _derivedX;
  void _derivedZ;
  void _derivedWidth;
  void _derivedDepth;

  const s =
    JSON.stringify([
      spec,
      project.geometry,
      project.routes,
      project.devices,

      (
        project.ceilings ||
        []
      )
        .filter(
          item =>
            item.id !== c.id
        )
        .map(
          ({
            stages,
            ...item
          }) => {
            void stages;

            return item;
          }
        ),
    ], (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);

  let a = 2166136261;
  let b = 5381;

  for (
    let i = 0;
    i < s.length;
    i++
  ) {
    a = Math.imul(
      a ^ s.charCodeAt(i),
      16777619
    );

    b =
      Math.imul(
        b,
        33
      ) ^
      s.charCodeAt(i);
  }

  return (
    (a >>> 0).toString(16) +
    '-' +
    (b >>> 0).toString(16)
  );
}

function positions(
  length,
  step,
  edge
) {
  const start =
    Math.min(
      edge,
      length / 2
    );

  const end =
    length - start;

  const n =
    Math.ceil(
      (end - start) /
      step
    );

  if (n > 3000) {
    return null;
  }

  return n
    ? Array.from(
        {
          length:
            n + 1,
        },
        (_, i) =>
          start +
          (
            (end - start) *
            i
          ) /
          n
      )
    : [
        length / 2,
      ];
}

export const ceilingThickness =
  c =>
    ceilingUsesDrywall(c)
      ? c.layers.reduce(
          (
            sum,
            l
          ) =>
            sum +
            l.thicknessMm,
          0
        ) /
        1000
      : 0;

export function ceilingLayout(c) {
  const contour =
    ceilingContour(c);

  const bounds =
    ceilingBounds(c);

  const perimeter =
    contour.length >= 2
      ? contour.map(
          (
            point,
            index
          ) => {
            const next =
              contour[
                (
                  index +
                  1
                ) %
                contour.length
              ];

            return [
              [
                point.x,
                point.z,
              ],
              [
                next.x,
                next.z,
              ],
            ];
          }
        )
      : [];

  const empty =
    reason => ({
      main: [],
      cross: [],
      hangers: [],
      connectors: 0,
      perimeter,
      reason,
    });

  if (
    !ceilingUsesDrywall(c)
  ) {
    return empty('');
  }

  if (
    !bounds ||
    bounds.width <= 0 ||
    bounds.depth <= 0
  ) {
    return empty(
      'Контур потолочной зоны не имеет рабочей площади.'
    );
  }

  if (
    [
      c.mainStepMm,
      c.crossStepMm,
      c.hangerStepMm,
    ].some(
      v => v < 50
    ) ||
    c.edgeMm <= 0
  ) {
    return empty(
      'Для схемы ГКЛ задайте шаги от 50 мм и положительный отступ. Это предел детализации, не норматив.'
    );
  }

  const mainAxis =
    c.direction === 'x'
      ? 'x'
      : 'z';

  const crossAxis =
    mainAxis === 'x'
      ? 'z'
      : 'x';

  const across =
    mainAxis === 'x'
      ? bounds.depth
      : bounds.width;

  const along =
    mainAxis === 'x'
      ? bounds.width
      : bounds.depth;

  const acrossOrigin =
    mainAxis === 'x'
      ? bounds.minZ
      : bounds.minX;

  const alongOrigin =
    mainAxis === 'x'
      ? bounds.minX
      : bounds.minZ;

  const rowsLocal =
    positions(
      across,
      c.mainStepMm /
        1000,
      c.edgeMm /
        1000
    );

  const colsLocal =
    positions(
      along,
      c.crossStepMm /
        1000,
      c.edgeMm /
        1000
    );

  const hooksLocal =
    positions(
      along,
      c.hangerStepMm /
        1000,
      c.edgeMm /
        1000
    );

  if (
    !rowsLocal ||
    !colsLocal ||
    !hooksLocal ||
    rowsLocal.length *
      (
        hooksLocal.length +
        colsLocal.length
      ) >
      3000
  ) {
    return empty(
      'Более 3000 подвесов и пересечений на зону. Разделите зону или уточните шаги.'
    );
  }

  const rows =
    rowsLocal.map(
      value =>
        acrossOrigin +
        value
    );

  const cols =
    colsLocal.map(
      value =>
        alongOrigin +
        value
    );

  const hooks =
    hooksLocal.map(
      value =>
        alongOrigin +
        value
    );

  const alongMin =
    mainAxis === 'x'
      ? bounds.minX
      : bounds.minZ;

  const alongMax =
    mainAxis === 'x'
      ? bounds.maxX
      : bounds.maxZ;

  const acrossMin =
    mainAxis === 'x'
      ? bounds.minZ
      : bounds.minX;

  const acrossMax =
    mainAxis === 'x'
      ? bounds.maxZ
      : bounds.maxX;


  const innerContour = ceilingAssemblyMetrics(c)?.innerContour;
  const clipFrame = (axis, fixed, min, max) => {
    const outer = clipAxisAlignedLineToPolygon(contour, axis, fixed, min, max);
    if (!innerContour) return outer;
    const holes = clipAxisAlignedLineToPolygon(innerContour, axis, fixed, min, max);
    return outer.flatMap(segment => {
      let intervals = [[Math.min(segment[0][axis], segment[1][axis]), Math.max(segment[0][axis], segment[1][axis])]];
      for (const hole of holes) {
        const lo = Math.min(hole[0][axis], hole[1][axis]), hi = Math.max(hole[0][axis], hole[1][axis]);
        intervals = intervals.flatMap(([a, b]) => hi <= a || lo >= b ? [[a, b]] : [[a, Math.min(b, lo)], [Math.max(a, hi), b]].filter(([x, y]) => y - x > 1e-8));
      }
      return intervals.map(([a, b]) => axis === 'x' ? [{ x: a, z: fixed }, { x: b, z: fixed }] : [{ x: fixed, z: a }, { x: fixed, z: b }]);
    });
  };

  const asArraySegment =
    segment =>
      segment.map(
        point => [
          point.x,
          point.z,
        ]
      );


  const main =
    rows.flatMap(
      fixed =>
        clipFrame(
          mainAxis,
          fixed,
          alongMin,
          alongMax
        ).map(
          asArraySegment
        )
    );


  const cross =
    cols.flatMap(
      fixed =>
        clipFrame(
          crossAxis,
          fixed,
          acrossMin,
          acrossMax
        ).map(
          asArraySegment
        )
    );


  const hangerPoint =
    (
      alongCoordinate,
      acrossCoordinate
    ) =>
      mainAxis === 'x'
        ? [
            alongCoordinate,
            acrossCoordinate,
          ]
        : [
            acrossCoordinate,
            alongCoordinate,
          ];


  const hangers =
    rows.flatMap(
      acrossCoordinate =>
        hooks
          .map(
            alongCoordinate =>
              hangerPoint(
                alongCoordinate,
                acrossCoordinate
              )
          )
          .filter(
            ([x, z]) =>
              (!innerContour || !pointInPolygon({ x, z }, innerContour)) && pointInPolygon(
                {
                  x,
                  z,
                },
                contour,
                {
                  includeBoundary:
                    false,
                }
              )
          )
    );


  let connectors = 0;

  for (
    const mainSegment of
    main
  ) {
    for (
      const crossSegment of
      cross
    ) {
      if (
        segmentsIntersect2D(
          mainSegment[0],
          mainSegment[1],
          crossSegment[0],
          crossSegment[1],
          {
            includeBoundary:
              false,
          }
        )
      ) {
        connectors++;
      }
    }
  }


  return {
    main,
    cross,
    hangers,
    connectors,
    perimeter,
    reason: '',
  };
}

function intersects(
  a,
  b,
  min,
  max
) {
  let lo = 0;
  let hi = 1;

  for (
    let i = 0;
    i < 3;
    i++
  ) {
    const d =
      b[i] -
      a[i];

    if (
      Math.abs(d) <
      1e-10
    ) {
      if (
        a[i] < min[i] ||
        a[i] > max[i]
      ) {
        return false;
      }
    } else {
      let t =
        (
          min[i] -
          a[i]
        ) /
        d;

      let u =
        (
          max[i] -
          a[i]
        ) /
        d;

      if (t > u) {
        [
          t,
          u,
        ] = [
          u,
          t,
        ];
      }

      lo =
        Math.max(
          lo,
          t
        );

      hi =
        Math.min(
          hi,
          u
        );

      if (lo > hi) {
        return false;
      }
    }
  }

  return true;
}

function contains(
  room,
  x,
  z
) {
  let inside =
    false;

  for (
    const [
      [ax, az],
      [bx, bz],
    ] of room.boundary
  ) {
    if (
      (
        az > z
      ) !==
        (
          bz > z
        ) &&
      x <
        (
          (
            bx -
            ax
          ) *
          (
            z -
            az
          )
        ) /
          (
            bz -
            az
          ) +
          ax
    ) {
      inside =
        !inside;
    }
  }

  return inside;
}


function roomContainsPoint(
  room,
  point
) {
  if (
    contains(
      room,
      point.x,
      point.z
    )
  ) {
    return true;
  }

  return room.boundary.some(
    (
      [
        [ax, az],
        [bx, bz],
      ]
    ) =>
      pointOnSegment(
        point,
        {
          x: ax,
          z: az,
        },
        {
          x: bx,
          z: bz,
        },
        1e-8
      )
  );
}


function roomContainsCeilingContour(
  room,
  contour
) {
  if (
    !Array.isArray(contour) ||
    contour.length < 3
  ) {
    return false;
  }

  const points =
    contour.map(
      point => ({
        x: point.x,
        z: point.z,
      })
    );


  /*
   * Every ceiling vertex must be
   * inside the room or directly on
   * its boundary.
   */
  if (
    !points.every(
      point =>
        roomContainsPoint(
          room,
          point
        )
    )
  ) {
    return false;
  }


  /*
   * A concave room can have all
   * polygon vertices inside while
   * one ceiling edge passes through
   * a recess / void.
   *
   * Therefore each ceiling edge is
   * also checked against the room.
   */
  for (
    let index = 0;
    index < points.length;
    index++
  ) {
    const a =
      points[index];

    const b =
      points[
        (
          index +
          1
        ) %
        points.length
      ];

    const middle = {
      x:
        (
          a.x +
          b.x
        ) /
        2,

      z:
        (
          a.z +
          b.z
        ) /
        2,
    };

    if (
      !roomContainsPoint(
        room,
        middle
      )
    ) {
      return false;
    }


    for (
      const [
        [rx1, rz1],
        [rx2, rz2],
      ] of room.boundary
    ) {
      if (
        segmentsIntersect2D(
          a,
          b,
          {
            x: rx1,
            z: rz1,
          },
          {
            x: rx2,
            z: rz2,
          },
          {
            includeBoundary:
              false,
          }
        )
      ) {
        return false;
      }
    }
  }

  return true;
}

function drywallChecks(c) {
  if (
    !ceilingUsesDrywall(c)
  ) {
    return [];
  }

  const issues = [];

  const layout =
    ceilingLayout(c);

  if (
    layout.reason
  ) {
    issues.push(
      layout.reason
    );
  }

  for (
    const [
      k,
      label,
    ] of [
      [
        'base',
        'основание',
      ],
      [
        'profile',
        'марку профиля',
      ],
      [
        'hanger',
        'тип подвеса',
      ],
      [
        'anchor',
        'крепление к основанию',
      ],
      [
        'connector',
        'соединители',
      ],
      [
        'source',
        'документ, редакцию и страницу системы',
      ],
      [
        'nodes',
        'узлы примыкания, стыки и доступ',
      ],
    ]
  ) {
    if (
      !c[k].trim()
    ) {
      issues.push(
        'ГКЛ: укажите ' +
        label +
        '.'
      );
    }
  }

  for (
    const [
      k,
      max,
      label,
    ] of [
      [
        'mainStepMm',
        'maxMainStepMm',
        'Шаг основных профилей',
      ],
      [
        'crossStepMm',
        'maxCrossStepMm',
        'Шаг несущих профилей',
      ],
      [
        'hangerStepMm',
        'maxHangerStepMm',
        'Шаг подвесов',
      ],
      [
        'edgeMm',
        'maxEdgeMm',
        'Отступ от края',
      ],
    ]
  ) {
    if (!c[max]) {
      issues.push(
        'ГКЛ: ' +
        label +
        ' — не задан предел из документации.'
      );
    } else if (
      c[k] >
      c[max]
    ) {
      issues.push(
        'ГКЛ: ' +
        label +
        ' превышает введённый предел.'
      );
    }
  }

  if (
    !c.maxLayers
  ) {
    issues.push(
      'ГКЛ: не задано допустимое количество слоёв.'
    );
  } else if (
    c.layers.length >
    c.maxLayers
  ) {
    issues.push(
      'ГКЛ: количество слоёв превышает введённый предел.'
    );
  }

  if (
    c.layers.some(
      l =>
        !l.material.trim() ||
        !l.mass ||
        !l.screwStepMm
    )
  ) {
    issues.push(
      'ГКЛ: укажите материал, массу и шаг крепежа каждого слоя.'
    );
  }

  const mass =
    c.layers.reduce(
      (
        sum,
        l
      ) =>
        sum +
        l.mass,
      0
    ) +
    c.extraLoad;

  if (
    !c.maxMass
  ) {
    issues.push(
      'ГКЛ: не задана допустимая распределённая нагрузка.'
    );
  } else if (
    mass >
    c.maxMass
  ) {
    issues.push(
      'ГКЛ: масса обшивки и дополнительная нагрузка превышают введённый предел.'
    );
  }

  if (
    2 *
      c.edgeMm /
      1000 >=
    Math.min(
      c.width,
      c.depth
    )
  ) {
    issues.push(
      'ГКЛ: отступ от края слишком велик для этой зоны.'
    );
  }

  return issues;
}

function stretchChecks(c) {
  if (
    !ceilingUsesStretch(c)
  ) {
    return [];
  }

  const issues = [];
  const s =
    c.stretch;

  for (
    const [
      k,
      label,
    ] of [
      [
        'membrane',
        'тип / материал полотна',
      ],
      [
        'profile',
        'профиль / багет',
      ],
      [
        'base',
        'основание крепления профиля',
      ],
      [
        'source',
        'документ, редакцию и страницу системы',
      ],
      [
        'nodes',
        'узлы примыканий, ниш, проходок и доступа',
      ],
    ]
  ) {
    if (
      !s[k].trim()
    ) {
      issues.push(
        'Натяжной потолок: укажите ' +
        label +
        '.'
      );
    }
  }

  if (
    !s.maxPerimeterFastenerStepMm
  ) {
    issues.push(
      'Натяжной потолок: не задан предельный шаг крепления профиля из документации.'
    );
  } else if (
    s.perimeterFastenerStepMm >
    s.maxPerimeterFastenerStepMm
  ) {
    issues.push(
      'Натяжной потолок: шаг крепления профиля превышает введённый предел.'
    );
  }

  if (
    !s.maxMembraneMassKgM2
  ) {
    issues.push(
      'Натяжной потолок: не задана допустимая масса полотна из документации.'
    );
  } else if (
    s.membraneMassKgM2 >
    s.maxMembraneMassKgM2
  ) {
    issues.push(
      'Натяжной потолок: масса полотна превышает введённый предел.'
    );
  }

  return issues;
}

function mountChecks(
  c,
  project
) {
  const issues = [];

  const electrical =
    new Set([
      'light',
      'chandelier',
      'track',
    ]);

  for (
    const m of c.mounts
  ) {
    const label =
      m.name.trim() ||
      CEILING_MOUNT_KINDS[
        m.kind
      ];

    if (
      !ceilingContainsPoint(
        c,
        {
          x: m.x,
          z: m.z,
        }
      )
    ) {
      issues.push(
        'Монтажная точка «' +
        label +
        '» находится за пределами зоны потолка.'
      );
    }

    if (
      !m.support.trim()
    ) {
      issues.push(
        'Монтажная точка «' +
        label +
        '»: укажите закладную / платформу / крепёжное решение.'
      );
    }

    if (
      !m.source.trim()
    ) {
      issues.push(
        'Монтажная точка «' +
        label +
        '»: укажите источник или узел монтажного решения.'
      );
    }

    if (
      electrical.has(
        m.kind
      ) &&
      !m.deviceId
    ) {
      issues.push(
        'Монтажная точка «' +
        label +
        '»: свяжите её со светильником в электрике.'
      );
    }

    if (
      m.deviceId
    ) {
      const device =
        project.devices?.find(
          item =>
            item.id ===
            m.deviceId
        );

      if (!device) {
        issues.push(
          'Монтажная точка «' +
          label +
          '»: связанный электрический прибор не найден.'
        );
      } else if (
        electrical.has(
          m.kind
        ) &&
        device.type !==
          'light'
      ) {
        issues.push(
          'Монтажная точка «' +
          label +
          '» должна быть связана с прибором типа «Светильник».'
        );
      }
    }

    if (
      m.routeId &&
      !project.routes?.some(
        route =>
          route.id ===
          m.routeId
      )
    ) {
      issues.push(
        'Монтажная точка «' +
        label +
        '»: связанная трасса не найдена.'
      );
    }
  }

  return issues;
}

const MODEL_GRID_M =
  0.001;


/*
 * Pure numerical tolerance caused by
 * quantizing editable X/Z coordinates
 * to the 1 mm model grid.
 *
 * This is NOT a construction tolerance.
 */
const MODEL_QUANTIZATION_EPSILON_M =
  Math.SQRT2 *
    MODEL_GRID_M /
    2 +
  1e-9;


function wallFootprint(
  wall,
  clearance = 0
) {
  const dx =
    Number(wall.x2) -
    Number(wall.x1);

  const dz =
    Number(wall.z2) -
    Number(wall.z1);

  const length =
    Math.hypot(
      dx,
      dz
    );

  const safeClearance =
    Number.isFinite(
      Number(clearance)
    )
      ? Math.max(
          0,
          Number(clearance)
        )
      : 0;

  const halfThickness =
    Math.max(
      0,
      Number(
        wall.thickness
      ) /
        2 -
        safeClearance
    );

  if (
    !Number.isFinite(length) ||
    length <= 1e-9 ||
    !Number.isFinite(
      halfThickness
    ) ||
    halfThickness <= 0
  ) {
    return null;
  }

  const nx =
    (
      -dz /
      length
    ) *
    halfThickness;

  const nz =
    (
      dx /
      length
    ) *
    halfThickness;

  return [
    {
      x:
        wall.x1 +
        nx,

      z:
        wall.z1 +
        nz,
    },

    {
      x:
        wall.x2 +
        nx,

      z:
        wall.z2 +
        nz,
    },

    {
      x:
        wall.x2 -
        nx,

      z:
        wall.z2 -
        nz,
    },

    {
      x:
        wall.x1 -
        nx,

      z:
        wall.z1 -
        nz,
    },
  ];
}

export function ceilingChecks(
  c,
  project,
  rooms =
    measureRooms(
      project.geometry
    )
) {
  const issues = [];

  const thickness =
    ceilingThickness(c);

  const top =
    ceilingUsesDrywall(c)
      ? c.bottom +
        thickness +
        (
          c.profileHeightMm *
          c.frameLevels
        ) /
          1000
      : c.bottom;

  if (
    top >=
    project.geometry.height
  ) {
    issues.push(
      'Потолочная система не помещается под базовым перекрытием.'
    );
  }

  const contour =
    ceilingContour(c);

  if (
    !rooms.rooms.some(
      room =>
        roomContainsCeilingContour(
          room,
          contour
        )
    )
  ) {
    issues.push(
      'Зона не размещена целиком в одном распознанном помещении. Уточните границы.'
    );
  }

  if (
    project.geometry.walls.some(
      wall => {
        const footprint =
          wallFootprint(
            wall,
            MODEL_QUANTIZATION_EPSILON_M
          );

        return (
          footprint &&
          polygonsOverlap(
            contour,
            footprint
          )
        );
      }
    )
  ) {
    issues.push(
      'Зона пересекает стену: уточните её границы.'
    );
  }

  for (
    const other of
      project.ceilings ||
      []
  ) {
    if (
      other.id !==
        c.id &&
      polygonsOverlap(
        ceilingContour(c),
        ceilingContour(other)
      )
    ) {
      issues.push(
        'Зона перекрывается с «' +
        other.name +
        '».'
      );
    }
  }

  issues.push(
    ...drywallChecks(c),
    ...stretchChecks(c),
    ...mountChecks(
      c,
      project
    )
  );

  const finishThickness =
    Math.max(
      thickness,
      ceilingUsesStretch(c)
        ? .002
        : .001
    );

  for (
    const r of
      project.routes ||
      []
  ) {
    const radius =
      (
        r.diameterMm ||
        0
      ) /
      2000;

    if (
      r.points.some(
        (
          p,
          i
        ) =>
          i &&
          segmentHitsCeiling(r.points[i - 1], p, contour, c.bottom - .001, c.bottom + finishThickness, radius) &&
          intersects(
            r.points[
              i - 1
            ],
            p,
            [
              c.x -
                radius,
              c.bottom -
                radius -
                .001,
              c.z -
                radius,
            ],
            [
              c.x +
                c.width +
                radius,
              c.bottom +
                finishThickness +
                radius,
              c.z +
                c.depth +
                radius,
            ]
          )
      )
    ) {
      issues.push(
        'Финишная плоскость потолка пересекает трассу «' +
        r.name +
        '». Проверьте проходку и узел.'
      );
    }
  }

  return issues;
}

export function ceilingSummary(
  c,
  project,
  rooms
) {
  const layout =
    ceilingLayout(c);

  const stamp =
    ceilingStamp(
      c,
      project
    );

  const length =
    lines =>
      lines.reduce(
        (
          sum,
          [a, b]
        ) =>
          sum +
          Math.hypot(
            b[0] -
              a[0],
            b[1] -
              a[1]
          ),
        0
      );

  return {
    type: c.type,

    layout,

    issues:
      ceilingChecks(
        c,
        project,
        rooms
      ),

    area:
      ceilingArea(c),

    perimeter:
      ceilingPerimeter(c),

    thickness:
      ceilingThickness(c),

    drop:
      project.geometry.height -
      c.bottom,

    mainLength:
      length(
        layout.main
      ),

    crossLength:
      length(
        layout.cross
      ),

    mountCount:
      c.mounts.length,

    stages:
      c.stages.map(
        s => ({
          ...s,

          stale:
            s.status !==
              'planned' &&
            s.stamp !==
              stamp,
        })
      ),
  };
}
