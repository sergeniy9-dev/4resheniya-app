import { measureProjectFloor } from './surfaceCommands.js';
import {floorRouteBindingReports,FLOOR_BINDING_LIMITS} from './floorRouteBinding.js';
import { deviceProductLabel } from './deviceProduct.js';
import { wallFinishQuantities } from './wallFinishQuantities.js';
import { SYSTEMS, routeLength } from './workspaceModel.js';
import { DEVICE_TYPES } from './electricalModel.js';
import {routePurposeLabel} from './engineeringSystems.js';
import {partitionFrameReport} from './partitionFrame.js';
import {
  CEILING_TYPES,
  CEILING_MOUNT_KINDS,
  ceilingAssemblyMetrics,
  ceilingArea,
  ceilingLayout,
  ceilingPerimeter,
} from './ceilingSystem.js';

const numeric = value =>
  Number.isFinite(value) ? value : 0;

const clean = value =>
  typeof value === 'string'
    ? value.trim()
    : '';

const safeRate = value =>
  Math.max(0, numeric(value));

const validPoints = route =>
  (route.points || []).filter(
    point =>
      Array.isArray(point) &&
      point.length === 3 &&
      point.every(Number.isFinite)
  );

const measuredLength = route =>
  routeLength({
    points: validPoints(route),
  });

const linesLength = lines =>
  (lines || []).reduce(
    (sum, [a, b]) =>
      sum +
      Math.hypot(
        numeric(b?.[0]) -
          numeric(a?.[0]),
        numeric(b?.[1]) -
          numeric(a?.[1])
      ),
    0
  );

function warning(
  list,
  code,
  message,
  source
) {
  list.push({
    code,
    message,
    source,
  });
}

function quantityItem({
  id,
  groupKey,
  section,
  kind,
  name,
  unit,
  quantity,
  material = '',
  thicknessMm,
  rateKey = null,
  note = '',
  source,
}) {
  return {
    id,
    groupKey,
    section,
    kind,
    name,
    unit,
    quantity:
      Math.max(
        0,
        numeric(quantity)
      ),
    material:
      clean(material),
    ...(Number.isFinite(
      thicknessMm
    )
      ? { thicknessMm }
      : {}),
    rateKey,
    note,
    source,
  };
}

function ceilingSource(
  ceiling,
  extra = {}
) {
  return {
    entityType: 'ceiling',
    entityId: ceiling.id,
    entityName: ceiling.name,
    ...extra,
  };
}

function mountSource(
  ceiling,
  mount
) {
  return {
    entityType:
      'ceilingMount',
    entityId: mount.id,
    entityName:
      mount.name ||
      CEILING_MOUNT_KINDS[
        mount.kind
      ] ||
      mount.kind,
    parentType:
      'ceiling',
    parentId: ceiling.id,
    parentName:
      ceiling.name,
  };
}

function addSurfaceItems(
  project,
  items,
  warnings
) {
  const geometry =
    project.geometry || {
      height: 0,
      walls: [],
      openings: [],
    };

  const walls =
    geometry.walls || [];

  const xs = walls.flatMap(
    wall => [
      numeric(wall.x1),
      numeric(wall.x2),
    ]
  );

  const zs = walls.flatMap(
    wall => [
      numeric(wall.z1),
      numeric(wall.z2),
    ]
  );

  const minX =
    xs.length
      ? Math.min(...xs)
      : 0;

  const maxX =
    xs.length
      ? Math.max(...xs)
      : 0;

  const minZ =
    zs.length
      ? Math.min(...zs)
      : 0;

  const maxZ =
    zs.length
      ? Math.max(...zs)
      : 0;

  const bounds = {
    minX,
    maxX,
    minZ,
    maxZ,
    width: maxX - minX,
    depth: maxZ - minZ,
  };

  const height =
    Math.max(
      0,
      numeric(
        geometry.height
      )
    );

  const wallLength =
    walls.reduce(
      (sum, wall) =>
        sum +
        Math.hypot(
          numeric(wall.x2) -
            numeric(wall.x1),
          numeric(wall.z2) -
            numeric(wall.z1)
        ),
      0
    );

  const openingArea =
    (
      geometry.openings || []
    )
      .filter(opening =>
        walls.some(
          wall =>
            wall.id ===
            opening.wallId
        )
      )
      .reduce(
        (sum, opening) =>
          sum +
          Math.max(
            0,
            numeric(
              opening.width
            )
          ) *
            Math.max(
              0,
              numeric(
                opening.height
              )
            ),
        0
      );

  const roomMeasurement =
    measureProjectFloor(project);

  const floorArea =
    !roomMeasurement.reason
      ? roomMeasurement.area
      : bounds.width *
        bounds.depth;

  const wallArea =
    Math.max(
      0,
      wallLength *
        height *
        2 -
        openingArea * 2
    );

  const floorNote =
    !roomMeasurement.reason
      ? 'По замкнутым помещениям по внутренним граням стен, без дворов и повторного учёта вложенных контуров.'
      : 'Прямоугольная оценка по габариту плана: ' +
        roomMeasurement.reason;

  const finishes =
    project.finishes || {};

  const assignedFinishes = wallFinishQuantities(project);
  warnings.push(...assignedFinishes.warnings);
  const assignedArea = assignedFinishes.rows.reduce((sum, row) => sum + row.area, 0);

  const surfaces = [
    {
      id: 'floor',
      name:
        'Чистовая отделка пола',
      quantity: floorArea,
      note: floorNote,
    },
    {
      id: 'wall',
      name:
        'Чистовая отделка стен',
      quantity: Math.max(0, wallArea - assignedArea),
      note:
        'Две стороны стен по осям минус проёмы с обеих сторон и отдельно назначенные поверхности. Остаточная оценка без откосов и поправок на пересечения.',
    },
    {
      id: 'ceiling',
      name:
        'Чистовая отделка потолка',
      quantity: floorArea,
      note:
        'Поверхность отделки. Не является количеством конструкции ГКЛ или натяжного потолка.',
    },
  ];

  for (const surface of surfaces) {
    const finish =
      finishes[surface.id] ||
      {};

    items.push(
      quantityItem({
        id:
          'surface-' +
          surface.id,
        groupKey:
          'surface:' +
          surface.id,
        section: 'finish',
        kind: 'surface',
        name: surface.name,
        unit: 'м²',
        quantity:
          surface.quantity,
        material:
          finish.material,
        thicknessMm:
          Math.max(
            0,
            numeric(
              finish.thicknessMm
            )
          ),
        rateKey:
          surface.id,
        note: surface.note,
        source: {
          entityType:
            'projectGeometry',
          entityId:
            surface.id,
        },
      })
    );
  }

  for (const { face, assignment, area } of assignedFinishes.rows) {
    items.push(quantityItem({
      id: 'wall-finish-' + face.id,
      groupKey: 'wall-finish:' + face.id,
      section: 'finish', kind: 'surface',
      name: `${face.roomName} · ${face.wallId} · ${assignment.zone === 'lower' ? 'нижняя зона' : assignment.zone === 'upper' ? 'верхняя зона' : 'отделка'} · ${assignment.heightM} м`,
      unit: 'м²', quantity: area, material: assignment.material,
      rateKey: 'wall',
      note: 'Индивидуальная грань помещения с вычетом проёмов. Общая ставка стен; без раскроя, запаса и откосов.' + (assignment.texture ? ` Образец: ${assignment.texture.name}. Источник: ${assignment.texture.source}. Изображение не подтверждает характеристики материала.` : ''),
      source: { entityType: 'wallFace', entityId: face.id, entityName: face.roomName },
    }));
  }

  return {
    geometry,
    bounds,
    height,
    wallLength,
    openingArea,
    roomMeasurement,
    floorArea,
    wallArea,
    floorNote,
  };
}

function addRouteItems(
  project,
  items
) {
  const routes =
    project.routes || [];

  for (const route of routes) {
    const system =
      SYSTEMS.find(
        candidate =>
          candidate.kinds.includes(
            route.kind
          )
      );

    const systemId =
      system?.id || 'other';

    const systemName =
      system?.name ||
      'Прочие трассы';

    items.push(
      quantityItem({
        id:
          'route-' +
          route.id,
        groupKey:
          'route:' +
          systemId +
          (route.purpose ? ':' + route.purpose : ''),
        section:
          'engineering',
        kind: 'route',
        name: route.purpose ? routePurposeLabel(route) : systemName,
        unit: 'м',
        quantity:
          measuredLength(
            route
          ),
        material:
          route.material,
        rateKey:
          systemId ===
          'other'
            ? null
            : systemId,
        note:
          'Геометрическая длина трассы без автоматически добавленного монтажного запаса.',
        source: {
          entityType:
            'route',
          entityId:
            route.id,
          entityName:
            route.name,
        },
      })
    );
  }

  return routes;
}

function addDeviceItems(
  project,
  items
) {
  const devices =
    project.devices || [];

  for (const device of devices) {
    // A retained equipment port is a logical endpoint, not a second socket.
    if(device.equipmentId)continue;
    items.push(
      quantityItem({
        id:
          'device-' +
          device.id,
        groupKey:
          'device:' +
          device.type,
        section:
          'electrical',
        kind: 'equipment',
        name:
          DEVICE_TYPES[
            device.type
          ] ||
          device.type,
        unit: 'шт.',
        quantity: 1,
        material: deviceProductLabel(device),
        note:
          'Один физический прибор из электрической модели.' + (device.product ? ` ${device.product.supply === 'custom' ? 'Изготовление на заказ' : 'Каталожное изделие'}; источник: ${device.product.source}. Подбор требует проверки монтажа.` : ' Изделие не подобрано.'),
        source: {
          entityType:
            'device',
          entityId:
            device.id,
          entityName:
            device.name,
        },
      })
    );
  }

  return devices;
}

function addDrywallItems(
  ceiling,
  items,
  warnings
) {
  const area =
    ceilingArea(
      ceiling
    );

  items.push(
    quantityItem({
      id:
        ceiling.id +
        '-drywall-area',
      groupKey:
        'ceiling:drywall:area',
      section: 'ceiling',
      kind:
        'construction-area',
      name:
        'Потолочная система ГКЛ · площадь',
      unit: 'м²',
      quantity: area,
      note:
        'Чистая геометрическая площадь зоны без запаса и отходов.',
      source:
        ceilingSource(
          ceiling
        ),
    })
  );

  for (
    let index = 0;
    index <
    (ceiling.layers || [])
      .length;
    index++
  ) {
    const layer =
      ceiling.layers[index];

    const material =
      clean(layer.material);

    if (!material) {
      warning(
        warnings,
        'CEILING_LAYER_MATERIAL_MISSING',
        'В потолке «' +
          ceiling.name +
          '» не задан материал слоя ' +
          (index + 1) +
          '.',
        ceilingSource(
          ceiling,
          {
            layer:
              index + 1,
          }
        )
      );
    }

    items.push(
      quantityItem({
        id:
          ceiling.id +
          '-layer-' +
          index,
        groupKey:
          'ceiling:drywall:layer:' +
          (material ||
            'unknown') +
          ':' +
          numeric(
            layer.thicknessMm
          ),
        section:
          'ceiling',
        kind:
          'material',
        name:
          'Обшивка ГКЛ · слой ' +
          (index + 1),
        unit: 'м²',
        quantity: area,
        material:
          material ||
          'Не задан',
        thicknessMm:
          numeric(
            layer.thicknessMm
          ),
        note:
          'Чистая площадь слоя без коэффициента отходов.',
        source:
          ceilingSource(
            ceiling,
            {
              layer:
                index + 1,
            }
          ),
      })
    );
  }

  const layout =
    ceilingLayout(ceiling);

  if (layout.reason) {
    warning(
      warnings,
      'CEILING_FRAME_UNRESOLVED',
      'Каркас потолка «' +
        ceiling.name +
        '» не включён в количественный расчёт: ' +
        layout.reason,
      ceilingSource(
        ceiling
      )
    );

    return;
  }

  const profile =
    clean(
      ceiling.profile
    );

  if (!profile) {
    warning(
      warnings,
      'CEILING_PROFILE_MISSING',
      'Для потолка «' +
        ceiling.name +
        '» не задан профиль ГКЛ.',
      ceilingSource(
        ceiling
      )
    );
  }

  items.push(
    quantityItem({
      id:
        ceiling.id +
        '-main-profile',
      groupKey:
        'ceiling:drywall:main:' +
        (profile ||
          'unknown'),
      section: 'ceiling',
      kind: 'material',
      name:
        'Профиль ГКЛ · основные линии',
      unit: 'м',
      quantity:
        linesLength(
          layout.main
        ),
      material:
        profile ||
        'Не задан',
      note:
        'Длина рассчитана из фактической раскладки ceilingLayout().',
      source:
        ceilingSource(
          ceiling,
          {
            calculation:
              'ceilingLayout.main',
          }
        ),
    })
  );

  items.push(
    quantityItem({
      id:
        ceiling.id +
        '-cross-profile',
      groupKey:
        'ceiling:drywall:cross:' +
        (profile ||
          'unknown'),
      section: 'ceiling',
      kind: 'material',
      name:
        'Профиль ГКЛ · поперечные линии',
      unit: 'м',
      quantity:
        linesLength(
          layout.cross
        ),
      material:
        profile ||
        'Не задан',
      note:
        'Длина рассчитана из фактической раскладки ceilingLayout().',
      source:
        ceilingSource(
          ceiling,
          {
            calculation:
              'ceilingLayout.cross',
          }
        ),
    })
  );

  const hanger =
    clean(
      ceiling.hanger
    );

  if (!hanger) {
    warning(
      warnings,
      'CEILING_HANGER_MISSING',
      'Для потолка «' +
        ceiling.name +
        '» не задан тип подвеса.',
      ceilingSource(
        ceiling
      )
    );
  }

  items.push(
    quantityItem({
      id:
        ceiling.id +
        '-hangers',
      groupKey:
        'ceiling:drywall:hanger:' +
        (hanger ||
          'unknown'),
      section: 'ceiling',
      kind: 'material',
      name: 'Подвесы ГКЛ',
      unit: 'шт.',
      quantity:
        layout.hangers.length,
      material:
        hanger ||
        'Не задан',
      note:
        'Количество точек подвеса из ceilingLayout().',
      source:
        ceilingSource(
          ceiling,
          {
            calculation:
              'ceilingLayout.hangers',
          }
        ),
    })
  );

  const connector =
    clean(
      ceiling.connector
    );

  if (!connector) {
    warning(
      warnings,
      'CEILING_CONNECTOR_MISSING',
      'Для потолка «' +
        ceiling.name +
        '» не задан соединитель профилей.',
      ceilingSource(
        ceiling
      )
    );
  }

  items.push(
    quantityItem({
      id:
        ceiling.id +
        '-connectors',
      groupKey:
        'ceiling:drywall:connector:' +
        (connector ||
          'unknown'),
      section: 'ceiling',
      kind: 'material',
      name:
        'Соединители каркаса ГКЛ',
      unit: 'шт.',
      quantity:
        layout.connectors,
      material:
        connector ||
        'Не задан',
      note:
        'Количество пересечений раскладки каркаса.',
      source:
        ceilingSource(
          ceiling,
          {
            calculation:
              'ceilingLayout.connectors',
          }
        ),
    })
  );
}

function addStretchItems(
  ceiling,
  items,
  warnings
) {
  const stretch =
    ceiling.stretch || {};

  const area =
    ceilingArea(
      ceiling
    );

  const perimeter =
    ceilingPerimeter(
      ceiling
    );

  const membrane =
    clean(
      stretch.membrane
    );

  const profile =
    clean(
      stretch.profile
    );

  if (!membrane) {
    warning(
      warnings,
      'STRETCH_MEMBRANE_MISSING',
      'Для потолка «' +
        ceiling.name +
        '» не задано полотно.',
      ceilingSource(
        ceiling
      )
    );
  }

  if (!profile) {
    warning(
      warnings,
      'STRETCH_PROFILE_MISSING',
      'Для потолка «' +
        ceiling.name +
        '» не задан профиль / багет.',
      ceilingSource(
        ceiling
      )
    );
  }

  items.push(
    quantityItem({
      id:
        ceiling.id +
        '-membrane',
      groupKey:
        'ceiling:stretch:membrane:' +
        (membrane ||
          'unknown'),
      section: 'ceiling',
      kind: 'material',
      name:
        'Полотно натяжного потолка',
      unit: 'м²',
      quantity: area,
      material:
        membrane ||
        'Не задано',
      note:
        'Чистая геометрическая площадь зоны. Усадка, раскрой, швы и технологический запас автоматически не добавляются.',
      source:
        ceilingSource(
          ceiling
        ),
    })
  );

  items.push(
    quantityItem({
      id:
        ceiling.id +
        '-perimeter-profile',
      groupKey:
        'ceiling:stretch:profile:' +
        (profile ||
          'unknown'),
      section: 'ceiling',
      kind: 'material',
      name:
        'Профиль / багет натяжного потолка',
      unit: 'м',
      quantity:
        perimeter,
      material:
        profile ||
        'Не задан',
      note:
        'Геометрический периметр контура потолочной зоны без запаса.',
      source:
        ceilingSource(
          ceiling,
          {
            calculation:
              'ceilingPerimeter(ceiling)',
          }
        ),
    })
  );
}

function addMountItems(
  ceiling,
  project,
  items,
  warnings,
  linkedDevices
) {
  const devices =
    project.devices || [];

  const routes =
    project.routes || [];

  const electricalKinds =
    new Set([
      'light',
      'chandelier',
      'track',
    ]);

  for (
    const mount of
    ceiling.mounts || []
  ) {
    const kindName =
      CEILING_MOUNT_KINDS[
        mount.kind
      ] ||
      mount.kind ||
      'Монтажная точка';

    const source =
      mountSource(
        ceiling,
        mount
      );

    items.push(
      quantityItem({
        id:
          mount.id +
          '-installation',
        groupKey:
          'ceiling:mount:installation:' +
          mount.kind,
        section: 'ceiling',
        kind:
          'installation',
        name:
          'Монтаж · ' +
          kindName,
        unit: 'шт.',
        quantity: 1,
        note:
          'Монтажная операция потолочного узла. Физический прибор отдельно не дублируется.',
        source,
      })
    );

    const support =
      clean(
        mount.support
      );

    if (support) {
      items.push(
        quantityItem({
          id:
            mount.id +
            '-support',
          groupKey:
            'ceiling:mount:support:' +
            support.toLowerCase(),
          section: 'ceiling',
          kind: 'material',
          name:
            'Закладная / платформа',
          unit: 'шт.',
          quantity: 1,
          material: support,
          note:
            'Закладная или монтажная платформа из потолочного узла.',
          source,
        })
      );
    } else if (
      mount.mountBase ===
      'embedded'
    ) {
      warning(
        warnings,
        'CEILING_SUPPORT_MISSING',
        'Для монтажной точки «' +
          (mount.name ||
            kindName) +
          '» выбрано основание «закладная / платформа», но сама закладная не описана.',
        source
      );
    }

    if (
      numeric(
        mount.openingMm
      ) > 0
    ) {
      items.push(
        quantityItem({
          id:
            mount.id +
            '-opening',
          groupKey:
            'ceiling:mount:opening:' +
            numeric(
              mount.openingMm
            ),
          section: 'ceiling',
          kind:
            'installation',
          name:
            'Отверстие Ø' +
            numeric(
              mount.openingMm
            ) +
            ' мм',
          unit: 'шт.',
          quantity: 1,
          note:
            'Отверстие задано непосредственно в монтажной точке.',
          source,
        })
      );
    }

    if (
      clean(
        mount.routeId
      )
    ) {
      const route =
        routes.find(
          item =>
            item.id ===
            mount.routeId
        );

      if (!route) {
        warning(
          warnings,
          'CEILING_ROUTE_LINK_BROKEN',
          'Монтажная точка «' +
            (mount.name ||
              kindName) +
            '» ссылается на отсутствующую трассу.',
          source
        );
      }
    }

    if (
      electricalKinds.has(
        mount.kind
      )
    ) {
      if (
        !clean(
          mount.deviceId
        )
      ) {
        warning(
          warnings,
          'CEILING_ELECTRICAL_DEVICE_UNLINKED',
          'Потолочная точка «' +
            (mount.name ||
              kindName) +
            '» не связана со светильником электрической модели. Физический прибор из этой точки в ведомость не добавлен.',
          source
        );

        continue;
      }

      const device =
        devices.find(
          item =>
            item.id ===
            mount.deviceId
        );

      if (
        !device ||
        device.type !==
          'light'
      ) {
        warning(
          warnings,
          'CEILING_ELECTRICAL_DEVICE_INVALID',
          'Потолочная точка «' +
            (mount.name ||
              kindName) +
            '» ссылается не на существующий электрический светильник.',
          source
        );

        continue;
      }

      if (
        !linkedDevices.has(
          device.id
        )
      ) {
        linkedDevices.set(
          device.id,
          []
        );
      }

      linkedDevices
        .get(device.id)
        .push(source);

      continue;
    }

    const product =
      clean(
        mount.product
      );

    items.push(
      quantityItem({
        id:
          mount.id +
          '-product',
        groupKey:
          'ceiling:mount:product:' +
          mount.kind +
          ':' +
          (
            product ||
            kindName
          ).toLowerCase(),
        section: 'ceiling',
        kind: 'equipment',
        name:
          product ||
          kindName,
        unit: 'шт.',
        quantity: 1,
        material:
          product,
        note:
          product
            ? 'Изделие задано в потолочном монтажном узле.'
            : 'Тип изделия известен, конкретная модель не задана.',
        source,
      })
    );
  }
}

function addCeilingItems(
  project,
  items,
  warnings
) {
  const ceilings =
    project.ceilings || [];

  const linkedDevices =
    new Map();

  for (const ceiling of ceilings) {
    if (
      ceiling.type ===
      'drywall'
    ) {
      addDrywallItems(
        ceiling,
        items,
        warnings
      );
    } else if (
      ceiling.type ===
      'stretch'
    ) {
      addStretchItems(
        ceiling,
        items,
        warnings
      );
    } else if (
      ceiling.type ===
      'hybrid'
    ) {
      // CEILING_INNER_ZONE_V1
      const metrics =
        ceilingAssemblyMetrics(
          ceiling
        );


      if (!metrics) {
        const area =
          ceilingArea(
            ceiling
          );


        items.push(
          quantityItem({
            id:
              ceiling.id +
              '-hybrid-area',

            groupKey:
              'ceiling:hybrid:area',

            section:
              'ceiling',

            kind:
              'construction-area',

            name:
              'Комбинированная потолочная зона',

            unit: 'м²',

            quantity:
              area,

            note:
              'Общая геометрическая площадь. Площадь ГКЛ и натяжной части отдельно не определена.',

            source:
              ceilingSource(
                ceiling
              ),
          })
        );


        warning(
          warnings,
          'HYBRID_CEILING_SPLIT_UNDEFINED',

          'Комбинированный потолок «' +
            ceiling.name +
            '»: не задано геометрическое разделение ГКЛ и натяжной части, поэтому материалы обеих систем не рассчитаны.',

          ceilingSource(
            ceiling
          )
        );
      } else {
        items.push(
          quantityItem({
            id:
              ceiling.id +
              '-hybrid-drywall-area',

            groupKey:
              'ceiling:hybrid:drywall-area',

            section:
              'ceiling',

            kind:
              'construction-area',

            name:
              'Комбинированный потолок · ГКЛ часть',

            unit: 'м²',

            quantity:
              metrics.drywallArea,

            note:
              'Чистая геометрическая площадь: внешняя потолочная зона минус внутренняя натяжная зона. Без запаса и отходов.',

            source:
              ceilingSource(
                ceiling,
                {
                  calculation:
                    'outerArea - innerArea',
                }
              ),
          })
        );


        items.push(
          quantityItem({
            id:
              ceiling.id +
              '-hybrid-stretch-area',

            groupKey:
              'ceiling:hybrid:stretch-area',

            section:
              'ceiling',

            kind:
              'construction-area',

            name:
              'Комбинированный потолок · натяжная часть',

            unit: 'м²',

            quantity:
              metrics.stretchArea,

            note:
              'Чистая площадь внутреннего контура без технологического запаса, усадки и раскроя.',

            source:
              ceilingSource(
                ceiling,
                {
                  calculation:
                    'polygonArea(innerContour)',
                }
              ),
          })
        );


        items.push(
          quantityItem({
            id:
              ceiling.id +
              '-hybrid-joint-length',

            groupKey:
              'ceiling:hybrid:joint-length',

            section:
              'ceiling',

            kind:
              'construction-length',

            name:
              'Граница ГКЛ / натяжной потолок',

            unit: 'м',

            quantity:
              metrics.jointLength,

            note:
              'Геометрическая длина стыка по внутреннему контуру. Конкретный профиль / узел перехода не назначен.',

            source:
              ceilingSource(
                ceiling,
                {
                  calculation:
                    'polygonPerimeter(innerContour)',
                }
              ),
          })
        );


        warning(
          warnings,
          'HYBRID_CEILING_CONSTRUCTION_UNRESOLVED',

          'Комбинированный потолок «' +
            ceiling.name +
            '»: геометрическое разделение задано, но конструктивный узел перехода и hole-aware раскладка каркаса ГКЛ пока не определены. Геометрические площади и длина стыка рассчитаны без скрытых коэффициентов.',

          ceilingSource(
            ceiling
          )
        );
      }
    } else {
      warning(
        warnings,
        'CEILING_TYPE_UNKNOWN',
        'Неизвестный тип потолка: ' +
          ceiling.type +
          '.',
        ceilingSource(
          ceiling
        )
      );
    }

    addMountItems(
      ceiling,
      project,
      items,
      warnings,
      linkedDevices
    );
  }

  for (
    const [
      deviceId,
      links,
    ] of linkedDevices
  ) {
    if (
      links.length > 1
    ) {
      const device =
        (
          project.devices ||
          []
        ).find(
          item =>
            item.id ===
            deviceId
        );

      warning(
        warnings,
        'DEVICE_LINKED_TO_MULTIPLE_CEILING_MOUNTS',
        'Светильник «' +
          (
            device?.name ||
            deviceId
          ) +
          '» связан сразу с ' +
          links.length +
          ' потолочными монтажными точками. Сам прибор считается один раз, но монтажные узлы требуют проверки.',
        {
          entityType:
            'device',
          entityId:
            deviceId,
          entityName:
            device?.name ||
            '',
          links,
        }
      );
    }
  }

  return ceilings;
}

export function aggregateQuantityItems(
  items,
  rates = {}
) {
  const groups =
    new Map();

  for (const item of items) {
    const key = [
      item.groupKey,
      item.name,
      item.unit,
      item.material,
      item.thicknessMm ??
        '',
      item.rateKey ?? '',
    ].join('|');

    if (!groups.has(key)) {
      groups.set(key, {
        id:
          item.groupKey,
        section:
          item.section,
        kind: item.kind,
        name: item.name,
        unit: item.unit,
        quantity: 0,
        material:
          item.material,
        ...(item.thicknessMm !==
        undefined
          ? {
              thicknessMm:
                item.thicknessMm,
            }
          : {}),
        rateKey:
          item.rateKey,
        note: item.note,
        sources: [],
      });
    }

    const group =
      groups.get(key);

    group.quantity +=
      item.quantity;

    group.sources.push(
      item.source
    );
  }

  return [
    ...groups.values(),
  ].map(row => {
    const rate =
      row.rateKey
        ? safeRate(
            rates[
              row.rateKey
            ]
          )
        : null;

    return {
      ...row,
      rate,
      total:
        rate > 0
          ? row.quantity *
            rate
          : null,
    };
  });
}

export function buildQuantityLedger(
  project
) {
  const items = [];
  const warnings = [];
  for(const report of floorRouteBindingReports(project))warning(warnings,'floor-route-binding',report.message+' '+FLOOR_BINDING_LIMITS,{type:'route',id:report.routeId});

  const metrics =
    addSurfaceItems(
      project,
      items,
      warnings
    );

  const routes =
    addRouteItems(
      project,
      items
    );

  const devices =
    addDeviceItems(
      project,
      items
    );

  const ceilings =
    addCeilingItems(
      project,
      items,
      warnings
    );

  const partitionFrames = partitionFrameReport(project);
  for (const frame of partitionFrames) for (const part of frame.fasteners) {
    const source = {entityType:'wall',entityId:frame.wallId,entityName:frame.wallId,openingId:part.openingId,document:part.source};
    if (part.count===null) {
      warning(warnings,'partition-fastener-unknown',`Стена ${frame.wallId} · ${part.work}. Количество не определено.`,source);
      continue;
    }
    items.push(quantityItem({
      id:`${frame.wallId}:${part.id}`, groupKey:`partition-fastener:${part.kind}:${part.item}`,
      section:'finishes', kind:'partition-fastener', name:part.item, unit:'шт.', quantity:part.count,
      source, note:'Количество к монтажу. Закупочный запас и фасовка отдельно.',
    }));
  }

  return {
    items,
    warnings,
    metrics,
    routes,
    devices,
    ceilings,
    partitionFrames,
  };
}

export function buildQuantityModel(
  project
) {
  const ledger =
    buildQuantityLedger(
      project
    );

  const rates =
    project.finishes?.rates ||
    {};

  const rows =
    aggregateQuantityItems(
      ledger.items,
      rates
    );

  return {
    ...ledger,
    rows,

    conditionalTotal:
      rows.reduce(
        (sum, row) =>
          sum +
          (row.total || 0),
        0
      ),

    ratedCount:
      rows.filter(
        row =>
          row.quantity > 0 &&
          row.rate > 0
      ).length,

    unratedCount:
      rows.filter(
        row =>
          row.quantity > 0 &&
          !(row.rate > 0)
      ).length,
  };
}

export function quantityAudit(
  project
) {
  const model =
    buildQuantityModel(
      project
    );

  return {
    itemCount:
      model.items.length,
    rowCount:
      model.rows.length,
    warningCount:
      model.warnings.length,
    warnings:
      model.warnings,
  };
}
