const EPSILON = 1e-9;


const pointValid =
  point =>
    Number.isFinite(
      point?.x
    ) &&
    Number.isFinite(
      point?.z
    );


const mm =
  value =>
    Math.round(
      Number(value) *
      1000
    ) /
    1000;


const normalizedPoint =
  point => ({
    x:
      mm(point.x),

    z:
      mm(point.z),
  });


function nearestPointOnSegment(
  point,
  a,
  b
) {
  const dx =
    b.x -
    a.x;

  const dz =
    b.z -
    a.z;

  const length2 =
    dx * dx +
    dz * dz;

  if (
    length2 <=
    EPSILON
  ) {
    return {
      ...a,
    };
  }

  const t =
    Math.max(
      0,
      Math.min(
        1,
        (
          (
            point.x -
            a.x
          ) *
            dx +
          (
            point.z -
            a.z
          ) *
            dz
        ) /
          length2
      )
    );

  return {
    x:
      a.x +
      dx *
        t,

    z:
      a.z +
      dz *
        t,
  };
}


function segmentIntersection(
  a,
  b,
  c,
  d
) {
  const rx =
    b.x -
    a.x;

  const rz =
    b.z -
    a.z;

  const sx =
    d.x -
    c.x;

  const sz =
    d.z -
    c.z;

  const cross =
    rx *
      sz -
    rz *
      sx;

  if (
    Math.abs(cross) <=
    EPSILON
  ) {
    return null;
  }

  const qx =
    c.x -
    a.x;

  const qz =
    c.z -
    a.z;

  const t =
    (
      qx *
        sz -
      qz *
        sx
    ) /
    cross;

  const u =
    (
      qx *
        rz -
      qz *
        rx
    ) /
    cross;

  if (
    t <
      -EPSILON ||
    t >
      1 +
        EPSILON ||
    u <
      -EPSILON ||
    u >
      1 +
        EPSILON
  ) {
    return null;
  }

  return normalizedPoint({
    x:
      a.x +
      rx *
        t,

    z:
      a.z +
      rz *
        t,
  });
}


export function wallFaceSegments(
  wall
) {
  const x1 =
    Number(wall?.x1);

  const z1 =
    Number(wall?.z1);

  const x2 =
    Number(wall?.x2);

  const z2 =
    Number(wall?.z2);

  const thickness =
    Number(
      wall?.thickness
    );

  if (
    ![
      x1,
      z1,
      x2,
      z2,
      thickness,
    ].every(
      Number.isFinite
    ) ||
    thickness <= 0
  ) {
    return [];
  }

  const dx =
    x2 -
    x1;

  const dz =
    z2 -
    z1;

  const length =
    Math.hypot(
      dx,
      dz
    );

  if (
    length <=
    EPSILON
  ) {
    return [];
  }

  const half =
    thickness /
    2;

  const nx =
    (
      -dz /
      length
    ) *
    half;

  const nz =
    (
      dx /
      length
    ) *
    half;

  return [
    {
      wallId:
        wall.id,

      side:
        'left',

      a: {
        x:
          x1 +
          nx,

        z:
          z1 +
          nz,
      },

      b: {
        x:
          x2 +
          nx,

        z:
          z2 +
          nz,
      },
    },

    {
      wallId:
        wall.id,

      side:
        'right',

      a: {
        x:
          x1 -
          nx,

        z:
          z1 -
          nz,
      },

      b: {
        x:
          x2 -
          nx,

        z:
          z2 -
          nz,
      },
    },
  ];
}


export function wallSnapCandidates(
  walls,
  point
) {
  if (
    !Array.isArray(walls) ||
    !pointValid(point)
  ) {
    return [];
  }

  const faces =
    walls.flatMap(
      wall =>
        wallFaceSegments(
          wall
        )
    );

  const candidates =
    [];


  for (
    const face of
    faces
  ) {
    candidates.push(
      {
        point:
          normalizedPoint(
            face.a
          ),

        kind:
          'endpoint',

        label:
          'КОНЕЦ',

        wallId:
          face.wallId,

        side:
          face.side,

        priority:
          0,
      },

      {
        point:
          normalizedPoint(
            face.b
          ),

        kind:
          'endpoint',

        label:
          'КОНЕЦ',

        wallId:
          face.wallId,

        side:
          face.side,

        priority:
          0,
      },

      {
        point:
          normalizedPoint({
            x:
              (
                face.a.x +
                face.b.x
              ) /
              2,

            z:
              (
                face.a.z +
                face.b.z
              ) /
              2,
          }),

        kind:
          'midpoint',

        label:
          'СЕРЕДИНА',

        wallId:
          face.wallId,

        side:
          face.side,

        priority:
          2,
      },

      {
        point:
          normalizedPoint(
            nearestPointOnSegment(
              point,
              face.a,
              face.b
            )
          ),

        kind:
          'nearest',

        label:
          'БЛИЖАЙШАЯ',

        wallId:
          face.wallId,

        side:
          face.side,

        priority:
          3,
      }
    );
  }


  for (
    let i = 0;
    i < faces.length;
    i++
  ) {
    for (
      let j = i + 1;
      j < faces.length;
      j++
    ) {
      if (
        faces[i].wallId ===
        faces[j].wallId
      ) {
        continue;
      }

      const intersection =
        segmentIntersection(
          faces[i].a,
          faces[i].b,
          faces[j].a,
          faces[j].b
        );

      if (!intersection) {
        continue;
      }

      candidates.push({
        point:
          intersection,

        kind:
          'intersection',

        label:
          'ПЕРЕСЕЧЕНИЕ',

        wallId:
          faces[i].wallId,

        otherWallId:
          faces[j].wallId,

        priority:
          1,
      });
    }
  }


  const unique =
    new Map();

  for (
    const candidate of
    candidates
  ) {
    const key =
      candidate.kind +
      ':' +
      candidate.point.x +
      ':' +
      candidate.point.z;

    const current =
      unique.get(key);

    if (
      !current ||
      candidate.priority <
        current.priority
    ) {
      unique.set(
        key,
        candidate
      );
    }
  }

  return [
    ...unique.values(),
  ];
}


function screenPoint(
  svg,
  point
) {
  const matrix =
    svg?.getScreenCTM?.();

  if (!matrix) {
    return null;
  }

  const value =
    svg.createSVGPoint();

  value.x =
    point.x;

  value.y =
    point.z;

  return value.matrixTransform(
    matrix
  );
}


export function snapPointToWallFaces({
  svg,
  point,
  walls,
  maxDistancePx = 18,
}) {
  if (
    !svg ||
    !pointValid(point)
  ) {
    return null;
  }

  const sourceScreen =
    screenPoint(
      svg,
      point
    );

  if (!sourceScreen) {
    return null;
  }

  const candidates =
    wallSnapCandidates(
      walls,
      point
    );

  let best =
    null;

  for (
    const candidate of
    candidates
  ) {
    const targetScreen =
      screenPoint(
        svg,
        candidate.point
      );

    if (!targetScreen) {
      continue;
    }

    const distancePx =
      Math.hypot(
        targetScreen.x -
          sourceScreen.x,

        targetScreen.y -
          sourceScreen.y
      );

    if (
      distancePx >
      maxDistancePx
    ) {
      continue;
    }

    /*
     * Small priority penalty makes an
     * endpoint/intersection win when
     * candidates are visually almost
     * equally close.
     */
    const score =
      distancePx +
      candidate.priority *
        0.35;

    if (
      best &&
      score >=
        best.score
    ) {
      continue;
    }

    best = {
      ...candidate,

      distancePx,

      score,
    };
  }

  if (!best) {
    return null;
  }

  return {
    point:
      best.point,

    kind:
      best.kind,

    label:
      best.label,

    wallId:
      best.wallId,

    otherWallId:
      best.otherWallId ??
      null,

    side:
      best.side ??
      null,

    distancePx:
      best.distancePx,
  };
}