export const MODEL_PRECISION_MM = 1;
export const DEFAULT_SNAP_MM = 1;

/*
 * Local project coordinate domain.
 *
 * This is NOT the apartment boundary.
 * It is only a technical guard against invalid / runaway geometry.
 *
 * Global / geodetic coordinates must later be represented by
 * a separate project/site origin instead of moving local geometry
 * thousands of kilometres away from 0,0.
 */
export const PLAN_COORDINATE_LIMIT_M = 1000;

function finite(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

export function validPlanCoordinate(value) {
  return (
    Number.isFinite(value) &&
    value >= -PLAN_COORDINATE_LIMIT_M &&
    value <= PLAN_COORDINATE_LIMIT_M
  );
}

export function validPlanPoint(point) {
  return (
    point &&
    validPlanCoordinate(point.x) &&
    validPlanCoordinate(point.z)
  );
}

export function mmToMeters(value) {
  return finite(value) / 1000;
}

export function metersToMm(value) {
  return Math.round(finite(value) * 1000);
}

export function snapMeters(value, stepMm = DEFAULT_SNAP_MM) {
  const step = Math.max(
    MODEL_PRECISION_MM,
    Math.round(finite(stepMm, DEFAULT_SNAP_MM))
  );

  const millimeters = finite(value) * 1000;

  return (
    Math.round(millimeters / step) *
    step /
    1000
  );
}

export function normalizeMeters(value) {
  return snapMeters(
    value,
    MODEL_PRECISION_MM
  );
}

export function screenToPlan(
  svg,
  clientX,
  clientY,
  options = {}
) {
  if (!svg) {
    return {
      x: 0,
      z: 0,
      rawX: 0,
      rawZ: 0,
    };
  }

  const point =
    svg.createSVGPoint();

  point.x = clientX;
  point.y = clientY;

  const matrix =
    svg.getScreenCTM();

  if (!matrix) {
    return {
      x: 0,
      z: 0,
      rawX: 0,
      rawZ: 0,
    };
  }

  const result =
    point.matrixTransform(
      matrix.inverse()
    );

  const snapMm =
    options.snapMm ??
    DEFAULT_SNAP_MM;

  const disableSnap =
    Boolean(
      options.disableSnap
    );

  const stepMm =
    disableSnap
      ? MODEL_PRECISION_MM
      : snapMm;

  return {
    x: snapMeters(
      result.x,
      stepMm
    ),
    z: snapMeters(
      result.y,
      stepMm
    ),
    rawX: result.x,
    rawZ: result.y,
  };
}

export function eventToPlan(
  svg,
  event,
  options = {}
) {
  return screenToPlan(
    svg,
    event.clientX,
    event.clientY,
    {
      ...options,
      disableSnap:
        options.disableSnap ??
        event.altKey,
    }
  );
}

export function constrainOrthogonal(
  dx,
  dz,
  enabled
) {
  if (!enabled) {
    return { dx, dz };
  }

  if (
    Math.abs(dx) >=
    Math.abs(dz)
  ) {
    return {
      dx,
      dz: 0,
    };
  }

  return {
    dx: 0,
    dz,
  };
}

export function planDelta(
  origin,
  start,
  current,
  options = {}
) {
  const snapMm =
    options.snapMm ??
    DEFAULT_SNAP_MM;

  let dx =
    current.rawX -
    start.rawX;

  let dz =
    current.rawZ -
    start.rawZ;

  const constrained =
    constrainOrthogonal(
      dx,
      dz,
      options.orthogonal
    );

  dx = snapMeters(
    constrained.dx,
    snapMm
  );

  dz = snapMeters(
    constrained.dz,
    snapMm
  );

  return {
    x: normalizeMeters(
      origin.x + dx
    ),
    z: normalizeMeters(
      origin.z + dz
    ),
    dx,
    dz,
  };
}

export function formatMm(
  meters
) {
  return (
    metersToMm(meters)
      .toLocaleString('ru-RU') +
    ' мм'
  );
}