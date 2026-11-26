import {
  editOpening,
  openingPositionOnWall,
  openingResizePatchOnWall,
  OPENING_SNAP_MM,
  wallLength,
} from './planGeometry.js';

const mm = value =>
  Math.round(
    value * 1000
  );

export default function OpeningCadControls({
  opening,
  geometry,
  elementDrag,
  apply,
  setSelection,
  setError,
}) {
  if (!opening) return null;

  const wall =
    geometry.walls.find(
      item =>
        item.id ===
        opening.wallId
    );

  if (!wall) return null;

  const length =
    wallLength(wall);

  if (
    !Number.isFinite(length) ||
    length <= 0
  ) {
    return null;
  }

  const dx =
    (wall.x2 - wall.x1) /
    length;

  const dz =
    (wall.z2 - wall.z1) /
    length;

  const angle =
    Math.atan2(
      dz,
      dx
    ) * 180 / Math.PI;

  const preview =
    elementDrag.preview;

  const resizing =
    preview?.shape?.kind ===
      'opening-resize' &&
    preview.shape.id ===
      opening.id;

  const moving =
    preview?.shape?.kind ===
      'opening' &&
    preview.shape.id ===
      opening.id;

  let position =
    opening.position;

  let width =
    opening.width;

  let valid = true;
  let reason = '';

  try {
    if (resizing) {
      const patch =
        openingResizePatchOnWall(
          geometry,
          opening.id,
          preview.shape.edge,
          preview.point,
          OPENING_SNAP_MM
        );

      position =
        patch.position;

      width =
        patch.width;

      editOpening(
        geometry,
        opening.id,
        patch
      );
    } else if (moving) {
      position =
        openingPositionOnWall(
          geometry,
          opening.id,
          preview.point,
          OPENING_SNAP_MM
        );

      editOpening(
        geometry,
        opening.id,
        { position }
      );
    }
  } catch (cause) {
    valid = false;

    reason =
      cause instanceof Error
        ? cause.message
        : 'Недопустимое положение проёма.';
  }

  const end =
    position + width;

  const right =
    Math.max(
      0,
      length - end
    );

  const hingeSide =
    opening.hingeSide ??
    'start';

  const swingSide =
    opening.swingSide ??
    1;

  const dimensionY =
    -(
      wall.thickness / 2 +
      .3
    );

  const textY =
    dimensionY - .07;

  const beginResize =
    (edge, event) => {
      event.preventDefault();
      event.stopPropagation();

      setSelection({
        type: 'opening',
        id: opening.id,
      });

      setError('');

      const distance =
        edge === 'start'
          ? opening.position
          : (
              opening.position +
              opening.width
            );

      const origin = {
        x:
          wall.x1 +
          dx * distance,
        z:
          wall.z1 +
          dz * distance,
      };

      elementDrag.start(
        event,
        origin,

        next => {
          try {
            const patch =
              openingResizePatchOnWall(
                geometry,
                opening.id,
                edge,
                next,
                OPENING_SNAP_MM
              );

            if (
              apply(
                () =>
                  editOpening(
                    geometry,
                    opening.id,
                    patch
                  )
              )
            ) {
              setSelection({
                type: 'opening',
                id: opening.id,
              });

              setError('');
            }
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Не удалось изменить ширину проёма.'
            );
          }
        },

        {
          kind:
            'opening-resize',
          id:
            opening.id,
          wallId:
            opening.wallId,
          edge,
        }
      );
    };

  const hingeX =
    hingeSide === 'end'
      ? end
      : position;

  const closedX =
    hingeSide === 'end'
      ? position
      : end;

  const openY =
    swingSide * width;

  const sweep =
    hingeSide === 'start'
      ? (
          swingSide > 0
            ? 1
            : 0
        )
      : (
          swingSide > 0
            ? 0
            : 1
        );

  return (
    <g
      className={
        'pe-opening-cad ' +
        (
          valid
            ? 'is-valid'
            : 'is-invalid'
        )
      }
      transform={
        'translate(' +
        wall.x1 +
        ' ' +
        wall.z1 +
        ') rotate(' +
        angle +
        ')'
      }
    >
      <rect
        x={position}
        y={
          -wall.thickness / 2 -
          .025
        }
        width={width}
        height={
          wall.thickness +
          .05
        }
        rx=".015"
        className="pe-opening-cad-highlight"
        pointerEvents="none"
      />

      <line
        x1="0"
        y1={dimensionY}
        x2={length}
        y2={dimensionY}
        className="pe-opening-cad-dimension"
        pointerEvents="none"
      />

      {[
        0,
        position,
        end,
        length,
      ].map(
        (value, index) => (
          <line
            key={index}
            x1={value}
            y1={
              dimensionY -
              .055
            }
            x2={value}
            y2={
              dimensionY +
              .055
            }
            className="pe-opening-cad-dimension"
            pointerEvents="none"
          />
        )
      )}

      {[
        [
          position / 2,
          position,
        ],
        [
          position +
          width / 2,
          width,
        ],
        [
          end +
          right / 2,
          right,
        ],
      ].map(
        (
          [x, value],
          index
        ) => (
          <text
            key={index}
            x={x}
            y={textY}
            textAnchor="middle"
            className="pe-opening-cad-text"
            pointerEvents="none"
          >
            {mm(value)} мм
          </text>
        )
      )}

      {opening.type ===
        'door' && (
        <g
          className="pe-opening-cad-swing"
          pointerEvents="none"
        >
          <line
            x1={hingeX}
            y1="0"
            x2={hingeX}
            y2={openY}
          />

          <path
            d={
              'M ' +
              closedX +
              ' 0 A ' +
              width +
              ' ' +
              width +
              ' 0 0 ' +
              sweep +
              ' ' +
              hingeX +
              ' ' +
              openY
            }
          />

          <circle
            cx={hingeX}
            cy="0"
            r=".03"
          />
        </g>
      )}

      <circle
        cx={position}
        cy="0"
        r=".085"
        className="pe-opening-resize-handle"
        onPointerDown={
          event =>
            beginResize(
              'start',
              event
            )
        }
      />

      <circle
        cx={end}
        cy="0"
        r=".085"
        className="pe-opening-resize-handle"
        onPointerDown={
          event =>
            beginResize(
              'end',
              event
            )
        }
      />

      {!valid && (
        <text
          x={
            position +
            width / 2
          }
          y={
            dimensionY -
            .18
          }
          textAnchor="middle"
          className="pe-opening-cad-error"
          pointerEvents="none"
        >
          {reason}
        </text>
      )}
    </g>
  );
}
