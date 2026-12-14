import { createEquipment, editEquipment, equipmentPort } from './equipmentModel.js';
import { setFloorConstruction } from './floorConstruction.js';
import { createFloorPourBenchmark } from './floorPourBenchmark.js';
import { createServiceRoute, editServiceRoute } from './servicesModel.js';
import { showerSection } from './showerAssembly.js';
import { applyShowerDrain, previewShowerDrain } from './showerDrain.js';
import { showerFloorReference } from './showerPlacement.js';
import { floorSurfaces } from './surfaceCommands.js';

const SHOWER_ID = 'pour-bench-shower';
const DRAIN_ID = 'exhibit-guest-shower-drain';
const RISER_ID = 'exhibit-guest-shower-riser';
const CREATED_SOURCE = 'Учебный узел выставочной квартиры. Отметки, диаметры и уклоны заданы для моделирования.';

const exhibitionShower = project => project.finishes?.showerAssemblies?.find(item => item.id === SHOWER_ID);
const constructionAt = (project, surfaceId) => project.surfaceFinishes.find(item => item.surfaceId === surfaceId)?.construction;

export function addExhibitionBathroomDrain(project) {
  const shower = exhibitionShower(project);
  if (!shower || shower.routeId || project.routes.some(route => route.id === DRAIN_ID || route.sourceShowerId === SHOWER_ID) ||
      project.equipment.some(item => item.id === RISER_ID)) return project;

  const construction = constructionAt(project, shower.surfaceId);
  const screed = construction?.layers.find(layer => layer.role === 'screed');
  if (!screed || !Number.isFinite(construction.datum?.baseMm)) return project;

  // Same clean floor and entrance level. The exhibition recess is an authored
  // demo dimension that gives the sloping branch room above the modelled base.
  const extraDepthMm = 40;
  const layers = construction.layers.map(layer => {
    if (layer.id !== screed.id) return layer;
    const { dryMix, ...properties } = layer;
    return {...properties, thicknessMm: layer.thicknessMm + extraDepthMm,
      material: 'Черновой слой · гостевой санузел', source: CREATED_SOURCE};
  });
  let next = setFloorConstruction(project, shower.surfaceId, {
    ...construction,
    datum: { mode:'base-fixed', baseMm:construction.datum.baseMm - extraDepthMm, source:CREATED_SOURCE },
    layers,
    note: 'Учебное понижение основания под выпуск трапа. У входа чистый пол на общем уровне 0 мм.',
  });
  const draft = {
    ...shower,
    name:'Душевая · гостевой санузел',
    screedMm:shower.screedMm + extraDepthMm,
    drainDepthMm:45,
    routeId:DRAIN_ID,
    source:CREATED_SOURCE,
    wetNode:{
      material:'Обмазочная гидроизоляция · учебная',
      source:CREATED_SOURCE,
      bandProduct:'', cornerProduct:'', edges:[],
      heightMm:null, bandFloorMm:null, bandWallMm:null,
      drain:{
        product:'Линейный трап 700 × 40 мм · учебный',
        source:CREATED_SOURCE,
        sealProduct:'Манжета трапа · учебная',
        lengthMm:700, widthMm:40, flangeMm:15, minLapMm:15,
      },
    },
    drainEnvelope:{
      product:'Канализационная труба · учебная Ø50 мм',
      source:CREATED_SOURCE,
      outerDiameterMm:50, protectionMm:0, clearanceMm:2,
      roomLayerId:screed.id, showerLayerKey:'screedMm', prefix:null,
    },
  };
  const { referenceMm } = showerFloorReference(draft, next.surfaceFinishes);
  const outlet = showerSection(draft, referenceMm).outlet;
  const riserX = 17.82;
  const portX = riserX - .10;
  const portY = outlet[1] - (portX - outlet[0]) * .02;
  next = createEquipment(next, 'sewer-riser', [riserX, portY - .20, outlet[2]], RISER_ID);
  next = editEquipment(next, RISER_ID, {rotation:180, name:'Стояк · гостевой санузел'});
  const riserPort = equipmentPort(next.equipment.find(item => item.id === RISER_ID), 'branch');
  next = createServiceRoute(next, 'pipe-sewer', [outlet, riserPort.point], DRAIN_ID);
  next = editServiceRoute(next, DRAIN_ID, {
    name:'Трап душевой → стояк гостевого санузла',
    diameterMm:50,
    purpose:'wastewater',
    material:'Канализационная труба · учебная',
    installation:'В конструкции пола',
    source:'Выпуск линейного трапа душевой',
    destination:'Отвод учебного стояка',
    destinationPort:{equipmentId:RISER_ID, portId:riserPort.id},
  });
  return applyShowerDrain(next, previewShowerDrain(next, draft));
}

export function upgradeExhibitionBathroom(project) {
  const shower = exhibitionShower(project);
  if (!shower || shower.routeId) return project;
  const original = createFloorPourBenchmark();
  const originalShower = exhibitionShower(original);
  const contourAt = (item, surfaceId) => floorSurfaces(item).find(room => room.surfaceId === surfaceId)?.contour;
  const compatible = originalShower && [
    [shower,originalShower],
    [constructionAt(project,shower.surfaceId),constructionAt(original,originalShower.surfaceId)],
    [contourAt(project,shower.surfaceId),contourAt(original,originalShower.surfaceId)],
  ].every(([current,initial]) => JSON.stringify(current) === JSON.stringify(initial));
  if (!compatible) return project;
  try { return addExhibitionBathroomDrain(project); }
  catch { return project; }
}
