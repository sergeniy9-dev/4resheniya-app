import {
  measureRooms,
} from './roomGeometry.js';


const MAX_ROOMS = 500;

const POINT_EPS =
  1e-7;


const finitePoint =
  point =>
    Array.isArray(point) &&
    point.length === 2 &&
    point.every(
      Number.isFinite
    );


function pointOnSegment(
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
    1e-20
  ) {
    return (
      Math.hypot(
        point.x - a.x,
        point.z - a.z
      ) <=
      POINT_EPS
    );
  }


  const t =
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
    length2;


  if (
    t <
      -POINT_EPS ||
    t >
      1 +
        POINT_EPS
  ) {
    return false;
  }


  const x =
    a.x +
    dx *
      Math.max(
        0,
        Math.min(
          1,
          t
        )
      );

  const z =
    a.z +
    dz *
      Math.max(
        0,
        Math.min(
          1,
          t
        )
      );


  return (
    Math.hypot(
      point.x - x,
      point.z - z
    ) <=
    POINT_EPS
  );
}


function pointInContour(
  contour,
  point
) {
  if (
    !Array.isArray(
      contour
    ) ||
    contour.length < 3
  ) {
    return false;
  }


  for (
    let index = 0;
    index <
      contour.length;
    index++
  ) {
    const a =
      contour[index];

    const b =
      contour[
        (
          index +
          1
        ) %
        contour.length
      ];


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


  let inside = false;


  for (
    let i = 0,
      j =
        contour.length -
        1;
    i <
      contour.length;
    j = i++
  ) {
    const a =
      contour[i];

    const b =
      contour[j];


    const crosses =
      (
        a.z >
        point.z
      ) !==
        (
          b.z >
          point.z
        ) &&
      point.x <
        (
          (
            b.x -
            a.x
          ) *
            (
              point.z -
              a.z
            )
        ) /
          (
            b.z -
            a.z
          ) +
          a.x;


    if (crosses) {
      inside =
        !inside;
    }
  }


  return inside;
}


function hashText(
  value
) {
  let hash =
    2166136261;


  for (
    let index = 0;
    index <
      value.length;
    index++
  ) {
    hash ^=
      value.charCodeAt(
        index
      );

    hash =
      Math.imul(
        hash,
        16777619
      );
  }


  return (
    hash >>>
    0
  ).toString(36);
}


function roomFingerprint(
  room
) {
  return room.contour
    .map(
      point =>
        Math.round(
          point.x *
          1000
        ) +
        ':' +
        Math.round(
          point.z *
          1000
        )
    )
    .sort()
    .join('|');
}


function generatedId(
  room
) {
  return (
    'room-' +
    hashText(
      roomFingerprint(
        room
      )
    )
  );
}


function normalizeRegistry(
  input
) {
  if (
    input === undefined ||
    input === null
  ) {
    return [];
  }


  if (
    !Array.isArray(
      input
    ) ||
    input.length >
      MAX_ROOMS
  ) {
    throw new Error(
      'Некорректный реестр помещений.'
    );
  }


  const ids =
    new Set();

  const numbers =
    new Set();


  return input.map(
    entry => {

      if (
        !entry ||
        typeof entry !==
          'object' ||
        typeof entry.id !==
          'string' ||
        !entry.id ||
        entry.id.length >
          120 ||
        ids.has(
          entry.id
        ) ||
        !Number.isInteger(
          entry.number
        ) ||
        entry.number < 1 ||
        entry.number >
          10000 ||
        numbers.has(
          entry.number
        ) ||
        typeof entry.name !==
          'string' ||
        entry.name.length >
          160 ||
        !finitePoint(
          entry.anchor
        )
      ) {
        throw new Error(
          'Некорректная идентичность помещения.'
        );
      }


      ids.add(
        entry.id
      );
      if(entry.nameCustom!==undefined&&typeof entry.nameCustom!=='boolean')throw new Error('Некорректный режим названия помещения.');
      if (entry.openToSky !== undefined && typeof entry.openToSky !== 'boolean') {
        throw new Error('Некорректный признак открытого двора.');
      }

      numbers.add(
        entry.number
      );


      return {
        id:
          entry.id,

        number:
          entry.number,

        name:
          entry.name,
        ...(entry.nameCustom!==undefined?{nameCustom:entry.nameCustom}:{}),
        ...(entry.openToSky ? { openToSky: true } : {}),

        anchor: [
          entry.anchor[0],
          entry.anchor[1],
        ],

        active:
          entry.active !==
          false,
      };
    }
  );
}


function nextRoomNumber(
  registry
) {
  return registry.reduce(
    (
      result,
      entry
    ) =>
      Math.max(
        result,
        entry.number
      ),
    0
  ) + 1;
}


function newIdentity(
  room,
  number,
  existingIds
) {
  let id =
    generatedId(
      room
    );


  if (
    existingIds.has(
      id
    )
  ) {
    id =
      id +
      '-' +
      number;
  }


  existingIds.add(
    id
  );


  return {
    id,

    number,

    name:
      'Помещение ' +
      number,

    anchor: [
      room.label[0],
      room.label[1],
    ],

    active:
      true,
  };
}


/*
 * Room geometry and room identity are deliberately separate.
 *
 * measureRooms() may sort geometry however it needs.
 * This registry keeps the human/project identity stable.
 */
export function reconcileRoomRegistry(
  geometry,
  input = []
) {
  const measured =
    measureRooms(
      geometry
    );

  const previous =
    normalizeRegistry(
      input
    );


  if (
    measured.reason ||
    !measured.rooms.length
  ) {
    return {
      ...measured,

      rooms: [],

      registry:
        previous.map(
          entry => ({
            ...entry,
            active: false,
          })
        ),
    };
  }


  const usedIds =
    new Set();

  const allIds =
    new Set(
      previous.map(
        entry =>
          entry.id
      )
    );

  const activeEntries = [];

  const identifiedRooms = [];

  let nextNumber =
    nextRoomNumber(
      previous
    );


  for (
    const room of
    measured.rooms
  ) {

    const point = {
      x:
        room.label[0],

      z:
        room.label[1],
    };


    const candidates =
      previous
        .filter(
          entry =>
            !usedIds.has(
              entry.id
            ) &&
            pointInContour(
              room.contour,
              {
                x:
                  entry.anchor[0],

                z:
                  entry.anchor[1],
              }
            )
        )
        .sort(
          (a, b) =>
            Number(
              b.active
            ) -
              Number(
                a.active
              ) ||
            a.number -
              b.number
        );


    let identity =
      candidates[0];


    /*
     * Exact old contour may reappear after Undo.
     * Reuse the deterministic initial identity
     * before allocating a brand-new room number.
     */
    if (!identity) {
      const fingerprintId =
        generatedId(
          room
        );

      identity =
        previous.find(
          entry =>
            !usedIds.has(
              entry.id
            ) &&
            (
              entry.id ===
                fingerprintId ||
              entry.id.startsWith(
                fingerprintId +
                '-'
              )
            )
        );
    }


    if (!identity) {
      identity =
        newIdentity(
          room,
          nextNumber,
          allIds
        );

      nextNumber++;
    } else {
      usedIds.add(
        identity.id
      );
    }


    const updated = {
      ...identity,

      anchor: [
        point.x,
        point.z,
      ],

      active:
        true,
    };


    usedIds.add(
      updated.id
    );

    activeEntries.push(
      updated
    );


    identifiedRooms.push({
      ...room,

      id:
        updated.id,

      number:
        updated.number,

      name:
        updated.name,
      ...(updated.nameCustom!==undefined?{nameCustom:updated.nameCustom}:{}),
      ...(updated.openToSky ? { openToSky: true } : {}),
    });
  }


  const inactiveEntries =
    previous
      .filter(
        entry =>
          !usedIds.has(
            entry.id
          )
      )
      .map(
        entry => ({
          ...entry,
          active: false,
        })
      );


  const registry = [
    ...activeEntries,
    ...inactiveEntries,
  ].sort(
    (a, b) =>
      a.number -
      b.number
  );


  return {
    ...measured,

    rooms:
      identifiedRooms,

    registry,
  };
}


export function createRoomRegistry(
  geometry
) {
  return reconcileRoomRegistry(
    geometry,
    []
  ).registry;
}


export function restoreRoomRegistry(
  input,
  geometry
) {
  return reconcileRoomRegistry(
    geometry,
    input
  ).registry;
}


export function identifyRooms(
  geometry,
  registry
) {
  return reconcileRoomRegistry(
    geometry,
    registry
  );
}

// Names are metadata, never a new room/surface identity or a geometry edit.
export function renameRoom(geometry, registry, roomId, name) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 160) {
    throw new Error('Название помещения: от 1 до 160 символов.');
  }
  const current = identifyRooms(geometry, registry);
  if (!current.rooms.some(room => room.id === roomId)) {
    throw new Error('Помещение больше не существует. Выберите его на плане заново.');
  }
  const entries=registry.some(entry=>entry.id===roomId)?registry:current.registry;
  return entries.map(entry => entry.id === roomId ? {...entry, name: name.trim(),nameCustom:true} : entry);
}
