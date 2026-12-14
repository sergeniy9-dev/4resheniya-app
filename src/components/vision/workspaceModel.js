import { validateUnderlay } from './underlayModel.js';
import {validateClimate} from './climateModel.js';
import {validateRoomFloorElevations} from './floorElevation.js';
import {validRoutePoint} from './engineeringDatum.js';
import { repairBenchmarkPlacement } from './benchmarkPlacementRepair.js';
import {
  floorSurfaces,
  validateSurfaceFinishes,
} from './surfaceCommands.js';
import {
  migrateLegacyFloorHeating,
  stripLegacyFloorHeatingFromSurfaceFinishes,
  validateFloorHeatingZones,
} from './floorHeating.js';
import { defaultFinishAssemblies, defaultWetZones, validateFinishSystem } from './finishSystem.js';
import {validateWallTexture} from './wallMaterialLibrary.js';
import { validateCeilings } from './ceilingSystem.js';
import { validateHydraulicSettings } from './hydraulicProject.js';
import { connectionIssues, validateElectricalProject, validateDevices, validateUserRoute } from './electricalModel.js';
import {
  migrateLegacyElectricalCircuits,
  validateElectricalCircuits,
  validateFloorHeatingElectricalLinks,
} from './electricalCircuitModel.js';
import { isServiceRoute, serviceIssues, validateServiceRoute } from './servicesModel.js';
import {validateShowerSource} from './showerDrainLink.js';
import {validateRoutePurpose} from './engineeringSystems.js';
import { validateEquipment } from './equipmentModel.js';
import { validateBaseboards } from './baseboardModel.js';
import { validateWaterProtection } from './waterProtectionModel.js';
import { checkedGeometry, geometryFromPlan } from './planGeometry.js';
import { createRoomRegistry, restoreRoomRegistry } from './roomIdentity.js';
import { floorPlans } from '../../data/floorPlans.js';
import { engineeringDemo } from '../../data/engineeringDemo.js';
import {
  VISION_BENCHMARK_86_ID,
  createVisionBenchmark86,
  createBenchmarkLegacyDevices,
} from './visionBenchmark86.js';

export const STORAGE_KEY = '4solutions.vision.workspace.v1';
export const WORKSPACE_VERSION = 11;
export const MAX_PROJECTS = 20;
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
export const SYSTEMS = [
  { id: 'electric', name: 'Электрика', color: '#e2b461', kinds: ['cable', 'conduit'] },
  { id: 'cws', name: 'Холодная вода', color: '#69b5ea', kinds: ['pipe-cws'] },
  { id: 'hws', name: 'Горячая вода', color: '#ed8275', kinds: ['pipe-hws'] },
  { id: 'vent', name: 'Вентиляция', color: '#9dbbb2', kinds: ['vent'] },
  { id: 'heating', name: 'Отопление', color: '#d99564', kinds: ['pipe-heating'] },
  { id: 'sewer', name: 'Канализация', color: '#b19bca', kinds: ['pipe-sewer'] },
  { id: 'data', name: 'СКС', color: '#8ebc79', kinds: ['cable-data'] },
];

export const systemFor = route => SYSTEMS.find(system => system.kinds.includes(route.kind));
export const routeLength = route => route.points.slice(1).reduce((length, point, index) =>
  length + Math.hypot(...point.map((value, axis) => value - route.points[index][axis])), 0);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max = 160) => typeof value === 'string' && value.length <= max;
const finite = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const safeId = value => typeof value === 'string' && value.length > 0 && value.length <= 120 && !['__proto__', 'constructor', 'prototype'].includes(value);
const routeFields = ['name', 'material', 'installation', 'protection', 'source', 'destination'];
const routeHiddenFields = ['covering', 'hiddenWorkStatus', 'hiddenWorkAct'];

function withVisionBenchmark86(projects, { addMissing = false } = {}) {
  const result = {
    ...projects,
  };

  if (
    addMissing && !Object.hasOwn(
      result,
      VISION_BENCHMARK_86_ID
    ) &&
    Object.keys(result).length <
      MAX_PROJECTS
  ) {
    result[
      VISION_BENCHMARK_86_ID
    ] =
      createVisionBenchmark86();
  } else if (Object.hasOwn(result, VISION_BENCHMARK_86_ID)) {
    const current = result[VISION_BENCHMARK_86_ID];
    const latest = createVisionBenchmark86();
    if (current?.name === latest.name) {
      const mergeById = (base = [], saved = []) => {
        const savedById = new Map(saved.map(item => [item.id, item]));
        const merged = base.map(item => ({ ...item, ...(savedById.get(item.id) || {}) }));
        const baseIds = new Set(base.map(item => item.id));
        return [...merged, ...saved.filter(item => !baseIds.has(item.id))];
      };
      const mergeSurfaces = (base = [], saved = []) => {
        const savedById = new Map(saved.map(item => [item.surfaceId, item]));
        const merged = base.map(item => ({ ...item, ...(savedById.get(item.surfaceId) || {}) }));
        const baseIds = new Set(base.map(item => item.surfaceId));
        return [...merged, ...saved.filter(item => !baseIds.has(item.surfaceId))];
      };
      const retiredDeviceIds = new Set(['b86-junction-bedroom', 'b86-junction-living', 'b86-junction-wet']);
      const retiredRouteIds = new Set([
        'b86-el-living-socket-1', 'b86-el-master-socket', 'b86-el-panel-lighting',
        'b86-el-living-switch', 'b86-el-master-switch', 'b86-el-bedroom-switch',
        'b86-el-panel-wet-lighting', 'b86-el-bath-switch',
      ]);
      const currentRoutes = new Map((current.routes || []).filter(item => !retiredRouteIds.has(item.id)).map(item => [item.id, item]));
      const mergedRoutes = latest.routes.map(item => {
        const saved = currentRoutes.get(item.id);
        return saved ? {
          ...item,
          ...saved,
          name: saved.name ?? item.name,
          material: saved.material ?? item.material,
          installation: saved.installation ?? item.installation,
          protection: saved.protection ?? item.protection,
          cableSpec: saved.cableSpec ?? item.cableSpec,
        } : item;
      });
      const latestRouteIds = new Set(latest.routes.map(item => item.id));
      mergedRoutes.push(...(current.routes || []).filter(item =>
        !retiredRouteIds.has(item.id) &&
        !latestRouteIds.has(item.id) &&
        !retiredDeviceIds.has(item.sourceId) &&
        !retiredDeviceIds.has(item.destinationId)));
      const currentCircuits = new Map((current.electricalCircuits || []).map(item => [item.id, item]));
      const mergedCircuits = latest.electricalCircuits.map(item => ({
        ...item,
        ...(currentCircuits.get(item.id) || {}),
        panelId: item.panelId,
        rootRouteId: item.rootRouteId,
      }));
      result[VISION_BENCHMARK_86_ID] = {
        ...latest,
        ...current,
        devices: mergeById(latest.devices, current.devices?.filter(item => !retiredDeviceIds.has(item.id)).map(item => {
          const original = createBenchmarkLegacyDevices().find(candidate => candidate.id === item.id);
          const updated = latest.devices.find(candidate => candidate.id === item.id);
          return original && updated && item.rotation === original.rotation && item.point.every((v, axis) => Math.abs(v-original.point[axis]) < 1e-6)
            ? { ...item, point: updated.point, rotation: updated.rotation } : item;
        })),
        routes: mergedRoutes,
        surfaceFinishes: mergeSurfaces(latest.surfaceFinishes, current.surfaceFinishes),
        floorHeatingZones: current.floorHeatingZones?.length ? current.floorHeatingZones : latest.floorHeatingZones,
        electricalCircuits: mergedCircuits,
        equipment: mergeById(latest.equipment, current.equipment),
        baseboards: mergeById(latest.baseboards, current.baseboards),
        roomRegistry: latest.roomRegistry,
        finishes: {
          ...latest.finishes,
          ...(current.finishes || {}),
          tileLayouts: current.finishes?.tileLayouts?.map((layout, index) => ({
            ...latest.finishes.tileLayouts?.[index],
            ...layout,
            originX: Number.isFinite(layout.originX) ? layout.originX : latest.finishes.tileLayouts?.[index]?.originX,
            originZ: Number.isFinite(layout.originZ) ? layout.originZ : latest.finishes.tileLayouts?.[index]?.originZ,
          })) || latest.finishes.tileLayouts,
          wetZones: current.finishes?.wetZones?.length ? current.finishes.wetZones : latest.finishes.wetZones,
        },
      };
    }
  }

  return result;
}

export function createWorkspace() {
  const projects =
    withVisionBenchmark86(
      Object.fromEntries(
        floorPlans.map(
          plan => [
            plan.id,
            {
              name:
                plan.name.replace(
                  'м2',
                  'м²'
                ),

              geometry:
                geometryFromPlan(
                  plan
                ),

              devices: [],
              ceilings: [],
              floorHeatingZones: [],
              electricalCircuits: [],
              equipment: [],
              baseboards: [],

              routes:
                (
                  engineeringDemo[
                    plan.id
                  ] ||
                  []
                ).map(
                  (
                    route,
                    index
                  ) => ({
                    ...route,

                    points:
                      route.points.map(
                        point =>
                          [...point]
                      ),

                    name:
                      systemFor(route)
                        .name +
                      ' · ' +
                      String(
                        index + 1
                      ).padStart(
                        2,
                        '0'
                      ),

                    material: '',
                    installation: '',
                    protection: '',
                    source: '',
                    destination: '',
                  })
                ),
            },
          ]
        )
      ), { addMissing: true }
    );

  return {
    version:
      WORKSPACE_VERSION,

    activePlanId:
      Object.hasOwn(
        projects,
        VISION_BENCHMARK_86_ID
      )
        ? VISION_BENCHMARK_86_ID
        : floorPlans[0].id,

    projects,
  };
}

function restoreFinishes(input) {
  if (!object(input) || !object(input.rates)) throw new Error('Некорректные данные отделки.');
  const result = {};
  for (const key of ['floor', 'wall', 'ceiling']) {
    const layer = input[key];
    if (!object(layer) || !text(layer.material) || !finite(layer.thicknessMm, 0, 300) ||
      typeof layer.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(layer.color)) throw new Error('Проверьте материал, толщину и цвет отделки.');
    result[key] = { material: layer.material, thicknessMm: layer.thicknessMm, color: layer.color };
  }
  result.rates = {};
  for (const key of ['floor', 'wall', 'ceiling', ...SYSTEMS.map(system => system.id)]) {
    if (!finite(input.rates[key], 0, 1000000)) throw new Error('Некорректный условный вес работ.');
    result.rates[key] = input.rates[key];
  }
  const system = validateFinishSystem({
    assemblies: input.assemblies || defaultFinishAssemblies(),
    wetZones: input.wetZones || defaultWetZones(),
    tileLayouts: input.tileLayouts || [],
    showerZones: input.showerZones || [],
    floorJoints: input.floorJoints || [],
    showerAssemblies: input.showerAssemblies || [],
  });
  result.assemblies = system.assemblies;
  result.wetZones = system.wetZones;
  result.tileLayouts = system.tileLayouts;
  result.showerZones = system.showerZones;
  result.floorJoints = system.floorJoints;
  result.showerAssemblies = system.showerAssemblies;
  const assignments = input.wallAssignments || [];
  if (!Array.isArray(assignments) || assignments.length > 2000) throw new Error('Некорректный список отделки стен.');
  result.wallAssignments = assignments.map(item => {
    validateWallTexture(item?.texture);
    validateWallTexture(item?.splitFinish?.texture);
    if(item?.boxWork!==undefined) validateBoxWork(item.boxWork);
    if(item?.preparation!==undefined) validatePreparation(item.preparation);
    if(item?.fullHeight!==undefined && typeof item.fullHeight!=='boolean')throw Error('Проверьте режим полной высоты отделки.');
    // Local height can exceed 6 m when the finished floor is below project zero
    // (floor datum is bounded at -10 m). This is a model bound, not a standard.
    if (!object(item) || typeof item.wallId !== 'string' || !/^#[0-9a-f]{6}$/i.test(item.color) || !finite(item.heightM, .1, 16)) throw new Error('Некорректная отделка стены.');
    return structuredClone(item);
  });
  return result;
}
function restoreReview(input) {
  if (!Array.isArray(input) || input.length > 200) throw new Error('Допускается не более 200 пунктов проверки.');
  const ids = new Set();
  return input.map(item => {
    if (!object(item) || !safeId(item.id) || ids.has(item.id) || !text(item.title) || !['todo', 'done'].includes(item.status) || !text(item.note, 2000)) throw new Error('Некорректный пункт проверки работ.');
    ids.add(item.id);
    return { id: item.id, title: item.title, status: item.status, note: item.note };
  });
}

// Old workspaces keep their geometry and saved route deletions; new projects are independent.
export function restoreWorkspace(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_IMPORT_BYTES) throw new Error('Размер JSON превышает 20 МБ.');
  const stored = JSON.parse(raw);
  if (!object(stored) || ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, WORKSPACE_VERSION].includes(stored.version) || !object(stored.projects)) throw new Error('Неподдерживаемый формат проекта.');
  const entries = Object.entries(stored.projects);
  if (entries.length < 1 || entries.length > MAX_PROJECTS || entries.some(([id]) => !safeId(id))) throw new Error('В библиотеке должно быть от 1 до 20 проектов с безопасными идентификаторами.');
  if (stored.version < 4 && (entries.length !== floorPlans.length || floorPlans.some(plan => !Object.hasOwn(stored.projects, plan.id)))) throw new Error('Неполная библиотека старой версии.');
  const templates = createWorkspace().projects;
  const allTemplates = Object.values(templates).flatMap(project => project.routes);
  const projects = Object.fromEntries(entries.map(([id, saved]) => {
    const plan = floorPlans.find(item => item.id === id);
    if (!object(saved) || !text(saved.name) || !Array.isArray(saved.routes) || saved.routes.length > 500) throw new Error('Некорректные данные проекта.');
    if (stored.version >= 2 && !saved.geometry) throw new Error('Отсутствует планировка проекта.');
    // Preserve legacy world-space conflicts for explicit repair, not destructive migration.
    const geometry = saved.geometry ? checkedGeometry(saved.geometry,{allowExistingWorldOpeningConflicts:true}) : geometryFromPlan(plan);
    const project = {
      name: saved.name,
      geometry,
      devices: validateDevices(
        stored.version >= 3
          ? saved.devices
          : [],
        geometry.height
      ),
      routes: [],
      ceilings: [],
      floorHeatingZones: [],
      electricalCircuits: [],
      equipment: [],
      baseboards: [],
      waterProtection: null,
    };
    if (saved.inspectionInventory !== undefined) {
      if (!object(saved.inspectionInventory) || !['table','inventory','hand'].includes(saved.inspectionInventory.noiseMeter)) throw new Error('Некорректный инвентарь тура.');
      project.inspectionInventory = {noiseMeter:saved.inspectionInventory.noiseMeter==='hand'?'inventory':saved.inspectionInventory.noiseMeter};
    }
    project.roomRegistry = saved.roomRegistry === undefined
      ? createRoomRegistry(geometry)
      : restoreRoomRegistry(saved.roomRegistry, geometry);
    if (saved.underlay !== undefined) project.underlay = validateUnderlay(saved.underlay);

    project.equipment = validateEquipment(
      saved.equipment || [],
      project
    );

    project.baseboards = validateBaseboards(
      saved.baseboards || [],
      project
    );
    project.waterProtection = validateWaterProtection(saved.waterProtection ?? null, project);

    const legacyFloorHeating =
      migrateLegacyFloorHeating(
        saved.surfaceFinishes ||
          []
      );

    project.floorHeatingZones =
      validateFloorHeatingZones(
        saved.floorHeatingZones ===
          undefined
          ? legacyFloorHeating
          : saved.floorHeatingZones
      );

    const knownFloorSurfaces =
      new Set(
        floorSurfaces(
          project
        ).map(
          room =>
            room.surfaceId
        )
      );

    if (
      project.floorHeatingZones.some(
        zone =>
          !knownFloorSurfaces.has(
            zone.surfaceId
          )
      )
    ) {
      throw new Error(
        'Зона тёплого пола ссылается на отсутствующее помещение.'
      );
    }

    const ids = new Set();
    project.routes = saved.routes.map(input => {
      if (!object(input) || !safeId(input.id) || ids.has(input.id)) throw new Error('Идентификаторы трасс должны быть уникальны.');
      ids.add(input.id);
      if (!Array.isArray(input.points) || input.points.length < 2 || input.points.length > 200 ||
        !input.points.every(point => validRoutePoint(point, geometry.height))) throw new Error('Некорректные точки трассы.');
      if (!routeFields.every(field => text(input[field]))) throw new Error('Некорректные свойства трассы.');
      if (!routeHiddenFields.every(field => input[field] === undefined || text(input[field]))) throw new Error('Некорректный паспорт скрытой трассы.');
      if (input.mountingDepthMm !== undefined && !finite(input.mountingDepthMm, 0, 2000)) throw new Error('Некорректная глубина прокладки.');
      let route;
      if (stored.version >= 3 && input.origin === 'user') {
        route = { id: input.id, origin: 'user', kind: input.kind, sourceId: input.sourceId,
          destinationId: input.destinationId, routingHeight: input.routingHeight, points: input.points,
          ...(input.cableSpec !== undefined ? { cableSpec: input.cableSpec } : {}) };
        if (input.patchDisconnected !== undefined) route.patchDisconnected = input.patchDisconnected;
        if (input.routeMode!==undefined) {
          if (!['auto','manual'].includes(input.routeMode)) throw Error('Некорректный режим прокладки линии.');
          route.routeMode=input.routeMode;
        }
        if (input.diameterMm!==undefined) {
          if (!finite(input.diameterMm,.01,2000)) throw Error('Некорректный наружный диаметр линии.');
          route.diameterMm=input.diameterMm;
        }
        validateUserRoute(route, project.devices, geometry.height);
        if (stored.version < 4 && templates[id].routes.some(item => item.id === input.id)) throw new Error('Идентификатор собственной линии совпадает со стартовой.');
      } else if (stored.version >= 4 && input.origin === 'service') {
        validateServiceRoute({...input,hiddenWorkStatus:input.hiddenWorkStatus===''?undefined:input.hiddenWorkStatus}, geometry.height);
        route = { id: input.id, origin: 'service', kind: input.kind, points: input.points, diameterMm: input.diameterMm };
      } else {
        if (input.origin !== undefined) throw new Error('Неизвестное происхождение трассы.');
        const candidates = stored.version < 4 ? templates[id].routes : allTemplates;
        const template = candidates.find(item => item.id === input.id && item.kind === input.kind);
        if (!template) throw new Error('Неизвестная стартовая трасса.');
        route = { ...template, points: input.points };
        if (input.diameterMm !== undefined) {
          if (!isServiceRoute(input) || !finite(input.diameterMm, 5, 500)) throw new Error('Некорректный диаметр стартовой трассы.');
          route.diameterMm = input.diameterMm;
        }
      }
      for (const field of routeFields) route[field] = input[field];
      validateRoutePurpose(input);
      validateShowerSource(input);
      if(input.sourceShowerId!==undefined)route.sourceShowerId=input.sourceShowerId;
      if(input.purpose!==undefined)route.purpose=input.purpose;
      if (input.installationSections !== undefined) route.installationSections = validateInstallationSections(input.installationSections);
      for (const field of ['sourcePort','destinationPort']) {
        const ref=input[field];
        if(ref != null && (!object(ref) || !safeId(ref.equipmentId) || !safeId(ref.portId))) throw new Error('Некорректная ссылка на порт трассы.');
        if(ref !== undefined) route[field]=ref===null ? null : {equipmentId:ref.equipmentId,portId:ref.portId};
      }
      for (const field of routeHiddenFields) route[field] = input[field] ?? route[field] ?? '';
      // Legacy restores wrote an empty status. Unknown is not an accepted act.
      if(input.hiddenWorkStatus===''||input.hiddenWorkStatus===undefined)delete route.hiddenWorkStatus;
      route.mountingDepthMm = input.mountingDepthMm ?? route.mountingDepthMm ?? 0;
      if (route.origin === 'user') {
        route.source = project.devices.find(device => device.id === route.sourceId).name;
        route.destination = project.devices.find(device => device.id === route.destinationId).name;
      }
      return route;
    });
    project.ceilings = stored.version >= 5
      ? validateCeilings(saved.ceilings)
      : [];

    validateElectricalProject(project);

    project.electricalCircuits =
      validateElectricalCircuits(
        saved.electricalCircuits === undefined
          ? migrateLegacyElectricalCircuits(project)
          : saved.electricalCircuits,
        project
      );

    validateFloorHeatingElectricalLinks(
      project
    );
    if (stored.version < 3 && project.routes.length !== templates[id].routes.length) throw new Error('Неполный набор трасс старой версии.');
    if (saved.finishes !== undefined) project.finishes = restoreFinishes(saved.finishes);
    if (saved.surfaceFinishes !== undefined) {
      project.surfaceFinishes =
        validateSurfaceFinishes(
          stripLegacyFloorHeatingFromSurfaceFinishes(
            saved.surfaceFinishes
          )
        );
      validateRoomFloorElevations(project.surfaceFinishes,project.geometry.height);
    }
    if (saved.review !== undefined) project.review = restoreReview(saved.review);
    if (saved.hydraulics !== undefined) project.hydraulics = validateHydraulicSettings(saved.hydraulics);
    if (saved.climate !== undefined) project.climate = validateClimate(saved.climate);
    return [id, id === VISION_BENCHMARK_86_ID ? repairBenchmarkPlacement(project) : project];
  }));
  const projectsWithBenchmark =
    withVisionBenchmark86(
      projects
    );

  return {
    version:
      WORKSPACE_VERSION,

    activePlanId:
      safeId(
        stored.activePlanId
      ) &&
      Object.hasOwn(
        projectsWithBenchmark,
        stored.activePlanId
      )
        ? stored.activePlanId
        : entries[0][0],

    projects:
      projectsWithBenchmark,
  };
}

function requireRoom(workspace, count = 1) {
  if (Object.keys(workspace.projects).length + count > MAX_PROJECTS) throw new Error('В этой библиотеке помещается до 20 проектов. Уменьшите число импортируемых копий.');
}
function newId(projects) {
  let id;
  do { id = 'project-' + crypto.randomUUID(); } while (Object.hasOwn(projects, id));
  return id;
}
export function createEmptyProject(workspace, { name, width, depth, height }) {
  requireRoom(workspace);
  if (!text(name) || !name.trim()) throw new Error('Укажите название проекта до 160 символов.');
  if (!finite(width, 2, 100) || !finite(depth, 2, 100) || !finite(height, 2, 6)) throw new Error('Ширина и глубина — от 2 до 100 м; высота — от 2 до 6 м.');
  const corners = [[0, 0], [width, 0], [width, depth], [0, depth]];
  const geometry = checkedGeometry({ height, openings: [], walls: corners.map(([x1, z1], index) => ({
    id: 'w' + (index + 1), x1, z1, x2: corners[(index + 1) % 4][0], z2: corners[(index + 1) % 4][1],
    thickness: 0.12, material: 'gkl', type: 'partition',
  })) });
  const id = newId(workspace.projects);
  return { ...workspace, version: WORKSPACE_VERSION, activePlanId: id,
    projects: { ...workspace.projects, [id]: { name: name.trim(), geometry, roomRegistry: createRoomRegistry(geometry), devices: [], routes: [], ceilings: [], floorHeatingZones: [], electricalCircuits: [], equipment: [], baseboards: [], waterProtection: null } } };
}
export function duplicateProject(workspace, projectId) {
  requireRoom(workspace);
  if (!safeId(projectId) || !Object.hasOwn(workspace.projects, projectId)) throw new Error('Проект не найден.');
  const id = newId(workspace.projects);
  const copy = structuredClone(workspace.projects[projectId]);
  copy.name = copy.name.slice(0, 150) + ' · копия';
  return { ...workspace, version: WORKSPACE_VERSION, activePlanId: id, projects: { ...workspace.projects, [id]: copy } };
}
export function mergeWorkspaceCopies(workspace, imported) {
  const validated = restoreWorkspace(JSON.stringify(imported));
  requireRoom(workspace, Object.keys(validated.projects).length);
  const projects = { ...workspace.projects };
  let activePlanId;
  for (const [sourceId, project] of Object.entries(validated.projects)) {
    const id = newId(projects);
    projects[id] = structuredClone(project);
    projects[id].name = project.name.slice(0, 148) + ' · импорт';
    if (sourceId === validated.activePlanId) activePlanId = id;
  }
  return { ...workspace, version: WORKSPACE_VERSION, activePlanId, projects };
}

export function routeIssues(route, devices = []) {
  if (isServiceRoute(route)) return serviceIssues(route);
  const issues = connectionIssues(route, devices);
  if (!route.source.trim() || !route.destination.trim()) issues.push('Укажите начало и назначение трассы.');
  if (!route.material.trim()) issues.push('Не задан материал или марка изделия.');
  if (!route.installation.trim()) issues.push('Не указан способ прокладки.');
  if (systemFor(route).id === 'electric' && !route.protection.trim()) issues.push('Не описано решение по защитной оболочке.');
  if (route.points.some((point, index) => index > 0 && point.every((n, axis) => n === route.points[index - 1][axis])))
    issues.push('Соседние точки совпадают: проверьте геометрию трассы.');
  return issues;
}
import { validateInstallationSections } from './routeInstallation.js';
import {validatePreparation} from './wallPreparation.js';
import {validateBoxWork} from './boxWork.js';
