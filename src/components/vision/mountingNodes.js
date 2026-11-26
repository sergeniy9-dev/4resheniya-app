import {projectContext} from './projectContext.js';
import {LAYER_ROLES} from './constructionLayers.js';

export const MOUNTING_STATES = {
  'geometry-fit': 'Габарит помещается · не приёмка',
  conflict: 'Геометрический конфликт',
  stale: 'Привязка устарела',
  incomplete: 'Недостаточно данных',
  recorded: 'Только описание монтажа',
  missing: 'Монтаж не задан',
};

// A disposable view of existing route sections and hosts. No new saved nodes,
// proximity connections, inferred wall/floor hosts or additional quantities.
export function mountingNodes(project, context = projectContext(project)) {
  const routes = new Map(context.routes.map(r => [r.id, r]));
  return context.installations.map(row => {
    const route = routes.get(row.routeId), report = row.report;
    const current = row.index >= 0;
    const start = current ? route.route.points[row.index] : row.section.start;
    const end = current ? route.route.points[row.index + 1] : row.section.end;
    const binding = row.section?.floorBinding || row.section?.wallBinding;
    const kind = row.section?.floorBinding ? 'floor' : row.section?.wallBinding ? 'wall' : null;
    const state = row.status === 'stale' ? 'stale' : report?.status || row.status;
    const host = row.host;
    const layer = kind === 'floor' ? report?.layer : report?.rows?.find(r => r.id === row.section?.hostLayer);
    const layerName = layer ? `${LAYER_ROLES[layer.role] || {substrate:'Основание',plaster:'Штукатурка'}[layer.id] || layer.label || layer.id}${layer.material ? ' · ' + layer.material : ''}` : host?.layerId || 'Слой не задан';
    const roomNames = route.roomIds.map(id => context.rooms.find(r => r.surfaceId === id)?.name).filter(Boolean);
    const system = context.systems.find(s => s.id === route.systemId);
    const hostName = host?.name || (row.section?.floorBinding ? `Нет помещения ${row.section.floorBinding.surfaceId}` : row.section?.faceId ? `Грань ${row.section.faceId} не разрешена` : 'Конструкция не привязана');
    const endpoints = [route.source, route.destination];
    return {
      id: row.recordIndex === undefined ? `segment:${row.routeId}:${row.index}` : `record:${row.routeId}:${row.recordIndex}`,
      routeId: row.routeId, index: row.index, recordIndex: row.recordIndex,
      name: route.name, systemId: route.systemId, systemName: system?.name || 'Неизвестная система', color: system?.color,
      state, stateName: MOUNTING_STATES[state], method: row.method, methodName: context.installationMethods[row.method] || 'Не задан',
      kind, host, hostName, layerName, report, start: [...start], end: [...end],
      lengthM: current ? row.lengthM : null, roomNames, roomIds: route.roomIds,
      source: route.source, destination: route.destination,
      outerDiameterMm: binding?.outerDiameterMm ?? null, clearanceMm: binding?.clearanceMm ?? null,
      sourceText: binding?.source || '', message: row.message,
      workStatus: route.route.hiddenWorkStatus || 'planned', workAct: route.route.hiddenWorkAct || '',
      // Route editor always gets the actual segment, never recordIndex or -1.
      target: {type: 'route', id: row.routeId, ...(current ? {segmentIndex: row.index} : {}), inspect: true},
      searchText: [route.name, route.id, system?.name, hostName, layerName, ...roomNames, ...endpoints.map(e => e.label)].join(' ').toLocaleLowerCase('ru-RU'),
    };
  });
}

export function filterMountingNodes(nodes, {query = '', systemId = '', state = '', hostId = ''} = {}) {
  const words = query.trim().toLocaleLowerCase('ru-RU').split(/\s+/).filter(Boolean);
  return nodes.filter(n => (!systemId || n.systemId === systemId) && (!state || n.state === state) &&
    (!hostId || n.host?.target.id === hostId) && words.every(word => n.searchText.includes(word)));
}
