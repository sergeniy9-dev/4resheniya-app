export const FINISH_SURFACES = ['floor', 'wall', 'ceiling'];
import { calculateShowerTray, calculateTileLayout } from './tileSystem.js';
import {validateFloorJoints} from './floorDoorways.js';
import {validateShowerAssemblies} from './showerAssembly.js';

export const FINISH_MATERIALS = {
  concrete: { id: 'concrete', name: 'Бетон / основание', category: 'base' },
  screed: { id: 'screed', name: 'Цементная стяжка', category: 'base' },
  waterproofing: { id: 'waterproofing', name: 'Обмазочная гидроизоляция', category: 'waterproofing' },
  primer: { id: 'primer', name: 'Грунтовка', category: 'prep' },
  plaster: { id: 'plaster', name: 'Штукатурка', category: 'prep' },
  tile: { id: 'tile', name: 'Керамическая плитка', category: 'finish' },
  adhesive: { id: 'adhesive', name: 'Плиточный клей', category: 'install' },
  grout: { id: 'grout', name: 'Затирка', category: 'finish' },
  paint: { id: 'paint', name: 'Краска', category: 'finish' },
  laminate: { id: 'laminate', name: 'Ламинат', category: 'finish' },
  parquet: { id: 'parquet', name: 'Паркет / инженерная доска', category: 'finish' },
};

const layer = (id, materialId, thicknessMm, required = false) => ({ id, materialId, thicknessMm, required });

export function defaultFinishAssemblies() {
  return {
    dryFloor: [layer('floor-base', 'concrete', 0, true), layer('floor-screed', 'screed', 60), layer('floor-finish', 'laminate', 12, true)],
    wetFloor: [layer('floor-base', 'concrete', 0, true), layer('floor-screed', 'screed', 60, true), layer('floor-waterproofing', 'waterproofing', 2, true), layer('floor-tile', 'tile', 10, true), layer('floor-grout', 'grout', 2)],
    dryWall: [layer('wall-base', 'plaster', 10), layer('wall-primer', 'primer', 0.2), layer('wall-finish', 'paint', 0.2, true)],
    wetWall: [layer('wall-base', 'plaster', 10, true), layer('wall-primer', 'primer', 0.2), layer('wall-waterproofing', 'waterproofing', 2, true), layer('wall-adhesive', 'adhesive', 5, true), layer('wall-tile', 'tile', 10, true), layer('wall-grout', 'grout', 2)],
    ceiling: [layer('ceiling-base', 'concrete', 0, true), layer('ceiling-finish', 'paint', 0.2, true)],
  };
}

export function defaultWetZones() {
  return [];
}

export function validateFinishSystem(finishes) {
  if (!finishes || typeof finishes !== 'object') throw new Error('Некорректная модель отделки.');
  const assemblies = finishes.assemblies || defaultFinishAssemblies();
  for (const [id, layers] of Object.entries(assemblies)) {
    if (!Array.isArray(layers) || layers.length > 30) throw new Error(`Некорректный пирог отделки: ${id}.`);
    for (const item of layers) {
      if (!item || typeof item.id !== 'string' || !Object.hasOwn(FINISH_MATERIALS, item.materialId) || !Number.isFinite(item.thicknessMm) || item.thicknessMm < 0 || item.thicknessMm > 500 || typeof item.required !== 'boolean') throw new Error(`Некорректный слой отделки: ${id}.`);
    }
  }
  const wetZones = finishes.wetZones || [];
  if (!Array.isArray(wetZones) || wetZones.length > 200) throw new Error('Слишком много влажных зон.');
  for (const zone of wetZones) {
    if (!zone || typeof zone.id !== 'string' || typeof zone.name !== 'string' || !['room', 'floor', 'wall'].includes(zone.kind) || typeof zone.roomId !== 'string' || !['all', 'shower', 'bath', 'sink'].includes(zone.scope)) throw new Error('Некорректная влажная зона.');
  }
  const tileLayouts = finishes.tileLayouts || [];
  if (!Array.isArray(tileLayouts) || tileLayouts.length > 200) throw new Error('Слишком много раскладок плитки.');
  tileLayouts.forEach(layout=>{
    // The removed standalone form used to store calculated results, including a
    // miter45 object instead of the boolean input. Validate its inputs without
    // rewriting the archived result or assigning it to a physical surface.
    if(layout?.miter45&&typeof layout.miter45==='object'){
      const m=layout.miter45;
      if(typeof m.enabled!=='boolean'||!Number.isFinite(m.edges)||m.edges<0||!Number.isFinite(m.lengthMm)||m.lengthMm<0)throw Error('Некорректный архивный расчёт запила плитки.');
      calculateTileLayout({...layout,miter45:m.enabled,miterLengthMm:layout.miterLengthMm??m.lengthMm});
    }else calculateTileLayout(layout);
  });
  const showerZones = finishes.showerZones || [];
  if (!Array.isArray(showerZones) || showerZones.length > 50) throw new Error('Слишком много душевых зон.');
  // Older UI stored derived results. Restore their inputs without discarding IDs.
  const showerInputs = showerZones.map(zone => ({ ...zone,
    drainWidthMm: zone.drainWidthMm ?? zone.drain?.widthMm,
    drainDepthMm: zone.drainDepthMm ?? zone.drain?.depthMm,
    stepHeightMm: zone.stepHeightMm ?? zone.step?.heightMm,
  }));
  showerInputs.forEach(calculateShowerTray);
  return { assemblies, wetZones, tileLayouts: structuredClone(tileLayouts), showerZones: showerInputs, floorJoints:validateFloorJoints(finishes.floorJoints), showerAssemblies:validateShowerAssemblies(finishes.showerAssemblies) };
}

export function finishIssues(finishes, rooms = []) {
  const result = [];
  const wetZones = finishes?.wetZones || [];
  const assemblies = finishes?.assemblies || {};
  const waterproofing = layers => (layers || []).some(item => item.materialId === 'waterproofing');
  for (const zone of wetZones) {
    const room = rooms.find(item => item.id === zone.roomId);
    if (!room) result.push(`Влажная зона «${zone.name}» не связана с помещением.`);
    if ((zone.kind === 'room' || zone.kind === 'floor') && !waterproofing(assemblies.wetFloor)) result.push(`Влажная зона «${zone.name}» требует гидроизоляции пола.`);
    if (zone.kind === 'room' || zone.kind === 'wall') if (!waterproofing(assemblies.wetWall)) result.push(`Влажная зона «${zone.name}» требует гидроизоляции стен.`);
  }
  return result;
}
