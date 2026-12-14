export const INTERACTION_STATUS = Object.freeze({
  NEUTRAL: 'neutral',
  HOVER: 'hover',
  VALID: 'valid',
  INVALID: 'invalid',
  WARNING: 'warning',
});

const KNOWN_STATUSES = new Set(
  Object.values(
    INTERACTION_STATUS
  )
);

export function interactionResult(
  status = INTERACTION_STATUS.NEUTRAL,
  options = {}
) {
  const normalizedStatus =
    KNOWN_STATUSES.has(status)
      ? status
      : INTERACTION_STATUS.NEUTRAL;

  return {
    status:
      normalizedStatus,

    reason:
      typeof options.reason === 'string'
        ? options.reason
        : '',

    label:
      typeof options.label === 'string'
        ? options.label
        : '',

    commitAllowed:
      options.commitAllowed === undefined
        ? normalizedStatus ===
          INTERACTION_STATUS.VALID
        : Boolean(
            options.commitAllowed
          ),

    snapPoint:
      options.snapPoint ?? null,

    targetId:
      options.targetId ?? null,

    target:
      options.target ?? null,

    meta:
      options.meta ?? null,
  };
}

export function normalizeInteraction(
  value
) {
  if (!value) {
    return interactionResult();
  }

  if (
    typeof value === 'string'
  ) {
    return interactionResult(
      value
    );
  }

  return interactionResult(
    value.status,
    value
  );
}

export function canCommitInteraction(
  value
) {
  return normalizeInteraction(
    value
  ).commitAllowed;
}

export function interactionClass(
  value
) {
  const status =
    normalizeInteraction(
      value
    ).status;

  return (
    'vi-interaction-feedback--' +
    status
  );
}

function asPlanPoint(value) {
  if (
    Array.isArray(value)
  ) {
    return {
      x:
        Number(value[0]),
      z:
        Number(
          value.length >= 3
            ? value[2]
            : value[1]
        ),
    };
  }

  return {
    x:
      Number(value?.x),
    z:
      Number(value?.z),
  };
}

/*
 * Finds the nearest target in SCREEN pixels.
 *
 * This is deliberate:
 * interaction tolerance must feel the same
 * regardless of CAD zoom level.
 */
export function findNearestSvgTarget({
  svg,
  event,
  targets,
  getPoint,
  maxDistancePx = 24,
  exclude,
  evaluate,
}) {
  if (
    !svg ||
    !event ||
    !Array.isArray(targets) ||
    typeof getPoint !== 'function'
  ) {
    return null;
  }

  const matrix =
    svg.getScreenCTM?.();

  if (!matrix) {
    return null;
  }

  const tolerance =
    Number.isFinite(
      maxDistancePx
    ) &&
    maxDistancePx > 0
      ? maxDistancePx
      : 24;

  let best = null;

  for (
    const target of targets
  ) {
    if (
      typeof exclude ===
        'function' &&
      exclude(target)
    ) {
      continue;
    }

    const sourcePoint =
      asPlanPoint(
        getPoint(target)
      );

    if (
      !Number.isFinite(
        sourcePoint.x
      ) ||
      !Number.isFinite(
        sourcePoint.z
      )
    ) {
      continue;
    }

    const svgPoint =
      svg.createSVGPoint();

    svgPoint.x =
      sourcePoint.x;

    svgPoint.y =
      sourcePoint.z;

    const screenPoint =
      svgPoint.matrixTransform(
        matrix
      );

    const distance =
      Math.hypot(
        screenPoint.x -
          event.clientX,
        screenPoint.y -
          event.clientY
      );

    if (
      distance >
        tolerance ||
      (
        best &&
        distance >=
          best.distance
      )
    ) {
      continue;
    }

    const feedback =
      normalizeInteraction(
        typeof evaluate ===
          'function'
          ? evaluate(
              target,
              sourcePoint
            )
          : interactionResult(
              INTERACTION_STATUS.HOVER,
              {
                target,
              }
            )
      );

    best = {
      target,
      distance,
      point:
        sourcePoint,
      feedback,
    };
  }

  return best;
}