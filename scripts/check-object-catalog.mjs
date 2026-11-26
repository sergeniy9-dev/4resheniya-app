// Модельная проверка каталога предметов: схема записи, уникальность артикулов,
// соответствие семейств геометрии, попадание типов в реестр оборудования VISION.
// Никакой браузер не нужен, поэтому скрипт входит в общий модельный шлюз.

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATALOG_ITEMS, catalogProblems, catalogStats } from '../src/data/catalog/index.js';
import { catalogItemSizeMeters } from '../src/data/catalog/schema.js';
import { FAMILY_IDS, CATALOG_FAMILIES, CUSTOM_GEOMETRY_FAMILIES, FALLBACK_GEOMETRY_FAMILIES } from '../src/components/vision/catalog/familySpecs.js';
import { geometryManifest } from '../src/components/vision/catalog/models/geometryManifest.js';
import { catalogTypeOfFamily, catalogEquipmentSpec } from '../src/components/vision/catalog/families.js';
import { EQUIPMENT_TYPES, validateEquipment, equipmentDimensions, equipmentPorts } from '../src/components/vision/equipmentModel.js';
import { createVisionBenchmark86 } from '../src/components/vision/visionBenchmark86.js';
import { placeCatalogItem } from '../src/components/vision/catalog/placement.js';

const failures = [];
const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const fail = message => failures.push(message);

// 1. Схема и уникальность: реестр сам исключает битые записи и дубли артикулов.
for (const problem of catalogProblems) fail(`Схема каталога: ${problem}`);

// 2. Семейство каждого товара должно существовать и совпадать по категории.
for (const item of CATALOG_ITEMS) {
  const family = CATALOG_FAMILIES[item.visual.family];
  if (!family) {
    fail(`Товар ${item.id}: неизвестное семейство визуализации ${item.visual.family}.`);
    continue;
  }
  if (family.catalogCategory !== item.category) {
    fail(`Товар ${item.id}: категория ${item.category} не совпадает с категорией семейства ${family.catalogCategory}.`);
  }
  if (item.visual.media === 'gltf') {
    const file = `${projectRoot}public${item.visual.gltf}`;
    if (!existsSync(file)) fail(`Товар ${item.id}: glTF ${item.visual.gltf} не найден в public/.`);
  }
  if (item.price && item.price.checkedAt > item.source.checkedAt) {
    fail(`Товар ${item.id}: цена проверена позже, чем характеристики изделия.`);
  }
  // Заводская модель часто описывает только корпус: если он заметно ниже
  // габарита изделия, разница должна быть объяснена явно, а не умолчана.
  if (item.visual.media === 'gltf' && item.visual.bodyHeightMm) {
    const itemHeight = item.dimensionsMm.height;
    if (Math.abs(item.visual.bodyHeightMm - itemHeight) > itemHeight * 0.05 && !item.note) {
      fail(`Товар ${item.id}: высота корпуса модели отличается от габарита изделия более чем на 5%, нужен явный комментарий.`);
    }
  }
}

// 3. Заявленная параметрическая геометрия обязана существовать: манифест моделей
//    и поле geometry в описании семейств не имеют права расходиться.
const manifestFamilies = Object.keys(geometryManifest);
for (const family of CUSTOM_GEOMETRY_FAMILIES) {
  if (!manifestFamilies.includes(family)) fail(`Семейство ${family} объявлено параметрическим, но модели в geometryManifest нет.`);
}
for (const family of manifestFamilies) {
  if (!FAMILY_IDS.includes(family)) fail(`Манифест геометрии ссылается на неизвестное семейство ${family}.`);
  else if (CATALOG_FAMILIES[family].geometry !== 'custom') fail(`Семейство ${family} имеет модель, но помечено как ${CATALOG_FAMILIES[family].geometry}.`);
}
for (const family of FALLBACK_GEOMETRY_FAMILIES) {
  if (manifestFamilies.includes(family)) fail(`Семейство ${family} помечено как габаритный объём, но имеет модель.`);
}

// 4. Каждое семейство обязано быть типом оборудования с корректными габаритами и портами.
const PORT_SYSTEMS = new Set(['cws', 'hws', 'sewer', 'electric', 'heating', 'vent', 'data']);
for (const family of FAMILY_IDS) {
  const type = catalogTypeOfFamily(family);
  const spec = EQUIPMENT_TYPES[type];
  if (!spec) {
    fail(`Семейство ${family}: типа ${type} нет в реестре оборудования.`);
    continue;
  }
  if (spec !== catalogEquipmentSpec(family) && spec.size.join() !== catalogEquipmentSpec(family).size.join()) {
    fail(`Семейство ${family}: габариты типа оборудования расходятся с описанием семейства.`);
  }
  if (!/^cat-[a-z0-9-]+$/.test(type)) fail(`Семейство ${family}: недопустимый тип ${type}.`);
  if (spec.size.some(value => !Number.isFinite(value) || value <= 0.01 || value > 20)) {
    fail(`Семейство ${family}: габарит типа вне допустимых пределов (${spec.size.join(' × ')} м).`);
  }
  for (const port of spec.ports) {
    if (!port.id || !PORT_SYSTEMS.has(port.system) || port.localPoint.length !== 3 || port.localPoint.some(value => !Number.isFinite(value))) {
      fail(`Семейство ${family}: некорректный порт ${port.id || '(без идентификатора)'}.`);
    }
  }
  if (!spec.label || !spec.category) fail(`Семейство ${family}: у типа нет названия или категории.`);
}

// 5. Товар не может быть меньше или больше собственного семейства до бессмыслицы.
for (const item of CATALOG_ITEMS) {
  const family = CATALOG_FAMILIES[item.visual.family];
  if (!family) continue;
  const [width, height] = [item.dimensionsMm.width, item.dimensionsMm.height];
  const familyLimit = family.defaultSizeMm.map(value => value * 10);
  if (width > familyLimit[0] || height > familyLimit[1]) {
    // Не ошибка сама по себе, но повод проверить: тип семейства мог быть выбран неверно.
    console.log(`  · проверьте пропорции: ${item.id} (${width}×${height} мм) против типового габарита семейства ${family.defaultSizeMm.join('×')} мм`);
  }
}

// 6. Предмет каталога обязан быть допустимой записью оборудования проекта:
//    проходить validateEquipment и сохранять артикул, габариты и порты.
//    Проверяется запись модели, а не геометрия размещения: её закрывают
//    существующие сценарии расстановки.
const project = createVisionBenchmark86();
const anchor = project.equipment?.[0];
if (!anchor) {
  fail('В бенче нет опорного оборудования: невозможно проверить запись предмета каталога.');
} else {
  for (const family of FAMILY_IDS) {
    const type = catalogTypeOfFamily(family);
    const spec = EQUIPMENT_TYPES[type];
    const [width, height, depth] = spec.size;
    if (height > project.geometry.height) {
      fail(`Семейство ${family}: высота ${height} м выше проверяемого помещения.`);
      continue;
    }
    const draft = {
      id: `qa-${family}`,
      type,
      name: spec.label,
      roomId: anchor.roomId,
      position: [anchor.position[0], 0, anchor.position[2]],
      rotation: 0,
      size: [width, height, depth],
      manufacturer: 'QA · проверка',
      model: 'QA',
      article: `QA-${family}`,
    };
    let validated;
    try {
      validated = validateEquipment([draft], project)[0];
    } catch (error) {
      fail(`Семейство ${family}: предмет не проходит проверку оборудования — ${error.message}`);
      continue;
    }
    if (validated.article !== draft.article || validated.manufacturer !== draft.manufacturer) {
      fail(`Семейство ${family}: артикул или производитель не сохраняются в оборудовании проекта.`);
    }
    const dims = equipmentDimensions(validated);
    if (dims[0] !== width || dims[1] !== height || dims[2] !== depth) {
      fail(`Семейство ${family}: габариты изделия изменились после проверки.`);
    }
    const ports = equipmentPorts(validated);
    if (ports.length !== spec.ports.length) fail(`Семейство ${family}: число портов изменилось.`);
    for (const port of ports) {
      if (!port.point.every(Number.isFinite)) {
        fail(`Семейство ${family}: порт ${port.id} получил нечисловую точку.`);
        continue;
      }
      if (Math.abs(port.point[0] - validated.position[0]) > width * 1.5 || Math.abs(port.point[2] - validated.position[2]) > depth * 1.5) {
        fail(`Семейство ${family}: порт ${port.id} оказался далеко от корпуса предмета.`);
      }
    }
  }
}

// 7. Каждый товар обязан реально вставать в проект: находится помещение,
//    предмет проходит проверку габаритов и коллизий, а паспорт изделия
//    (артикул, производитель, точные габариты) доживает до сохранённой модели.
let placedCount = 0;
for (const item of CATALOG_ITEMS) {
  const draft = structuredClone(project);
  let placed;
  try {
    placed = placeCatalogItem(draft, item, {});
  } catch (error) {
    fail(`Товар ${item.id}: не ставится в проект — ${error.message}`);
    continue;
  }
  const equipment = placed.project.equipment.find(candidate => candidate.id === placed.id);
  if (!equipment) {
    fail(`Товар ${item.id}: после размещения предмет не найден в проекте.`);
    continue;
  }
  if (equipment.article !== item.article || equipment.manufacturer !== item.brand) {
    fail(`Товар ${item.id}: паспорт изделия (артикул или производитель) не сохранился при размещении.`);
  }
  const expected = catalogItemSizeMeters(item);
  if (equipment.size.some((value, axis) => Math.abs(value - expected[axis]) > 1e-9)) {
    fail(`Товар ${item.id}: габариты при размещении отличаются от карточки (${equipment.size.join(' × ')} против ${expected.join(' × ')}).`);
  }
  if (!equipment.roomId || equipment.roomId === 'pending') {
    fail(`Товар ${item.id}: предмет размещён вне помещения.`);
  }
  placedCount += 1;
}

console.log(`Размещение проверено: ${placedCount} из ${CATALOG_ITEMS.length} товаров поставлены в настоящий проект.`);

const stats = catalogStats();
console.log(`Каталог предметов: товаров ${stats.total}, брендов ${stats.brands}, с ценой ${stats.withPrice}, с glTF ${stats.withGltf}.`);console.log(`Семейств: ${FAMILY_IDS.length} (параметрическая модель ${CUSTOM_GEOMETRY_FAMILIES.length}, габаритный объём ${FALLBACK_GEOMETRY_FAMILIES.length}).`);
console.log('Запись предмета проверена на настоящем бенче: тип, артикул, габариты и порты сохраняются оборудованием проекта.');
if (stats.total === 0) console.log('  · партия товаров ещё не заполнена: проверены только схема, визуальный слой и запись.');
if (failures.length) {
  console.log('\nСБОЙ каталога предметов:');
  for (const message of failures) console.log(`  ✗ ${message}`);
  process.exitCode = 1;
} else {
  console.log('PASS каталог предметов: схема, артикулы, семейства, геометрия и типы оборудования согласованы');
}
