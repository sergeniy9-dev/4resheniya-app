const EPS = 1e-8;
const AREA_EPS = 1e-7;
const NODE_SCALE = 1e6;
const MAX_SUBSEGMENTS = 5000;

/*
 * Canonical editable VISION precision.
 * Derived room boundaries use the same
 * 1 mm coordinate grid as CAD entities.
 */
const MODEL_COORDINATE_M =
  0.001;


const modelCoordinate =
  value =>
    Math.round(
      Number(value) /
      MODEL_COORDINATE_M
    ) *
    MODEL_COORDINATE_M;


const cross =
  (
    ax,
    az,
    bx,
    bz
  ) =>
    ax * bz -
    az * bx;


const pointAt =
  (
    wall,
    t
  ) => ({
    x:
      wall.x1 +
      (
        wall.x2 -
        wall.x1
      ) *
        t,

    z:
      wall.z1 +
      (
        wall.z2 -
        wall.z1
      ) *
        t,
  });


const nodeKey =
  point =>
    Math.round(
      point.x *
      NODE_SCALE
    ) +
    ':' +
    Math.round(
      point.z *
      NODE_SCALE
    );


const signedArea =
  points =>
    points.reduce(
      (
        sum,
        point,
        index
      ) => {
        const next =
          points[
            (
              index +
              1
            ) %
            points.length
          ];

        return (
          sum +
          point.x *
            next.z -
          next.x *
            point.z
        );
      },
      0
    ) /
    2;


const polygonPerimeter =
  points =>
    points.reduce(
      (
        sum,
        point,
        index
      ) => {
        const next =
          points[
            (
              index +
              1
            ) %
            points.length
          ];

        return (
          sum +
          Math.hypot(
            next.x -
              point.x,
            next.z -
              point.z
          )
        );
      },
      0
    );


function uniqueSorted(
  values
) {
  const result = [];

  for (
    const raw of
      [...values].sort(
        (a, b) =>
          a -
          b
      )
  ) {
    const value =
      Math.max(
        0,
        Math.min(
          1,
          raw
        )
      );

    if (
      !result.length ||
      Math.abs(
        value -
        result.at(-1)
      ) >
        EPS
    ) {
      result.push(
        value
      );
    }
  }

  return result;
}


function segmentCuts(
  walls
) {
  const cuts =
    new Map(
      walls.map(
        wall => [
          wall.id,
          [0, 1],
        ]
      )
    );

  for (
    let i = 0;
    i < walls.length;
    i++
  ) {
    const a =
      walls[i];

    const rx =
      a.x2 -
      a.x1;

    const rz =
      a.z2 -
      a.z1;

    const rr =
      rx * rx +
      rz * rz;

    for (
      let j = i + 1;
      j < walls.length;
      j++
    ) {
      const b =
        walls[j];

      const sx =
        b.x2 -
        b.x1;

      const sz =
        b.z2 -
        b.z1;

      const qx =
        b.x1 -
        a.x1;

      const qz =
        b.z1 -
        a.z1;

      const denominator =
        cross(
          rx,
          rz,
          sx,
          sz
        );

      if (
        Math.abs(
          denominator
        ) <=
        EPS
      ) {
        if (
          Math.abs(
            cross(
              qx,
              qz,
              rx,
              rz
            )
          ) >
          EPS
        ) {
          continue;
        }

        const t0 =
          (
            qx * rx +
            qz * rz
          ) /
          rr;

        const t1 =
          (
            (
              b.x2 -
              a.x1
            ) *
              rx +
            (
              b.z2 -
              a.z1
            ) *
              rz
          ) /
          rr;

        const overlapStart =
          Math.max(
            0,
            Math.min(
              t0,
              t1
            )
          );

        const overlapEnd =
          Math.min(
            1,
            Math.max(
              t0,
              t1
            )
          );

        if (
          overlapEnd -
            overlapStart >
          EPS
        ) {
          throw Error(
            'Оси стен частично накладываются друг на друга. Разделите или объедините такие стены.'
          );
        }

        continue;
      }

      const t =
        cross(
          qx,
          qz,
          sx,
          sz
        ) /
        denominator;

      const u =
        cross(
          qx,
          qz,
          rx,
          rz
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
        continue;
      }

      cuts
        .get(a.id)
        .push(t);

      cuts
        .get(b.id)
        .push(u);
    }
  }

  return cuts;
}


function planarGraph(
  walls
) {
  const cuts =
    segmentCuts(
      walls
    );

  const nodes =
    new Map();

  const segmentKeys =
    new Set();

  const segments = [];


  const nodeFor =
    point => {
      const key =
        nodeKey(
          point
        );

      if (
        !nodes.has(
          key
        )
      ) {
        nodes.set(
          key,
          {
            key,

            x:
              point.x,

            z:
              point.z,

            out: [],
          }
        );
      }

      return nodes.get(
        key
      );
    };


  for (
    const wall of
      walls
  ) {
    const values =
      uniqueSorted(
        cuts.get(
          wall.id
        )
      );

    for (
      let index = 0;
      index <
        values.length -
          1;
      index++
    ) {
      if (
        values[
          index + 1
        ] -
          values[index] <=
        EPS
      ) {
        continue;
      }

      const a =
        nodeFor(
          pointAt(
            wall,
            values[index]
          )
        );

      const b =
        nodeFor(
          pointAt(
            wall,
            values[
              index + 1
            ]
          )
        );

      if (
        a.key ===
        b.key
      ) {
        continue;
      }

      const key =
        a.key <
        b.key
          ? a.key +
            '|' +
            b.key
          : b.key +
            '|' +
            a.key;

      if (
        segmentKeys.has(
          key
        )
      ) {
        throw Error(
          'После пересечения стен образовались совпадающие участки осей.'
        );
      }

      segmentKeys.add(
        key
      );

      segments.push({
        id:
          'segment-' +
          segments.length,

        wallId:
          wall.id,

        thickness:
          wall.thickness,

        a,
        b,
      });

      if (
        segments.length >
        MAX_SUBSEGMENTS
      ) {
        throw Error(
          'Слишком сложная геометрия стен для автоматического распознавания помещений.'
        );
      }
    }
  }


  const halfEdges = [];


  for (
    const segment of
      segments
  ) {
    const forward = {
      id:
        segment.id +
        ':f',

      segment,

      from:
        segment.a,

      to:
        segment.b,
    };

    const reverse = {
      id:
        segment.id +
        ':r',

      segment,

      from:
        segment.b,

      to:
        segment.a,
    };

    forward.twin =
      reverse;

    reverse.twin =
      forward;

    forward.angle =
      Math.atan2(
        forward.to.z -
          forward.from.z,

        forward.to.x -
          forward.from.x
      );

    reverse.angle =
      Math.atan2(
        reverse.to.z -
          reverse.from.z,

        reverse.to.x -
          reverse.from.x
      );

    segment.a.out.push(
      forward
    );

    segment.b.out.push(
      reverse
    );

    halfEdges.push(
      forward,
      reverse
    );
  }


  for (
    const node of
      nodes.values()
  ) {
    node.out.sort(
      (a, b) =>
        a.angle -
        b.angle
    );
  }


  return {
    halfEdges,
  };
}


function faceCycles(
  graph
) {
  const visited =
    new Set();

  const cycles = [];


  for (
    const start of
      graph.halfEdges
  ) {
    if (
      visited.has(
        start.id
      )
    ) {
      continue;
    }

    const cycle = [];

    let current =
      start;

    let closed =
      false;


    for (
      let guard = 0;
      guard <
        graph.halfEdges.length +
          2;
      guard++
    ) {
      if (
        visited.has(
          current.id
        ) &&
        current.id !==
          start.id
      ) {
        break;
      }

      visited.add(
        current.id
      );

      cycle.push(
        current
      );

      const outgoing =
        current.to.out;

      const twinIndex =
        outgoing.findIndex(
          item =>
            item.id ===
            current.twin.id
        );

      if (
        twinIndex < 0 ||
        !outgoing.length
      ) {
        break;
      }

      /*
       * Previous edge in angular order keeps
       * the current planar face on the left.
       */
      current =
        outgoing[
          (
            twinIndex -
            1 +
            outgoing.length
          ) %
          outgoing.length
        ];

      if (
        current.id ===
        start.id
      ) {
        closed =
          true;

        break;
      }
    }


    if (
      !closed ||
      cycle.length < 3
    ) {
      continue;
    }


    const points =
      cycle.map(
        edge => ({
          x:
            edge.from.x,

          z:
            edge.from.z,
        })
      );


    /*
     * Positive cycles are bounded faces.
     * The exterior face has the opposite winding.
     */
    if (
      signedArea(
        points
      ) >
      AREA_EPS
    ) {
      cycles.push(
        cycle
      );
    }
  }


  return cycles;
}


function lineIntersection(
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

  const denominator =
    cross(
      rx,
      rz,
      sx,
      sz
    );

  if (
    Math.abs(
      denominator
    ) <=
    EPS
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
    cross(
      qx,
      qz,
      sx,
      sz
    ) /
    denominator;


  return {
    x:
      a.x +
      rx *
        t,

    z:
      a.z +
      rz *
        t,
  };
}


function offsetLine(
  edge
) {
  const dx =
    edge.to.x -
    edge.from.x;

  const dz =
    edge.to.z -
    edge.from.z;

  const length =
    Math.hypot(
      dx,
      dz
    );

  const half =
    edge.segment.thickness /
    2;

  /*
   * Face traversal is CCW, therefore the
   * room is on the left of every directed edge.
   */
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


  return {
    a: {
      x:
        edge.from.x +
        nx,

      z:
        edge.from.z +
        nz,
    },

    b: {
      x:
        edge.to.x +
        nx,

      z:
        edge.to.z +
        nz,
    },
  };
}


function innerContour(
  cycle
) {
  const lines =
    cycle.map(
      offsetLine
    );

  const points = [];


  for (
    let index = 0;
    index < lines.length;
    index++
  ) {
    const previous =
      lines[
        (
          index -
          1 +
          lines.length
        ) %
        lines.length
      ];

    const current =
      lines[index];

    const intersection =
      lineIntersection(
        previous.a,
        previous.b,
        current.a,
        current.b
      );

    if (
      intersection
    ) {
      points.push(
        intersection
      );

      continue;
    }


    // A dangling partition reverses the traversal at its free end.
    // Preserve both sides of its square cap instead of averaging them
    // into a triangular tip (which overstates the available floor area).
    if (cycle[(index - 1 + cycle.length) % cycle.length].twin === cycle[index]) {
      points.push(previous.b, current.a);
      continue;
    }

    /*
     * Straight continuation.
     * Usually both offset points coincide.
     * The average also keeps a deterministic
     * transition when thickness changes.
     */
    points.push({
      x:
        (
          previous.b.x +
          current.a.x
        ) /
        2,

      z:
        (
          previous.b.z +
          current.a.z
        ) /
        2,
    });
  }


  return points;
}


function polygonCentroid(
  points
) {
  const area2 =
    points.reduce(
      (
        sum,
        point,
        index
      ) => {
        const next =
          points[
            (
              index +
              1
            ) %
            points.length
          ];

        return (
          sum +
          point.x *
            next.z -
          next.x *
            point.z
        );
      },
      0
    );


  if (
    Math.abs(
      area2
    ) <=
    EPS
  ) {
    return [
      points.reduce(
        (
          sum,
          point
        ) =>
          sum +
          point.x,
        0
      ) /
        points.length,

      points.reduce(
        (
          sum,
          point
        ) =>
          sum +
          point.z,
        0
      ) /
        points.length,
    ];
  }


  let x = 0;
  let z = 0;


  for (
    let index = 0;
    index < points.length;
    index++
  ) {
    const point =
      points[index];

    const next =
      points[
        (
          index +
          1
        ) %
        points.length
      ];

    const factor =
      point.x *
        next.z -
      next.x *
        point.z;

    x +=
      (
        point.x +
        next.x
      ) *
      factor;

    z +=
      (
        point.z +
        next.z
      ) *
      factor;
  }


  return [
    x /
      (
        3 *
        area2
      ),

    z /
      (
        3 *
        area2
      ),
  ];
}


function roomFromCycle(
  cycle
) {
  const contour =
    innerContour(
      cycle
    ).map(
      point => ({
        x:
          modelCoordinate(
            point.x
          ),

        z:
          modelCoordinate(
            point.z
          ),
      })
    );


  if (
    contour.length < 3
  ) {
    return null;
  }


  const area =
    signedArea(
      contour
    );

  const perimeter =
    polygonPerimeter(
      contour
    );


  if (
    !Number.isFinite(area) ||
    area <=
      AREA_EPS ||
    !Number.isFinite(
      perimeter
    )
  ) {
    return null;
  }


  return {
    area,

    perimeter,

    label:
      polygonCentroid(
        contour
      ),

    /*
     * New canonical inner room contour.
     */
    contour:
      contour.map(
        point => ({
          x:
            point.x,

          z:
            point.z,
        })
      ),

    /*
     * Compatibility format already used by
     * ceilingChecks and existing room code.
     */
    boundary:
      contour.map(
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
      ),
  };
}


export function measureRooms(
  geometry
) {
  const walls =
    geometry?.walls ||
    [];


  const unsupported =
    reason => ({
      rooms: [],
      area: 0,
      reason,
    });


  if (
    !Array.isArray(walls) ||
    !walls.length
  ) {
    return unsupported(
      'Нет стен для расчёта помещений.'
    );
  }


  if (
    walls.some(
      wall =>
        !wall ||
        ![
          wall.x1,
          wall.z1,
          wall.x2,
          wall.z2,
          wall.thickness,
        ].every(
          Number.isFinite
        ) ||
        wall.thickness <= 0
    )
  ) {
    return unsupported(
      'Не заданы размеры стен.'
    );
  }


  try {
    const rooms =
      faceCycles(
        planarGraph(
          walls
        )
      )
        .map(
          roomFromCycle
        )
        .filter(Boolean)
        .sort(
          (a, b) =>
            a.label[1] -
              b.label[1] ||
            a.label[0] -
              b.label[0]
        )
        .map(
          (
            room,
            index
          ) => ({
            id:
              'room-' +
              (
                index +
                1
              ),

            name:
              'Помещение ' +
              (
                index +
                1
              ),

            ...room,
          })
        );


    return {
      rooms,

      area:
        rooms.reduce(
          (
            sum,
            room
          ) =>
            sum +
            room.area,
          0
        ),

      reason:
        rooms.length
          ? ''
          : 'Замкнутые помещения не найдены. Проверьте разрывы стен.',
    };
  }
  catch (cause) {
    return unsupported(
      cause instanceof Error
        ? cause.message
        : 'Не удалось распознать геометрию помещений.'
    );
  }
}
