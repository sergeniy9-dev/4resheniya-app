const EPSILON = 1e-9;

function finite(value) {
  return Number.isFinite(value);
}

function asPoint(value) {
  if (Array.isArray(value)) {
    const x =
      Number(value[0]);

    const z =
      Number(
        value.length >= 3
          ? value[2]
          : value[1]
      );

    return finite(x) &&
      finite(z)
        ? { x, z }
        : null;
  }

  const x =
    Number(value?.x);

  const z =
    Number(value?.z);

  return finite(x) &&
    finite(z)
      ? { x, z }
      : null;
}

export function polygonPoints(
  value
) {
  if (!Array.isArray(value)) {
    return [];
  }

  const result =
    value.map(asPoint);

  return result.some(
    point =>
      !point
  )
    ? []
    : result;
}

export function polygonEdges(
  value
) {
  const points =
    polygonPoints(value);

  if (points.length < 2) {
    return [];
  }

  return points.map(
    (
      point,
      index
    ) => [
      point,
      points[
        (
          index +
          1
        ) %
        points.length
      ],
    ]
  );
}

export function polygonStrictlyContains(outer, inner) {
  if (inner.length < 3 || !inner.every(point => pointInPolygon(point, outer, { includeBoundary: false }))) {
    return false;
  }
  const boundary = polygonEdges(outer);
  return !polygonEdges(inner).some(([a, b]) =>
    boundary.some(([c, d]) => segmentsIntersect2D(a, b, c, d))
  );
}

export function polygonSignedArea(
  value
) {
  const points =
    polygonPoints(value);

  if (points.length < 3) {
    return 0;
  }

  let sum = 0;

  for (
    let index = 0;
    index < points.length;
    index++
  ) {
    const current =
      points[index];

    const next =
      points[
        (
          index +
          1
        ) %
        points.length
      ];

    sum +=
      current.x *
        next.z -
      next.x *
        current.z;
  }

  return sum / 2;
}

export function polygonArea(
  value
) {
  return Math.abs(
    polygonSignedArea(
      value
    )
  );
}

export function polygonPerimeter(
  value
) {
  return polygonEdges(
    value
  ).reduce(
    (
      sum,
      [a, b]
    ) =>
      sum +
      Math.hypot(
        b.x -
          a.x,
        b.z -
          a.z
      ),
    0
  );
}

export function polygonBounds(
  value
) {
  const points =
    polygonPoints(value);

  if (!points.length) {
    return null;
  }

  const xs =
    points.map(
      point =>
        point.x
    );

  const zs =
    points.map(
      point =>
        point.z
    );

  const minX =
    Math.min(...xs);

  const maxX =
    Math.max(...xs);

  const minZ =
    Math.min(...zs);

  const maxZ =
    Math.max(...zs);

  return {
    minX,
    maxX,
    minZ,
    maxZ,

    width:
      maxX -
      minX,

    depth:
      maxZ -
      minZ,
  };
}

function cross(
  a,
  b,
  c
) {
  return (
    (
      b.x -
      a.x
    ) *
      (
        c.z -
        a.z
      ) -
    (
      b.z -
      a.z
    ) *
      (
        c.x -
        a.x
      )
  );
}

export function pointOnSegment(
  pointValue,
  aValue,
  bValue,
  tolerance = EPSILON
) {
  const point =
    asPoint(pointValue);

  const a =
    asPoint(aValue);

  const b =
    asPoint(bValue);

  if (
    !point ||
    !a ||
    !b
  ) {
    return false;
  }

  if (
    Math.abs(
      cross(
        a,
        b,
        point
      )
    ) >
    tolerance
  ) {
    return false;
  }

  return (
    point.x >=
      Math.min(
        a.x,
        b.x
      ) -
        tolerance &&
    point.x <=
      Math.max(
        a.x,
        b.x
      ) +
        tolerance &&
    point.z >=
      Math.min(
        a.z,
        b.z
      ) -
        tolerance &&
    point.z <=
      Math.max(
        a.z,
        b.z
      ) +
        tolerance
  );
}

export function pointInPolygon(
  pointValue,
  value,
  options = {}
) {
  const point =
    asPoint(pointValue);

  const points =
    polygonPoints(value);

  const includeBoundary =
    options.includeBoundary !==
    false;

  if (
    !point ||
    points.length < 3
  ) {
    return false;
  }

  if (includeBoundary) {
    for (
      const [a, b] of
      polygonEdges(points)
    ) {
      if (
        pointOnSegment(
          point,
          a,
          b
        )
      ) {
        return true;
      }
    }
  }

  let inside = false;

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

    const crosses =
      (
        a.z >
        point.z
      ) !==
      (
        b.z >
        point.z
      );

    if (!crosses) {
      continue;
    }

    const x =
      a.x +
      (
        (
          point.z -
          a.z
        ) *
        (
          b.x -
          a.x
        )
      ) /
        (
          b.z -
          a.z
        );

    if (
      point.x <
      x
    ) {
      inside =
        !inside;
    }
  }

  return inside;
}

function sign(
  value,
  tolerance
) {
  if (
    value >
    tolerance
  ) {
    return 1;
  }

  if (
    value <
    -tolerance
  ) {
    return -1;
  }

  return 0;
}

export function segmentsIntersect2D(
  aValue,
  bValue,
  cValue,
  dValue,
  options = {}
) {
  const a =
    asPoint(aValue);

  const b =
    asPoint(bValue);

  const c =
    asPoint(cValue);

  const d =
    asPoint(dValue);

  if (
    !a ||
    !b ||
    !c ||
    !d
  ) {
    return false;
  }

  const tolerance =
    Number.isFinite(
      options.tolerance
    )
      ? Math.max(
          0,
          options.tolerance
        )
      : EPSILON;

  const includeBoundary =
    options.includeBoundary !==
    false;

  const abC =
    sign(
      cross(
        a,
        b,
        c
      ),
      tolerance
    );

  const abD =
    sign(
      cross(
        a,
        b,
        d
      ),
      tolerance
    );

  const cdA =
    sign(
      cross(
        c,
        d,
        a
      ),
      tolerance
    );

  const cdB =
    sign(
      cross(
        c,
        d,
        b
      ),
      tolerance
    );

  if (
    abC *
      abD <
      0 &&
    cdA *
      cdB <
      0
  ) {
    return true;
  }

  if (!includeBoundary) {
    return false;
  }

  return (
    (
      abC === 0 &&
      pointOnSegment(
        c,
        a,
        b,
        tolerance
      )
    ) ||
    (
      abD === 0 &&
      pointOnSegment(
        d,
        a,
        b,
        tolerance
      )
    ) ||
    (
      cdA === 0 &&
      pointOnSegment(
        a,
        c,
        d,
        tolerance
      )
    ) ||
    (
      cdB === 0 &&
      pointOnSegment(
        b,
        c,
        d,
        tolerance
      )
    )
  );
}

export function polygonHasSelfIntersections(
  value
) {
  const points =
    polygonPoints(value);

  const count =
    points.length;

  if (count < 4) {
    return false;
  }

  const edges =
    polygonEdges(
      points
    );

  for (
    let first = 0;
    first < count;
    first++
  ) {
    for (
      let second =
        first + 1;
      second < count;
      second++
    ) {
      const adjacent =
        second ===
          first + 1 ||
        (
          first === 0 &&
          second ===
            count - 1
        );

      if (adjacent) {
        continue;
      }

      if (
        segmentsIntersect2D(
          edges[first][0],
          edges[first][1],
          edges[second][0],
          edges[second][1]
        )
      ) {
        return true;
      }
    }
  }

  return false;
}

function pointOnPolygonBoundary(
  point,
  polygon,
  tolerance = EPSILON
) {
  for (
    const [a, b] of
    polygonEdges(polygon)
  ) {
    if (
      pointOnSegment(
        point,
        a,
        b,
        tolerance
      )
    ) {
      return true;
    }
  }

  return false;
}


function pointStrictlyInPolygon(
  point,
  polygon
) {
  if (
    pointOnPolygonBoundary(
      point,
      polygon
    )
  ) {
    return false;
  }

  return pointInPolygon(
    point,
    polygon,
    {
      includeBoundary:
        false,
    }
  );
}


function polygonInteriorSample(
  polygon
) {
  const points =
    polygonPoints(
      polygon
    );

  if (
    points.length < 3
  ) {
    return null;
  }

  const signedArea =
    polygonSignedArea(
      points
    );

  if (
    Math.abs(
      signedArea
    ) <=
    EPSILON
  ) {
    return null;
  }

  const winding =
    signedArea > 0
      ? 1
      : -1;

  const bounds =
    polygonBounds(
      points
    );

  const scale =
    Math.max(
      bounds?.width || 0,
      bounds?.depth || 0,
      1
    );

  const offsets = [
    scale * 1e-7,
    scale * 1e-6,
    scale * 1e-5,
    scale * 1e-4,
  ];

  for (
    const [a, b] of
    polygonEdges(points)
  ) {
    const dx =
      b.x -
      a.x;

    const dz =
      b.z -
      a.z;

    const length =
      Math.hypot(
        dx,
        dz
      );

    if (
      length <=
      EPSILON
    ) {
      continue;
    }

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

    /*
     * CCW polygon:
     * interior is on the left side
     * of each directed edge.
     */
    const nx =
      (
        -dz /
        length
      ) *
      winding;

    const nz =
      (
        dx /
        length
      ) *
      winding;

    for (
      const offset of offsets
    ) {
      const candidate = {
        x:
          middle.x +
          nx *
            offset,

        z:
          middle.z +
          nz *
            offset,
      };

      if (
        pointStrictlyInPolygon(
          candidate,
          points
        )
      ) {
        return candidate;
      }
    }
  }

  return null;
}


/*
 * Positive-area polygon overlap.
 *
 * Boundary-only contact does NOT count:
 * - shared corner -> false
 * - shared edge   -> false
 *
 * This intentionally matches the old
 * strict rectangle overlap semantics.
 */
export function polygonsOverlap(
  firstValue,
  secondValue
) {
  const first =
    polygonPoints(
      firstValue
    );

  const second =
    polygonPoints(
      secondValue
    );

  if (
    first.length < 3 ||
    second.length < 3
  ) {
    return false;
  }

  if (
    polygonArea(first) <=
      EPSILON ||
    polygonArea(second) <=
      EPSILON
  ) {
    return false;
  }

  const firstEdges =
    polygonEdges(
      first
    );

  const secondEdges =
    polygonEdges(
      second
    );


  /*
   * Proper edge crossings immediately
   * prove positive-area overlap.
   */
  for (
    const [a, b] of
    firstEdges
  ) {
    for (
      const [c, d] of
      secondEdges
    ) {
      if (
        segmentsIntersect2D(
          a,
          b,
          c,
          d,
          {
            includeBoundary:
              false,
          }
        )
      ) {
        return true;
      }
    }
  }


  /*
   * Vertex containment.
   */
  for (
    const point of first
  ) {
    if (
      pointStrictlyInPolygon(
        point,
        second
      )
    ) {
      return true;
    }
  }

  for (
    const point of second
  ) {
    if (
      pointStrictlyInPolygon(
        point,
        first
      )
    ) {
      return true;
    }
  }


  /*
   * Handles partially coincident /
   * collinear shapes where vertices
   * themselves may lie on boundaries.
   */
  for (
    const [a, b] of
    firstEdges
  ) {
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
      pointStrictlyInPolygon(
        middle,
        second
      )
    ) {
      return true;
    }
  }

  for (
    const [a, b] of
    secondEdges
  ) {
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
      pointStrictlyInPolygon(
        middle,
        first
      )
    ) {
      return true;
    }
  }


  /*
   * Identical / fully coincident
   * boundaries need an interior sample.
   */
  const firstSample =
    polygonInteriorSample(
      first
    );

  if (
    firstSample &&
    pointStrictlyInPolygon(
      firstSample,
      second
    )
  ) {
    return true;
  }

  const secondSample =
    polygonInteriorSample(
      second
    );

  if (
    secondSample &&
    pointStrictlyInPolygon(
      secondSample,
      first
    )
  ) {
    return true;
  }

  return false;
}

/*
 * Clips one infinite-style axis-aligned
 * construction line, limited to [min,max],
 * by a polygon.
 *
 * axis === 'x':
 *   line runs along X, fixed Z.
 *
 * axis === 'z':
 *   line runs along Z, fixed X.
 *
 * Result:
 * [
 *   [ {x,z}, {x,z} ],
 *   ...
 * ]
 *
 * Concave polygons may return several
 * disconnected segments.
 */
export function clipAxisAlignedLineToPolygon(
  value,
  axis,
  fixedValue,
  minValue,
  maxValue,
  options = {}
) {
  const points =
    polygonPoints(
      value
    );

  if (
    points.length < 3 ||
    !['x', 'z'].includes(axis)
  ) {
    return [];
  }

  const fixed =
    Number(fixedValue);

  const rawMin =
    Number(minValue);

  const rawMax =
    Number(maxValue);

  if (
    !finite(fixed) ||
    !finite(rawMin) ||
    !finite(rawMax)
  ) {
    return [];
  }

  const min =
    Math.min(
      rawMin,
      rawMax
    );

  const max =
    Math.max(
      rawMin,
      rawMax
    );

  const tolerance =
    Number.isFinite(
      options.tolerance
    )
      ? Math.max(
          0,
          options.tolerance
        )
      : EPSILON;

  if (
    max -
      min <=
    tolerance
  ) {
    return [];
  }

  const coordinates = [
    min,
    max,
  ];

  const addCoordinate =
    value => {
      if (
        !finite(value) ||
        value <
          min -
            tolerance ||
        value >
          max +
            tolerance
      ) {
        return;
      }

      coordinates.push(
        Math.max(
          min,
          Math.min(
            max,
            value
          )
        )
      );
    };


  for (
    const [a, b] of
    polygonEdges(points)
  ) {
    if (
      axis === 'x'
    ) {
      const da =
        a.z -
        fixed;

      const db =
        b.z -
        fixed;

      if (
        Math.abs(da) <=
          tolerance &&
        Math.abs(db) <=
          tolerance
      ) {
        addCoordinate(a.x);
        addCoordinate(b.x);
        continue;
      }

      const dz =
        b.z -
        a.z;

      if (
        Math.abs(dz) <=
        tolerance
      ) {
        continue;
      }

      const t =
        (
          fixed -
          a.z
        ) /
        dz;

      if (
        t <
          -tolerance ||
        t >
          1 +
            tolerance
      ) {
        continue;
      }

      addCoordinate(
        a.x +
          (
            b.x -
            a.x
          ) *
            t
      );

      continue;
    }


    const da =
      a.x -
      fixed;

    const db =
      b.x -
      fixed;

    if (
      Math.abs(da) <=
        tolerance &&
      Math.abs(db) <=
        tolerance
    ) {
      addCoordinate(a.z);
      addCoordinate(b.z);
      continue;
    }

    const dx =
      b.x -
      a.x;

    if (
      Math.abs(dx) <=
      tolerance
    ) {
      continue;
    }

    const t =
      (
        fixed -
        a.x
      ) /
      dx;

    if (
      t <
        -tolerance ||
      t >
        1 +
          tolerance
    ) {
      continue;
    }

    addCoordinate(
      a.z +
        (
          b.z -
          a.z
        ) *
          t
    );
  }


  coordinates.sort(
    (a, b) =>
      a -
      b
  );


  const unique = [];

  for (
    const coordinate of
    coordinates
  ) {
    if (
      !unique.length ||
      Math.abs(
        coordinate -
        unique[
          unique.length -
          1
        ]
      ) >
        tolerance
    ) {
      unique.push(
        coordinate
      );
    }
  }


  const point =
    coordinate =>
      axis === 'x'
        ? {
            x: coordinate,
            z: fixed,
          }
        : {
            x: fixed,
            z: coordinate,
          };


  const segments = [];

  for (
    let index = 0;
    index <
      unique.length -
        1;
    index++
  ) {
    const from =
      unique[index];

    const to =
      unique[
        index +
        1
      ];

    if (
      to -
        from <=
      tolerance
    ) {
      continue;
    }

    const middle =
      point(
        (
          from +
          to
        ) /
          2
      );

    if (
      !pointInPolygon(
        middle,
        points
      )
    ) {
      continue;
    }

    segments.push([
      point(from),
      point(to),
    ]);
  }

  return segments;
}
