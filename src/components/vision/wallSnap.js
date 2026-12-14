const EPS =
  1e-9;


const mm =
  value =>
    Math.round(
      Number(value) *
      1000
    ) /
    1000;


const alignedToStart =
  (
    value,
    start
  ) =>
    !start ||
    Math.abs(
      value.x -
      start.x
    ) <=
      EPS ||
    Math.abs(
      value.z -
      start.z
    ) <=
      EPS;


export function wallSnapFreePoint(
  input,
  start = null,
  ortho = false
) {
  const next = {
    x:
      mm(input.x),

    z:
      mm(input.z),
  };


  if (
    !start ||
    !ortho
  ) {
    return next;
  }


  const dx =
    next.x -
    start.x;

  const dz =
    next.z -
    start.z;


  if (
    Math.abs(dx) >=
    Math.abs(dz)
  ) {
    next.z =
      start.z;
  } else {
    next.x =
      start.x;
  }


  return next;
}


function projectionOnWall(
  wall,
  source
) {
  const dx =
    wall.x2 -
    wall.x1;

  const dz =
    wall.z2 -
    wall.z1;

  const length2 =
    dx * dx +
    dz * dz;


  if (
    length2 <=
    EPS
  ) {
    return null;
  }


  const t =
    Math.max(
      0,
      Math.min(
        1,
        (
          (
            source.x -
            wall.x1
          ) *
            dx +
          (
            source.z -
            wall.z1
          ) *
            dz
        ) /
          length2
      )
    );


  return {
    x:
      wall.x1 +
      dx * t,

    z:
      wall.z1 +
      dz * t,
  };
}


function segmentIntersection(
  a,
  b
) {
  const rx =
    a.x2 -
    a.x1;

  const rz =
    a.z2 -
    a.z1;

  const sx =
    b.x2 -
    b.x1;

  const sz =
    b.z2 -
    b.z1;

  const denominator =
    rx * sz -
    rz * sx;


  if (
    Math.abs(
      denominator
    ) <=
    EPS
  ) {
    return null;
  }


  const qx =
    b.x1 -
    a.x1;

  const qz =
    b.z1 -
    a.z1;

  const t =
    (
      qx * sz -
      qz * sx
    ) /
    denominator;

  const u =
    (
      qx * rz -
      qz * rx
    ) /
    denominator;


  if (
    t <
      -EPS ||
    t >
      1 +
        EPS ||
    u <
      -EPS ||
    u >
      1 +
        EPS
  ) {
    return null;
  }


  return {
    x:
      a.x1 +
      rx * t,

    z:
      a.z1 +
      rz * t,
  };
}


function orthoAttachment(
  wall,
  freePoint,
  start
) {
  const dx =
    wall.x2 -
    wall.x1;

  const dz =
    wall.z2 -
    wall.z1;


  const horizontal =
    Math.abs(
      freePoint.z -
      start.z
    ) <=
    EPS;


  if (horizontal) {

    /*
     * Collinear walls are deliberately not
     * turned into an attachment target.
     * Endpoints have higher-priority snap.
     */
    if (
      Math.abs(dz) <=
      EPS
    ) {
      return null;
    }


    const t =
      (
        start.z -
        wall.z1
      ) /
      dz;


    if (
      t <
        -EPS ||
      t >
        1 +
          EPS
    ) {
      return null;
    }


    return {
      x:
        wall.x1 +
        dx * t,

      z:
        start.z,
    };
  }


  if (
    Math.abs(dx) <=
    EPS
  ) {
    return null;
  }


  const t =
    (
      start.x -
      wall.x1
    ) /
    dx;


  if (
    t <
      -EPS ||
    t >
      1 +
        EPS
  ) {
    return null;
  }


  return {
    x:
      start.x,

    z:
      wall.z1 +
      dz * t,
  };
}


export function wallSnapCandidates(
  geometry,
  freePoint,
  start = null,
  ortho = false
) {
  const walls =
    Array.isArray(
      geometry?.walls
    )
      ? geometry.walls
      : [];


  const endpoints = [];
  const midpoints = [];
  const intersections = [];
  const attachments = [];


  for (
    const wall of
    walls
  ) {
    endpoints.push(
      {
        id:
          wall.id +
          ':start',

        type:
          'endpoint',

        label:
          'КОНЕЦ',

        point: {
          x:
            wall.x1,

          z:
            wall.z1,
        },

        wallId:
          wall.id,
      },

      {
        id:
          wall.id +
          ':end',

        type:
          'endpoint',

        label:
          'КОНЕЦ',

        point: {
          x:
            wall.x2,

          z:
            wall.z2,
        },

        wallId:
          wall.id,
      }
    );


    midpoints.push({
      id:
        wall.id +
        ':mid',

      type:
        'midpoint',

      label:
        'СЕРЕДИНА',

      point: {
        x:
          (
            wall.x1 +
            wall.x2
          ) /
          2,

        z:
          (
            wall.z1 +
            wall.z2
          ) /
          2,
      },

      wallId:
        wall.id,
    });


    const attached =
      start &&
      ortho
        ? orthoAttachment(
            wall,
            freePoint,
            start
          )
        : projectionOnWall(
            wall,
            freePoint
          );


    if (attached) {
      attachments.push({
        id:
          wall.id +
          ':attach',

        type:
          'wall',

        label:
          'ПРИМЫКАНИЕ',

        point:
          attached,

        wallId:
          wall.id,
      });
    }
  }


  for (
    let a = 0;
    a <
      walls.length;
    a++
  ) {
    for (
      let b =
        a + 1;
      b <
        walls.length;
      b++
    ) {
      const intersection =
        segmentIntersection(
          walls[a],
          walls[b]
        );


      if (!intersection) {
        continue;
      }


      intersections.push({
        id:
          'intersection:' +
          walls[a].id +
          ':' +
          walls[b].id,

        type:
          'intersection',

        label:
          'ПЕРЕСЕЧЕНИЕ',

        point:
          intersection,

        wallIds: [
          walls[a].id,
          walls[b].id,
        ],
      });
    }
  }


  if (
    start &&
    ortho
  ) {
    return {
      endpoints:
        endpoints.filter(
          candidate =>
            alignedToStart(
              candidate.point,
              start
            )
        ),

      intersections:
        intersections.filter(
          candidate =>
            alignedToStart(
              candidate.point,
              start
            )
        ),

      midpoints:
        midpoints.filter(
          candidate =>
            alignedToStart(
              candidate.point,
              start
            )
        ),

      attachments,
    };
  }


  return {
    endpoints,
    intersections,
    midpoints,
    attachments,
  };
}