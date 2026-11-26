import { identifyRooms } from './roomIdentity.js';
import { validateFloorConstruction } from './constructionLayers.js';

export const FLOOR_COVERINGS = {
  tile: {
    name: 'Плитка',
    color: '#c9b794',
  },
  board: {
    name: 'Инженерная доска',
    color: '#a77b50',
  },
  concrete: {
    name: 'Бетон',
    color: '#939b98',
  },
};

export function floorSurfaces(
  project
) {
  return identifyRooms(
    project.geometry,
    project.roomRegistry ||
      []
  ).rooms.map(
    room => ({
      ...room,
      surfaceId:
        `floor:${room.id}`,
    })
  );
}

function roomBounds(room) {
  const points = room?.contour || [];
  const xs = points.map(point => point.x);
  const zs = points.map(point => point.z);
  return {
    minX: Math.min(...xs),
    minZ: Math.min(...zs),
    width: Math.max(...xs) - Math.min(...xs),
    depth: Math.max(...zs) - Math.min(...zs),
  };
}

// Keeps the finish selector, the layout calculation and the 2D/3D model on the
// same surface. A room floor is never represented by a free-floating rectangle.
export function syncFloorTileLayout(project, room, finish) {
  const finishes = structuredClone(project.finishes || {});
  const layouts = finishes.tileLayouts || [];
  const belongsToRoom = item =>
    item.surfaceId === room.surfaceId ||
    item.roomId === room.id;

  if (finish.covering !== 'tile') {
    finishes.tileLayouts = layouts.filter(item => !belongsToRoom(item));
    return finishes;
  }

  const bounds = roomBounds(room);
  const previous = layouts.find(belongsToRoom);
  const tile = finish.tile || previous || {};
  const layout = {
    ...previous,
    id: previous?.id || `tile:${room.id}`,
    surfaceId: room.surfaceId,
    surfaceKind: 'floor',
    roomId: room.id,
    name: previous?.name || `Плитка · ${room.name}`,
    followSurface: true,
    originX: Number.isFinite(previous?.originX) ? previous.originX : bounds.minX,
    originZ: Number.isFinite(previous?.originZ) ? previous.originZ : bounds.minZ,
    areaWidthM: bounds.width,
    areaHeightM: bounds.depth,
    areaM2: room.area,
    tileWidthMm: tile.widthMm || tile.tileWidthMm || 600,
    tileHeightMm: tile.heightMm || tile.tileHeightMm || 600,
    mode: tile.mode || previous?.mode || 'jointed',
    jointMm: tile.jointMm ?? previous?.jointMm ?? 2,
    pattern: tile.pattern || previous?.pattern || 'straight',
    rotationDeg: tile.rotationDeg ?? previous?.rotationDeg ?? 0,
    svpPerJoint: previous?.svpPerJoint ?? 4,
    wastePercent: previous?.wastePercent ?? 10,
    miter45: previous?.miter45 ?? false,
  };
  finishes.tileLayouts = [...layouts.filter(item => !belongsToRoom(item)), layout];
  return finishes;
}

export function validateSurfaceFinishes(
  value
) {
  if (
    !Array.isArray(value) ||
    value.length > 500
  ) {
    throw Error(
      'Некорректный список покрытий'
    );
  }

  const ids =
    new Set();

  return value.map(
    item => {
      if (
        !item ||
        typeof item.surfaceId !==
          'string' ||
        !item.surfaceId.startsWith(
          'floor:'
        ) ||
        item.surfaceId.length >
          160 ||
        ids.has(
          item.surfaceId
        ) ||
        !Object.hasOwn(
          FLOOR_COVERINGS,
          item.covering
        )
      ) {
        throw Error(
          'Некорректное покрытие поверхности'
        );
      }

      ids.add(
        item.surfaceId
      );

      if (
        item.wet !==
          undefined &&
        typeof item.wet !==
          'boolean'
      ) {
        throw Error(
          'Некорректная влажная зона'
        );
      }

      if (
        item.tile &&
        (
          !Number.isFinite(
            item.tile.widthMm
          ) ||
          item.tile.widthMm <
            20 ||
          item.tile.widthMm >
            4000 ||
          !Number.isFinite(
            item.tile.heightMm
          ) ||
          item.tile.heightMm <
            20 ||
          item.tile.heightMm >
            4000 ||
          !Number.isFinite(
            item.tile.jointMm
          ) ||
          item.tile.jointMm <
            0 ||
          item.tile.jointMm >
            20
        )
      ) {
        throw Error(
          'Проверьте размер плитки и шов'
        );
      }

      return {
        ...(item.construction !== undefined ? {construction:validateFloorConstruction(item.construction)} : {}),
        surfaceId:
          item.surfaceId,
        covering:
          item.covering,

        ...(item.wet !==
        undefined
          ? {
              wet:
                item.wet,
            }
          : {}),

        ...(item.tile
          ? {
              tile: {
                widthMm:
                  item.tile
                    .widthMm,
                heightMm:
                  item.tile
                    .heightMm,
                jointMm:
                  item.tile
                    .jointMm,
                pattern:
                  ['straight', 'staggered'].includes(item.tile.pattern)
                    ? item.tile.pattern
                    : 'straight',
                rotationDeg:
                  Number.isFinite(item.tile.rotationDeg)
                    ? item.tile.rotationDeg
                    : 0,
              },
            }
          : {}),
      };
    }
  );
}

// Input-independent operation:
// desktop and XR adapters use the same command.
export function applySurfaceCommand(
  project,
  command
) {
  if (
    command.type !==
      'set-floor-covering' ||
    !floorSurfaces(
      project
    ).some(
      room =>
        room.surfaceId ===
        command.surfaceId
    )
  ) {
    throw Error(
      'Поверхность пола не найдена'
    );
  }

  const current =
    project.surfaceFinishes
      ?.find(
        item =>
          item.surfaceId ===
          command.surfaceId
      );

  const surfaceFinishes =
    validateSurfaceFinishes([
      ...(
        project
          .surfaceFinishes ||
        []
      ).filter(
        item =>
          item.surfaceId !==
          command.surfaceId
      ),

      {
        ...current,

        surfaceId:
          command.surfaceId,

        covering:
          command.covering,

        ...(command.wet !==
        undefined
          ? {
              wet:
                command.wet,
            }
          : {}),

        ...(command.tile
          ? {
              tile:
                command.tile,
            }
          : {}),
      },
    ]);

  return {
    ...project,
    surfaceFinishes,
  };
}
