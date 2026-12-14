// Постановка предмета каталога в проект.
//
// Логика вынесена из интерфейса, чтобы её проверяла модельная проверка на
// настоящем проекте: предмет обязан встать в помещение, получить габариты и
// паспорт изделия, а не «примерно появиться в сцене».

import { createEquipment, editEquipment } from '../equipmentModel.js';
import { identifyRooms } from '../roomIdentity.js';
import { pointInPolygon } from '../polygonGeometry.js';
import { catalogItemSizeMeters } from '../../../data/catalog/schema.js';
import { catalogTypeOfFamily } from './families.js';
import { CATALOG_FAMILIES } from './familySpecs.js';

const WALL_CENTER_MM = 1500;

export function catalogPlacementPatch(item) {
  return {
    size: catalogItemSizeMeters(item),
    name: item.name,
    manufacturer: item.brand,
    model: item.name,
    article: item.article,
  };
}

// Отметка низа предмета по способу установки: пол, стена (центр на 1,5 м),
// потолок (верх у потолка). Это посадочная логика, а не характеристика изделия.
export function catalogSpawnElevation(project, item) {
  const spec = CATALOG_FAMILIES[item.visual.family];
  const height = catalogItemSizeMeters(item)[1];
  const roomHeight = project.geometry.height;
  if (spec.thresholdAt === 'top') return Math.max(0, roomHeight - height);
  if (spec.thresholdAt === 'center') return Math.max(0, Math.min(roomHeight - height, WALL_CENTER_MM / 1000 - height / 2));
  return 0;
}

function roomCandidates(project, room) {
  const contour = room.contour || [];
  if (contour.length < 3) return [];
  const xs = contour.map(point => point.x);
  const zs = contour.map(point => point.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const steps = 5;
  const points = [];
  for (let ix = 0; ix < steps; ix += 1) {
    for (let iz = 0; iz < steps; iz += 1) {
      const x = minX + ((ix + 0.5) / steps) * (maxX - minX);
      const z = minZ + ((iz + 0.5) / steps) * (maxZ - minZ);
      if (pointInPolygon({ x, z }, contour)) points.push({ x, z, roomId: room.id, name: room.name || '' });
    }
  }
  // Центр помещения первым: там предмет чаще всего и нужен.
  const centroid = {
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    roomId: room.id,
    name: room.name || '',
  };
  if (pointInPolygon({ x: centroid.x, z: centroid.z }, contour)) points.unshift(centroid);
  return points;
}

export function catalogSpawnCandidates(project, item, options = {}) {
  const rooms = identifyRooms(project.geometry, project.roomRegistry || []).rooms;
  const wanted = options.roomId ? rooms.filter(room => room.id === options.roomId) : rooms;
  const ordered = options.roomId ? wanted : [...rooms].sort((a, b) => (b.area || 0) - (a.area || 0));
  const candidates = [];
  for (const room of ordered) candidates.push(...roomCandidates(project, room));
  return candidates;
}

// Возвращает { project, id, position, roomId } либо бросает ошибку с объяснением,
// почему предмет не удалось поставить: это честнее, чем тихо поставить его в стену.
export function placeCatalogItem(project, item, options = {}) {
  const spec = CATALOG_FAMILIES[item.visual.family];
  if (!spec) throw new Error(`Товар ${item.id}: неизвестное семейство ${item.visual.family}.`);
  const type = catalogTypeOfFamily(item.visual.family);
  const patch = catalogPlacementPatch(item);
  const elevation = catalogSpawnElevation(project, item);
  const candidates = catalogSpawnCandidates(project, item, options);
  if (!candidates.length) throw new Error('В проекте нет помещения, куда можно поставить предмет.');

  let firstIssue = '';
  let index = 0;
  for (const candidate of candidates) {
    index += 1;
    const id = options.id || `cat-${item.id}-${Date.now().toString(36)}-${index}`;
    try {
      const created = createEquipment(project, type, [candidate.x, elevation, candidate.z], id);
      const placed = editEquipment(created, id, patch);
      return { project: placed, id, position: [candidate.x, elevation, candidate.z], roomId: candidate.roomId, name: candidate.name };
    } catch (error) {
      if (!firstIssue) firstIssue = error.message;
    }
  }
  throw new Error(`Не нашлось свободного места: ${firstIssue}`);
}

// Товары каталога, которые уже стоят в проекте: связь по артикулу.
export function placedCatalogEquipment(project, catalogItems) {
  const byArticle = new Map(catalogItems.map(item => [item.article.toLowerCase(), item]));
  return (project.equipment || [])
    .map(equipment => ({ equipment, item: byArticle.get(String(equipment.article || '').toLowerCase()) || null }))
    .filter(entry => entry.item);
}
