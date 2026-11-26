import { identifyRooms } from './roomIdentity.js';
import {roomFloorLevels,FLOOR_SCENE_ORIGIN_Y} from './floorElevation.js';

export const BASEBOARD_TYPES = {
  overlay: {
    label: 'Накладной',
    color: '#d6cec0',
  },

  flush: {
    label: 'Скрытый / заподлицо',
    color: '#b8aaa0',
  },

  shadow: {
    label: 'Теневой',
    color: '#706861',
  },

  'recessed-aluminum': {
    label: 'Алюминиевый recessed-профиль',
    color: '#a6adb1',
  },

  cable: {
    label: 'С кабель-каналом',
    color: '#9da3a5',
  },

  led: {
    label: 'С LED-подсветкой',
    color: '#c8b176',
  },

  flexible: {
    label: 'Гибкий',
    color: '#b9afa3',
  },

  tile: {
    label: 'Плиточный',
    color: '#b8b4aa',
  },

  stone: {
    label: 'Каменный',
    color: '#918a80',
  },
};

export const BASEBOARD_PRESETS = {
  'mdf-overlay': { label: 'МДФ · накладной', type: 'overlay', material: 'МДФ окрашенный', installation: 'Клей / клипсы по готовой стене', profile: { heightMm: 80, thicknessMm: 16, recessMm: 0, shadowGapMm: 0 }, features: { led: false, cableChannel: false, inspectable: false }, stockLengthMm: 2400 },
  'polymer-waterproof': { label: 'Полимер · влагостойкий', type: 'overlay', material: 'Дюрополимер / полимер высокой плотности', installation: 'Клей по готовой стене', profile: { heightMm: 80, thicknessMm: 13, recessMm: 0, shadowGapMm: 0 }, features: { led: false, cableChannel: false, inspectable: false }, stockLengthMm: 2000 },
  'aluminum-flush': { label: 'Алюминий · скрытый', type: 'recessed-aluminum', material: 'Анодированный алюминий', installation: 'Закладной профиль до штукатурки и финиша стены', profile: { heightMm: 60, thicknessMm: 12, recessMm: 12, shadowGapMm: 0 }, features: { led: false, cableChannel: false, inspectable: true }, stockLengthMm: 2000 },
  'shadow-gap': { label: 'Теневой шов', type: 'shadow', material: 'Алюминиевый теневой профиль', installation: 'Закладной профиль до финиша стены', profile: { heightMm: 40, thicknessMm: 12, recessMm: 12, shadowGapMm: 15 }, features: { led: false, cableChannel: false, inspectable: true }, stockLengthMm: 2000 },
  'led-aluminum': { label: 'Алюминий · LED', type: 'led', material: 'Алюминиевый профиль с рассеивателем', installation: 'Крепление профиля, LED-лента и доступный блок питания', profile: { heightMm: 80, thicknessMm: 15, recessMm: 0, shadowGapMm: 8 }, features: { led: true, cableChannel: true, inspectable: true }, stockLengthMm: 2000 },
  'tile-cut': { label: 'Плиточный', type: 'tile', material: 'Полоса из плитки покрытия стены/пола', installation: 'Клей, затирка и герметизация примыканий', profile: { heightMm: 100, thicknessMm: 10, recessMm: 0, shadowGapMm: 0 }, features: { led: false, cableChannel: false, inspectable: false }, stockLengthMm: 600 },
};

const safeId = value =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 120 &&
  !['__proto__', 'constructor', 'prototype'].includes(value);

const text = (value, max = 160) =>
  typeof value === 'string' &&
  value.length <= max;

const finite = (value, min, max) =>
  Number.isFinite(value) &&
  value >= min &&
  value <= max;

function profileValid(profile) {
  return (
    profile &&
    typeof profile === 'object' &&
    finite(
      profile.heightMm,
      10,
      500
    ) &&
    finite(
      profile.thicknessMm,
      1,
      100
    ) &&
    finite(
      profile.recessMm,
      0,
      100
    ) &&
    finite(
      profile.shadowGapMm,
      0,
      100
    )
  );
}

function featuresValid(features) {
  return (
    features &&
    typeof features === 'object' &&
    typeof features.led ===
      'boolean' &&
    typeof features.cableChannel ===
      'boolean' &&
    typeof features.inspectable ===
      'boolean'
  );
}

export function validateBaseboards(
  input,
  project
) {
  if (
    !Array.isArray(input) ||
    input.length > 500
  ) {
    throw new Error(
      'Допускается не более 500 систем плинтуса.'
    );
  }

  const rooms =
    identifyRooms(
      project.geometry,
      project.roomRegistry || []
    ).rooms;

  const roomIds =
    new Set(
      rooms.map(
        room => room.id
      )
    );

  const ids =
    new Set();

  return input.map(
    item => {
      if (
        !item ||
        typeof item !== 'object' ||
        !safeId(item.id) ||
        ids.has(item.id) ||
        !safeId(item.roomId) ||
        !roomIds.has(item.roomId) ||
        !Object.hasOwn(
          BASEBOARD_TYPES,
          item.type
        ) ||
        !text(item.name) ||
        !text(item.material) ||
        !text(item.installation) ||
        !profileValid(item.profile) ||
        !featuresValid(item.features)
      ) {
        throw new Error(
          'Некорректная система плинтуса.'
        );
      }

      ids.add(item.id);

      return {
        id:
          item.id,

        roomId:
          item.roomId,

        name:
          item.name,

        type:
          item.type,

        material:
          item.material,

        installation:
          item.installation,

        profile: {
          heightMm:
            item.profile.heightMm,

          thicknessMm:
            item.profile.thicknessMm,

          recessMm:
            item.profile.recessMm,

          shadowGapMm:
            item.profile.shadowGapMm,
        },

        features: {
          led:
            item.features.led,

          cableChannel:
            item.features.cableChannel,

          inspectable:
            item.features.inspectable,
        },

        stockLengthMm: finite(item.stockLengthMm ?? 2000, 100, 6000) ? (item.stockLengthMm ?? 2000) : 2000,
        wastePercent: finite(item.wastePercent ?? 8, 0, 50) ? (item.wastePercent ?? 8) : 8,
        led: {
          powerWPerM: finite(item.led?.powerWPerM ?? 0, 0, 50) ? (item.led?.powerWPerM ?? 0) : 0,
          colorTemperatureK: finite(item.led?.colorTemperatureK ?? 3000, 1800, 6500) ? (item.led?.colorTemperatureK ?? 3000) : 3000,
          driverLocation: text(item.led?.driverLocation || '') ? (item.led?.driverLocation || '') : '',
        },
      };
    }
  );
}

function distanceToLine(
  point,
  wall
) {
  const dx =
    wall.x2 -
    wall.x1;

  const dz =
    wall.z2 -
    wall.z1;

  const length =
    Math.hypot(
      dx,
      dz
    );

  if (length <= 1e-9) {
    return Infinity;
  }

  return Math.abs(
    (
      point.x -
      wall.x1
    ) *
      dz -
    (
      point.z -
      wall.z1
    ) *
      dx
  ) /
    length;
}

function matchingWall(
  a,
  b,
  walls
) {
  const ex =
    b.x -
    a.x;

  const ez =
    b.z -
    a.z;

  const edgeLength =
    Math.hypot(
      ex,
      ez
    );

  if (edgeLength <= 1e-9) {
    return null;
  }

  const middle = {
    x:
      (a.x + b.x) / 2,

    z:
      (a.z + b.z) / 2,
  };

  return walls
    .map(
      wall => {
        const wx =
          wall.x2 -
          wall.x1;

        const wz =
          wall.z2 -
          wall.z1;

        const wallLength =
          Math.hypot(
            wx,
            wz
          );

        const cross =
          wallLength > 1e-9
            ? Math.abs(
                ex * wz -
                ez * wx
              ) /
              (
                edgeLength *
                wallLength
              )
            : Infinity;

        return {
          wall,
          cross,
          distance:
            distanceToLine(
              middle,
              wall
            ),
        };
      }
    )
    .filter(
      item =>
        item.cross < 0.025 &&
        item.distance <=
          item.wall.thickness /
            2 +
          0.035
    )
    .sort(
      (a, b) =>
        a.distance -
        b.distance
    )[0]
    ?.wall || null;
}

function subtractCuts(
  cuts
) {
  const normalized =
    cuts
      .map(
        ([a, b]) => [
          Math.max(
            0,
            Math.min(
              1,
              Math.min(a, b)
            )
          ),

          Math.max(
            0,
            Math.min(
              1,
              Math.max(a, b)
            )
          ),
        ]
      )
      .filter(
        ([a, b]) =>
          b - a >
          1e-7
      )
      .sort(
        (a, b) =>
          a[0] -
          b[0]
      );

  const merged = [];

  for (const cut of normalized) {
    const last =
      merged.at(-1);

    if (
      last &&
      cut[0] <=
        last[1] +
          1e-7
    ) {
      last[1] =
        Math.max(
          last[1],
          cut[1]
        );
    } else {
      merged.push(
        [...cut]
      );
    }
  }

  const result = [];
  let cursor = 0;

  for (const [start, end] of merged) {
    if (
      start -
        cursor >
      1e-7
    ) {
      result.push([
        cursor,
        start,
      ]);
    }

    cursor =
      Math.max(
        cursor,
        end
      );
  }

  if (
    1 -
      cursor >
    1e-7
  ) {
    result.push([
      cursor,
      1,
    ]);
  }

  return result;
}

export function baseboardLevels(project,item) {
  const bottomM=roomFloorLevels(item.roomId,project.surfaceFinishes).finishedMm/1000;
  return {bottomM,topM:bottomM+item.profile.heightMm/1000,sceneBottomM:bottomM+FLOOR_SCENE_ORIGIN_Y};
}
export function baseboardSegments(project,item) {
  const room=identifyRooms(project.geometry,project.roomRegistry||[]).rooms.find(r=>r.id===item.roomId);
  if(!room)return [];
  const signedArea=room.contour.reduce((sum,a,i)=>{const b=room.contour[(i+1)%room.contour.length];return sum+a.x*b.z-b.x*a.z;},0)/2;
  return room.contour.flatMap((a,index)=>{
    const b=room.contour[(index+1)%room.contour.length],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    if(length<1e-7)return [];
    const ux=dx/length,uz=dz/length,inward=signedArea>=0?[-uz,ux]:[uz,-ux];
    const projectPoint=p=>((p[0]-a.x)*ux+(p[1]-a.z)*uz)/length;
    // A simplified room edge may span several collinear wall objects.
    // Match the actual inner face and finite extent, not an infinite nearest axis.
    const walls=project.geometry.walls.filter(w=>{
      const wx=w.x2-w.x1,wz=w.z2-w.z1,wl=Math.hypot(wx,wz);
      if(wl<1e-7||Math.abs(ux*wz-uz*wx)/wl>1e-7)return false;
      const distance=Math.abs((a.x-w.x1)*wz-(a.z-w.z1)*wx)/wl;
      if(Math.abs(distance-w.thickness/2)>1e-5)return false;
      const p=projectPoint([w.x1,w.z1]),q=projectPoint([w.x2,w.z2]);
      return Math.min(1,Math.max(p,q))-Math.max(0,Math.min(p,q))>1e-7;
    });
    const cuts=(project.geometry.openings||[]).flatMap(o=>{
      const wall=walls.find(w=>w.id===o.wallId);if(!wall)return [];
      const levels=baseboardLevels(project,item),sill=o.sillHeight??0;
      if(sill>=levels.topM-1e-7 || sill+o.height<=levels.bottomM+1e-7)return [];
      const wx=wall.x2-wall.x1,wz=wall.z2-wall.z1,wl=Math.hypot(wx,wz);
      const at=s=>[wall.x1+wx/wl*s,wall.z1+wz/wl*s];
      return [[projectPoint(at(o.position)),projectPoint(at(o.position+o.width))]];
    });
    return subtractCuts(cuts).map(([from,to])=>{
      const middle=(from+to)/2;
      const wall=walls.find(w=>{const p=projectPoint([w.x1,w.z1]),q=projectPoint([w.x2,w.z2]);return middle>=Math.min(p,q)-1e-7&&middle<=Math.max(p,q)+1e-7;});
      return {start:[a.x+dx*from,a.z+dz*from],end:[a.x+dx*to,a.z+dz*to],wallId:wall?.id||null,inward};
    });
  });
}

export function baseboardLength(
  project,
  item
) {
  return baseboardSegments(
    project,
    item
  ).reduce(
    (
      total,
      segment
    ) =>
      total +
      Math.hypot(
        segment.end[0] -
          segment.start[0],

        segment.end[1] -
          segment.start[1]
      ),
    0
  );
}

export function baseboardQuantities(project, item) {
  const lengthM = baseboardLength(project, item);
  const orderedM = lengthM * (1 + (item.wastePercent ?? 8) / 100);
  const stockLengthM = (item.stockLengthMm || 2000) / 1000;
  const segments = baseboardSegments(project, item);
  return {
    lengthM,
    orderedM,
    pieces: Math.ceil(orderedM / stockLengthM),
    joints: Math.max(0, Math.ceil(orderedM / stockLengthM) - 1),
    endings: segments.length * 2,
    ledPowerW: item.features.led ? lengthM * (item.led?.powerWPerM || 0) : 0,
  };
}

export function baseboardElectricalPort(project, item) {
  if (!item?.features?.led) return null;
  const segment = baseboardSegments(project, item)[0];
  if (!segment) return null;
  const offset = Math.max(.02, (item.profile?.thicknessMm || 10) / 2000 + .012);
  return {
    id: `baseboard-port:${item.id}`,
    type: 'socket',
    name: `${item.name} · питание LED`,
    point: [
      segment.start[0] + (segment.inward?.[0] || 0) * offset,
      baseboardLevels(project,item).bottomM + Math.max(.08, (item.profile?.heightMm || 80) / 1000),
      segment.start[1] + (segment.inward?.[1] || 0) * offset,
    ],
    rotation: 0,
    baseboardId: item.id,
    virtualBaseboardPort: true,
    load: { ratedPowerW: baseboardQuantities(project, item).ledPowerW, demandFactor: 1 },
  };
}

export function setRoomBaseboard(project, roomId, presetId, patch = {}) {
  const preset = BASEBOARD_PRESETS[presetId] || BASEBOARD_PRESETS['mdf-overlay'];
  const current = (project.baseboards || []).find(item => item.roomId === roomId);
  const item = {
    ...preset,
    ...current,
    ...patch,
    profile: { ...preset.profile, ...current?.profile, ...patch.profile },
    features: { ...preset.features, ...current?.features, ...patch.features },
    led: { powerWPerM: 0, colorTemperatureK: 3000, driverLocation: '', ...current?.led, ...patch.led },
    id: current?.id || `baseboard:${roomId}`,
    roomId,
    name: patch.name || current?.name || `Плинтус помещения`,
    type: patch.type || current?.type || preset.type,
    material: patch.material || current?.material || preset.material,
    installation: patch.installation || current?.installation || preset.installation,
  };
  return validateBaseboards([...(project.baseboards || []).filter(candidate => candidate.roomId !== roomId), item], project);
}

export function removeRoomBaseboard(project, roomId) {
  return validateBaseboards((project.baseboards || []).filter(item => item.roomId !== roomId), project);
}
