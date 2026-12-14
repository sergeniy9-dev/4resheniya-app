const G =
  9.80665;

const BAR_PA =
  100000;

const LPM_TO_M3S =
  1 / 60000;

const LPM_TO_M3H =
  0.06;


/*
 * Default liquid properties are an engineering
 * approximation for water near room temperature.
 *
 * They are physical calculation defaults,
 * not normative design requirements.
 *
 * A future material / temperature model can
 * supply density and viscosity explicitly.
 */
export const HYDRAULIC_WATER_DEFAULTS =
  Object.freeze({
    densityKgM3:
      998.2,

    dynamicViscosityPaS:
      0.001002,
  });


const finite =
  (
    value,
    min = -Infinity,
    max = Infinity
  ) =>
    Number.isFinite(value) &&
    value >= min &&
    value <= max;


const clamp =
  (
    value,
    min,
    max
  ) =>
    Math.max(
      min,
      Math.min(
        max,
        value
      )
    );


export const isHydraulicWaterRoute =
  route =>
    route?.kind === 'pipe-cws' ||
    route?.kind === 'pipe-hws';


export function hydraulicRouteLength(
  route
) {
  if (
    !Array.isArray(
      route?.points
    ) ||
    route.points.length < 2
  ) {
    return 0;
  }

  return route.points
    .slice(1)
    .reduce(
      (
        total,
        point,
        index
      ) =>
        total +
        Math.hypot(
          point[0] -
            route.points[index][0],

          point[1] -
            route.points[index][1],

          point[2] -
            route.points[index][2]
        ),
      0
    );
}


export function hydraulicAreaM2(
  diameterMm
) {
  if (
    !finite(
      diameterMm,
      0.001
    )
  ) {
    throw Error(
      'Для гидравлического расчёта нужен положительный диаметр.'
    );
  }

  const diameterM =
    diameterMm /
    1000;

  return (
    Math.PI *
    diameterM *
    diameterM /
    4
  );
}


export function hydraulicVelocityMS(
  flowLMin,
  diameterMm
) {
  if (
    !finite(
      flowLMin,
      0
    )
  ) {
    throw Error(
      'Расход должен быть неотрицательным.'
    );
  }

  return (
    flowLMin *
    LPM_TO_M3S /
    hydraulicAreaM2(
      diameterMm
    )
  );
}


export function hydraulicReynoldsNumber({
  flowLMin,
  diameterMm,
  densityKgM3 =
    HYDRAULIC_WATER_DEFAULTS
      .densityKgM3,
  dynamicViscosityPaS =
    HYDRAULIC_WATER_DEFAULTS
      .dynamicViscosityPaS,
}) {
  if (
    !finite(
      densityKgM3,
      1
    ) ||
    !finite(
      dynamicViscosityPaS,
      1e-9
    )
  ) {
    throw Error(
      'Проверьте плотность и динамическую вязкость жидкости.'
    );
  }

  const diameterM =
    diameterMm /
    1000;

  const velocity =
    hydraulicVelocityMS(
      flowLMin,
      diameterMm
    );

  return (
    densityKgM3 *
    velocity *
    diameterM /
    dynamicViscosityPaS
  );
}


/*
 * Darcy friction factor.
 *
 * Laminar:
 *   f = 64 / Re
 *
 * Turbulent:
 *   Swamee-Jain explicit approximation.
 *
 * 2300..4000:
 *   smooth interpolation so interactive
 *   calculations do not jump at a boundary.
 */
export function darcyFrictionFactor({
  reynolds,
  diameterMm,
  roughnessMm,
}) {
  if (
    !finite(
      reynolds,
      0
    ) ||
    !finite(
      diameterMm,
      0.001
    ) ||
    !finite(
      roughnessMm,
      0
    )
  ) {
    throw Error(
      'Проверьте параметры для расчёта коэффициента трения.'
    );
  }

  if (
    reynolds <=
    1e-12
  ) {
    return 0;
  }

  const laminar =
    64 /
    reynolds;

  const diameterM =
    diameterMm /
    1000;

  const roughnessM =
    roughnessMm /
    1000;

  const turbulent =
    0.25 /
    Math.pow(
      Math.log10(
        roughnessM /
          (
            3.7 *
            diameterM
          ) +
        5.74 /
          Math.pow(
            Math.max(
              reynolds,
              1
            ),
            0.9
          )
      ),
      2
    );

  if (
    reynolds <= 2300
  ) {
    return laminar;
  }

  if (
    reynolds >= 4000
  ) {
    return turbulent;
  }

  const blend =
    (
      reynolds -
      2300
    ) /
    (
      4000 -
      2300
    );

  return (
    laminar *
      (
        1 -
        blend
      ) +
    turbulent *
      blend
  );
}


export function kvPressureLossBar(
  flowLMin,
  kvM3h
) {
  if (
    !finite(
      flowLMin,
      0
    )
  ) {
    throw Error(
      'Расход должен быть неотрицательным.'
    );
  }

  if (
    kvM3h ===
    Infinity
  ) {
    return 0;
  }

  if (
    !finite(
      kvM3h,
      1e-9
    )
  ) {
    throw Error(
      'Kv должен быть положительным.'
    );
  }

  const flowM3H =
    flowLMin *
    LPM_TO_M3H;

  return Math.pow(
    flowM3H /
      kvM3h,
    2
  );
}


/*
 * Explicit test characteristic.
 *
 * Real valves may have linear,
 * equal-percentage or manufacturer-specific
 * characteristics. The UI must not call this
 * a manufacturer curve.
 */
export function linearValveKv(
  fullOpenKvM3h,
  opening
) {
  if (
    !finite(
      fullOpenKvM3h,
      1e-9
    ) ||
    !finite(
      opening,
      0,
      1
    )
  ) {
    throw Error(
      'Проверьте Kv клапана и степень открытия.'
    );
  }

  if (
    opening <=
    1e-9
  ) {
    return 0;
  }

  return (
    fullOpenKvM3h *
    opening
  );
}


function checkedHydraulicRoute(
  route
) {
  if (
    !isHydraulicWaterRoute(
      route
    )
  ) {
    throw Error(
      'Hydraulic Core v1 рассчитывает только ХВС и ГВС.'
    );
  }

  if (
    !finite(
      route.diameterMm,
      1,
      500
    )
  ) {
    throw Error(
      'Для гидравлики нужен диаметр трассы.'
    );
  }

  if (
    !Array.isArray(
      route.points
    ) ||
    route.points.length < 2 ||
    !route.points.every(
      point =>
        Array.isArray(point) &&
        point.length === 3 &&
        point.every(
          Number.isFinite
        )
    )
  ) {
    throw Error(
      'Для гидравлики нужна корректная 3D-геометрия трассы.'
    );
  }

  return route;
}


function checkedConfig(
  input
) {
  const config = {
    supplyPressureBar:
      Number(
        input
          ?.supplyPressureBar
      ),

    outletPressureBar:
      input
        ?.outletPressureBar ===
        undefined
          ? 0
          : Number(
              input
                .outletPressureBar
            ),

    roughnessMm:
      Number(
        input
          ?.roughnessMm
      ),

    valveOpening:
      input
        ?.valveOpening ===
        undefined
          ? 1
          : Number(
              input
                .valveOpening
            ),

    valveKvM3h:
      input
        ?.valveKvM3h ===
        undefined
          ? Infinity
          : Number(
              input
                .valveKvM3h
            ),

    terminalKvM3h:
      Number(
        input
          ?.terminalKvM3h
      ),

    minorLossK:
      input
        ?.minorLossK ===
        undefined
          ? 0
          : Number(
              input
                .minorLossK
            ),

    densityKgM3:
      input
        ?.densityKgM3 ===
        undefined
          ? HYDRAULIC_WATER_DEFAULTS
              .densityKgM3
          : Number(
              input
                .densityKgM3
            ),

    dynamicViscosityPaS:
      input
        ?.dynamicViscosityPaS ===
        undefined
          ? HYDRAULIC_WATER_DEFAULTS
              .dynamicViscosityPaS
          : Number(
              input
                .dynamicViscosityPaS
            ),

    maxFlowLMin:
      input
        ?.maxFlowLMin ===
        undefined
          ? 120
          : Number(
              input
                .maxFlowLMin
            ),
  };


  if (
    !finite(
      config.supplyPressureBar,
      0,
      25
    ) ||
    !finite(
      config.outletPressureBar,
      0,
      25
    )
  ) {
    throw Error(
      'Проверьте входное и выходное давление.'
    );
  }

  if (
    !finite(
      config.roughnessMm,
      0,
      10
    )
  ) {
    throw Error(
      'Для расчёта задайте шероховатость трубы.'
    );
  }

  if (
    !finite(
      config.valveOpening,
      0,
      1
    )
  ) {
    throw Error(
      'Открытие клапана должно быть от 0 до 1.'
    );
  }

  if (
    config.valveKvM3h !==
      Infinity &&
    !finite(
      config.valveKvM3h,
      1e-9,
      1000
    )
  ) {
    throw Error(
      'Проверьте полный Kv клапана.'
    );
  }

  if (
    !finite(
      config.terminalKvM3h,
      1e-9,
      1000
    )
  ) {
    throw Error(
      'Для конечного потребителя нужен Kv.'
    );
  }

  if (
    !finite(
      config.minorLossK,
      0,
      100000
    )
  ) {
    throw Error(
      'Проверьте сумму коэффициентов местных сопротивлений.'
    );
  }

  if (
    !finite(
      config.densityKgM3,
      100,
      3000
    ) ||
    !finite(
      config.dynamicViscosityPaS,
      1e-8,
      1
    )
  ) {
    throw Error(
      'Проверьте свойства жидкости.'
    );
  }

  if (
    !finite(
      config.maxFlowLMin,
      0.001,
      10000
    )
  ) {
    throw Error(
      'Проверьте верхний предел поиска расхода.'
    );
  }


  return config;
}


export function hydraulicLossesAtFlow(
  route,
  flowLMin,
  input
) {
  route =
    checkedHydraulicRoute(
      route
    );

  const config =
    checkedConfig(
      input
    );

  if (
    !finite(
      flowLMin,
      0,
      config.maxFlowLMin
    )
  ) {
    throw Error(
      'Расход выходит за диапазон расчёта.'
    );
  }


  const diameterM =
    route.diameterMm /
    1000;

  const velocityMS =
    hydraulicVelocityMS(
      flowLMin,
      route.diameterMm
    );

  const reynolds =
    hydraulicReynoldsNumber({
      flowLMin,

      diameterMm:
        route.diameterMm,

      densityKgM3:
        config.densityKgM3,

      dynamicViscosityPaS:
        config
          .dynamicViscosityPaS,
    });

  const frictionFactor =
    darcyFrictionFactor({
      reynolds,

      diameterMm:
        route.diameterMm,

      roughnessMm:
        config.roughnessMm,
    });


  const dynamicHeadM =
    velocityMS *
    velocityMS /
    (
      2 *
      G
    );


  const segments =
    route.points
      .slice(1)
      .map(
        (
          end,
          index
        ) => {
          const start =
            route.points[index];

          const lengthM =
            Math.hypot(
              end[0] -
                start[0],

              end[1] -
                start[1],

              end[2] -
                start[2]
            );

          const frictionHeadM =
            frictionFactor *
            (
              lengthM /
              diameterM
            ) *
            dynamicHeadM;

          const frictionLossBar =
            config.densityKgM3 *
            G *
            frictionHeadM /
            BAR_PA;

          const staticChangeBar =
            config.densityKgM3 *
            G *
            (
              end[1] -
              start[1]
            ) /
            BAR_PA;

          return {
            index,

            lengthM,

            frictionLossBar,

            staticChangeBar,
          };
        }
      );


  const pipeFrictionLossBar =
    segments.reduce(
      (
        sum,
        segment
      ) =>
        sum +
        segment
          .frictionLossBar,
      0
    );

  const staticChangeBar =
    segments.reduce(
      (
        sum,
        segment
      ) =>
        sum +
        segment
          .staticChangeBar,
      0
    );

  const minorLossBar =
    config.densityKgM3 *
    G *
    (
      config.minorLossK *
      dynamicHeadM
    ) /
    BAR_PA;


  const effectiveValveKvM3h =
    config.valveOpening <=
      1e-9
        ? 0
        : config
            .valveKvM3h ===
            Infinity
          ? Infinity
          : linearValveKv(
              config
                .valveKvM3h,
              config
                .valveOpening
            );


  const valveLossBar =
    effectiveValveKvM3h ===
      0
        ? flowLMin <=
            1e-12
          ? 0
          : Infinity
        : kvPressureLossBar(
            flowLMin,
            effectiveValveKvM3h
          );


  const terminalLossBar =
    kvPressureLossBar(
      flowLMin,
      config
        .terminalKvM3h
    );


  return {
    flowLMin,

    velocityMS,

    reynolds,

    frictionFactor,

    effectiveValveKvM3h,

    pipeFrictionLossBar,

    staticChangeBar,

    minorLossBar,

    valveLossBar,

    terminalLossBar,

    requiredPressureDropBar:
      pipeFrictionLossBar +
      staticChangeBar +
      minorLossBar +
      valveLossBar +
      terminalLossBar,

    segments,
  };
}


export function solveHydraulicBranch(
  route,
  input
) {
  route =
    checkedHydraulicRoute(
      route
    );

  const config =
    checkedConfig(
      input
    );


  const availablePressureBar =
    config.supplyPressureBar -
    config.outletPressureBar;


  if (
    config.valveOpening <=
      1e-9 ||
    availablePressureBar <=
      -25
  ) {
    return {
      status:
        'closed',

      capped:
        false,

      flowLMin:
        0,

      velocityMS:
        0,

      availablePressureBar,

      supplyPressureBar:
        config
          .supplyPressureBar,

      outletPressureBar:
        config
          .outletPressureBar,

      losses:
        hydraulicLossesAtFlow(
          route,
          0,
          config
        ),

      pressureAtPoints:
        route.points.map(
          (
            point,
            index
          ) => ({
            index,
            point:
              [...point],

            pressureBar:
              config
                .supplyPressureBar,
          })
        ),

      balanceErrorBar:
        0,
    };
  }


  const zero =
    hydraulicLossesAtFlow(
      route,
      0,
      config
    );


  if (
    availablePressureBar <=
    zero.staticChangeBar +
      1e-12
  ) {
    return {
      status:
        'insufficient-pressure',

      capped:
        false,

      flowLMin:
        0,

      velocityMS:
        0,

      availablePressureBar,

      supplyPressureBar:
        config
          .supplyPressureBar,

      outletPressureBar:
        config
          .outletPressureBar,

      losses:
        zero,

      pressureAtPoints:
        route.points.map(
          (
            point,
            index
          ) => ({
            index,
            point:
              [...point],

            pressureBar:
              config
                .supplyPressureBar,
          })
        ),

      balanceErrorBar:
        zero
          .requiredPressureDropBar -
        availablePressureBar,
    };
  }


  const residual =
    flowLMin =>
      hydraulicLossesAtFlow(
        route,
        flowLMin,
        config
      )
        .requiredPressureDropBar -
      availablePressureBar;


  let low =
    0;

  let high =
    Math.min(
      5,
      config.maxFlowLMin
    );


  while (
    high <
      config.maxFlowLMin &&
    residual(high) <
      0
  ) {
    high =
      Math.min(
        config.maxFlowLMin,
        high *
          2
      );
  }


  const capped =
    residual(high) <
    0;


  if (!capped) {
    for (
      let iteration = 0;
      iteration < 80;
      iteration++
    ) {
      const middle =
        (
          low +
          high
        ) /
        2;

      if (
        residual(middle) <=
        0
      ) {
        low =
          middle;
      } else {
        high =
          middle;
      }
    }
  }


  const flowLMin =
    capped
      ? config.maxFlowLMin
      : (
          low +
          high
        ) /
        2;


  const losses =
    hydraulicLossesAtFlow(
      route,
      flowLMin,
      config
    );


  /*
   * Pressure profile:
   * valve is assumed upstream of route point 0.
   * Generic minor-loss K is applied after the
   * last pipe segment because its physical
   * location is not yet modelled.
   */
  let pressureBar =
    config.supplyPressureBar -
    losses.valveLossBar;


  const pressureAtPoints = [
    {
      index: 0,

      point:
        [...route.points[0]],

      pressureBar,
    },
  ];


  for (
    const segment of
      losses.segments
  ) {
    pressureBar -=
      segment.frictionLossBar +
      segment.staticChangeBar;

    pressureAtPoints.push({
      index:
        segment.index +
        1,

      point:
        [
          ...route.points[
            segment.index +
            1
          ],
        ],

      pressureBar,
    });
  }


  const pressureBeforeTerminalBar =
    pressureBar -
    losses.minorLossBar;


  const balanceErrorBar =
    losses
      .requiredPressureDropBar -
    availablePressureBar;


  return {
    status:
      capped
        ? 'capped'
        : 'solved',

    capped,

    flowLMin,

    velocityMS:
      losses.velocityMS,

    reynolds:
      losses.reynolds,

    frictionFactor:
      losses.frictionFactor,

    availablePressureBar,

    supplyPressureBar:
      config
        .supplyPressureBar,

    pressureAfterValveBar:
      config
        .supplyPressureBar -
      losses.valveLossBar,

    pressureBeforeTerminalBar,

    outletPressureBar:
      config
        .outletPressureBar,

    losses,

    pressureAtPoints,

    balanceErrorBar,
  };
}


export function hydraulicFlowProgressPerSecond(
  route,
  state
) {
  const length =
    hydraulicRouteLength(
      route
    );

  if (
    length <=
      1e-9 ||
    !finite(
      state?.velocityMS,
      0
    )
  ) {
    return 0;
  }

  return (
    state.velocityMS /
    length
  );
}