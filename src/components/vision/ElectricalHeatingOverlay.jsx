import {
  ELECTRIC_HEATING_TYPES,
  HEATING_TYPES,
  floorHeatingPath,
} from './floorHeating.js';


const centroid = contour => {
  if (
    !Array.isArray(contour) ||
    !contour.length
  ) {
    return {
      x: 0,
      z: 0,
    };
  }

  return contour.reduce(
    (result, point) => ({
      x:
        result.x +
        point.x /
          contour.length,

      z:
        result.z +
        point.z /
          contour.length,
    }),
    {
      x: 0,
      z: 0,
    }
  );
};


export default function ElectricalHeatingOverlay({
  rooms = [],
  zones = [],
  selection,
  onSelect,
}) {
  return (
    <g className="ee-heating-overlay">
      {zones
        .filter(
          zone =>
            ELECTRIC_HEATING_TYPES.has(
              zone.type
            )
        )
        .map(
          zone => {
            const room =
              rooms.find(
                item =>
                  item.surfaceId ===
                  zone.surfaceId
              );

            if (!room) {
              return null;
            }

            const path =
              floorHeatingPath(
                room,
                zone
              );

            const center =
              centroid(
                room.contour
              );

            const selected =
              selection?.type ===
                'floorHeatingZone' &&
              selection.id ===
                zone.id;

            return (
              <g
                key={zone.id}
                data-electric-heating-zone={
                  zone.id
                }
                className={
                  selected
                    ? 'is-selected'
                    : ''
                }
                onClick={
                  event => {
                    event.stopPropagation();

                    onSelect(
                      zone.id
                    );
                  }
                }
              >
                <polygon
                  points={
                    room.contour
                      .map(
                        point =>
                          `${point.x},${point.z}`
                      )
                      .join(' ')
                  }
                  fill={
                    selected
                      ? '#f0a43a'
                      : '#e8872d'
                  }
                  fillOpacity={
                    selected
                      ? .16
                      : .07
                  }
                  stroke={
                    selected
                      ? '#b86b16'
                      : '#d27a27'
                  }
                  strokeWidth={
                    selected
                      ? .045
                      : .025
                  }
                  strokeDasharray={
                    path.reason
                      ? '.10 .06'
                      : undefined
                  }
                />

                {path.points.length >
                  1 && (
                  <polyline
                    points={
                      path.points
                        .map(
                          point =>
                            `${point[0]},${point[2]}`
                        )
                        .join(' ')
                    }
                    fill="none"
                    stroke={
                      selected
                        ? '#a95713'
                        : '#dd7924'
                    }
                    strokeWidth={
                      selected
                        ? .045
                        : .03
                    }
                    pointerEvents="none"
                  />
                )}

                {selected && (
                  <text
                    x={center.x}
                    y={center.z}
                    textAnchor="middle"
                    className="ee-heating-label"
                    pointerEvents="none"
                  >
                    ТП ·{' '}
                    {HEATING_TYPES[
                      zone.type
                    ]}
                  </text>
                )}

                {selected && path.reason && (
                  <text
                    x={center.x}
                    y={
                      center.z +
                      .18
                    }
                    textAnchor="middle"
                    className="ee-heating-warning"
                    pointerEvents="none"
                  >
                    схема требует ручной
                    геометрии
                  </text>
                )}
              </g>
            );
          }
        )}
    </g>
  );
}
