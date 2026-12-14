import { identifyRooms } from './roomIdentity.js';
import { validateFloorConstruction } from './constructionLayers.js';
import {raisedFloorLayout,validateRaisedFloor} from './raisedFloor.js';
import {polygonArea, polygonStrictlyContains} from './polygonGeometry.js';

export const FLOOR_COVERINGS = {
  none: {name:'Без финишного покрытия',color:'#a7b6b3'},
  carpet: {
    name: 'Ковровая плитка',
    color: '#b8a692',
  },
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

export function effectiveFloorCovering(finish) {
  if(finish?.raisedFloor&&finish.covering==='concrete'&&!finish.construction?.layers.some(layer=>layer.role==='finish'))return 'none';
  return finish?.covering;
}

export function setRaisedFloor(project, surfaceId, value) {
  const room = floorSurfaces(project).find(room => room.surfaceId === surfaceId);
  if (!room) throw Error('Помещение не найдено.');
  const finishes = project.surfaceFinishes || [];
  const next = {...(finishes.find(f => f.surfaceId === surfaceId) || {surfaceId,covering:'concrete'})};
  if (value === null) delete next.raisedFloor;
  else {
    next.raisedFloor = validateRaisedFloor(value);
    if (raisedFloorLayout(room,next.raisedFloor).staleHatches.length)
      throw Error('Люк должен занимать целую панель.');
  }
  return {...project,surfaceFinishes:validateSurfaceFinishes([...finishes.filter(f=>f.surfaceId!==surfaceId),next])};
}

export function raisedFloorReport(project) {
  const rooms = floorSurfaces(project);
  return (project.surfaceFinishes || []).filter(f => f.raisedFloor).map(f => {
    const room = rooms.find(r => r.surfaceId === f.surfaceId);
    try {
      if (!room) throw Error('Помещение отсутствует.');
      const layout = raisedFloorLayout(room,f.raisedFloor);
      return {surfaceId:f.surfaceId,name:room.name,...layout};
    } catch (error) {
      return {surfaceId:f.surfaceId,name:room?.name || f.surfaceId,error:error.message};
    }
  });
}

export function roomFloorPlan(project) {
  const rooms = identifyRooms(project.geometry, project.roomRegistry || []).rooms;
  return {
    floors: rooms.filter(room => !room.openToSky).map(room => ({
      ...room,
      surfaceId: `floor:${room.id}`,
    })),
    openCourtyards: rooms.filter(room => room.openToSky).map(room => room.contour),
  };
}

export function floorSurfaces(project) {
  return roomFloorPlan(project).floors;
}

export function roomFloorHoles(rooms, openCourtyards = []) {
  const holes = new Map();
  const courtyards = openCourtyards.map(contour => ({contour, area: polygonArea(contour)}));
  const byArea = [...rooms, ...courtyards].sort((a, b) => a.area - b.area);
  for (const room of byArea) {
    const parent = byArea.find(candidate => candidate.area > room.area &&
      polygonStrictlyContains(candidate.contour, room.contour));
    if (!parent?.id) continue;
    if (!holes.has(parent.id)) holes.set(parent.id, []);
    holes.get(parent.id).push(room.contour);
  }
  return holes;
}

export function measureProjectFloor(project) {
  const measured = identifyRooms(project.geometry, project.roomRegistry || []);
  const floors = measured.rooms.filter(room => !room.openToSky);
  const holes = roomFloorHoles(floors, measured.rooms.filter(room => room.openToSky).map(room => room.contour));
  const rooms = floors.map(room => ({
    ...room,
    area: Math.max(0, room.area -
      (holes.get(room.id) || []).reduce((total, contour) => total + polygonArea(contour), 0)),
  }));
  return {rooms, area: rooms.reduce((total, room) => total + room.area, 0), reason: measured.reason};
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
        ...(item.raisedFloor !== undefined ? {raisedFloor:validateRaisedFloor(item.raisedFloor)} : {}),
        surfaceId:
          item.surfaceId,
        covering:
          effectiveFloorCovering(item),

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
